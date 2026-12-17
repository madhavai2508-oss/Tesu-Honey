using System.Globalization;
using System.Net;
using System.Text;
using System.Text.Json;

namespace Tesu.Infrastructure.Messaging;

/// <summary>
/// Turns a queued message into the email a customer actually reads.
///
/// Plain HTML written by hand, no templating engine. There are three emails; a
/// dependency that renders them would be more machinery than the thing it
/// renders. Inline styles because email clients strip stylesheets, and a table
/// for layout for the same reason — this is the one place where 2005-era HTML is
/// still the correct answer.
///
/// Every template also returns a plain-text part. Some clients show it, spam
/// filters read it, and an HTML-only email scores worse for that alone.
/// </summary>
public static class EmailTemplates
{
    private const string Olive = "#34360e";
    private const string Gold = "#b78419";
    private const string Ink = "#1c1b17";
    private const string Muted = "#6b675c";

    public static (string Html, string Text) Render(string templateKey, string payloadJson)
    {
        using var doc = JsonDocument.Parse(payloadJson);
        var root = doc.RootElement;

        return templateKey switch
        {
            "otp.login" => SignInCode(Str(root, "code")),
            "order.confirmed" => OrderConfirmed(root),
            "order.alert" => OrderAlert(root),
            "gifting.lead" => GiftingLead(root),
            "gifting.booking.confirmed" => GiftingBookingConfirmed(root),
            "gifting.booking.sales" => GiftingBookingSales(root),
            "gifting.booking.cancelled" => GiftingBookingCancelled(root),
            _ => Fallback(templateKey, payloadJson)
        };
    }

    /// <summary>
    /// A new corporate gifting enquiry, for the sales inbox.
    ///
    /// Written to be acted on from a phone: who, how to reach them, what they
    /// want, and whether they were offered a consultation. Every value came from
    /// a public form, so all of it is HTML-encoded — a company called
    /// "&lt;a href=…&gt;" must arrive as text, not as a link in the sales inbox.
    /// </summary>
    private static (string, string) GiftingLead(JsonElement root)
    {
        var leadNumber = Str(root, "leadNumber");
        var reference = Str(root, "reference");
        var consultation = Str(root, "route") == "A";
        var name = Str(root, "name");
        var company = Str(root, "company");
        var phone = Str(root, "phone");
        var email = Str(root, "email");
        var note = Str(root, "note");
        var date = Str(root, "deliveryDate");
        var recipients = List(root, "recipients");
        var requirements = List(root, "requirements");

        var headline = consultation
            ? "Consultation offered"
            : "Standard enquiry";

        var giftType = Str(root, "giftType");
        var slotLimit = Bool(root, "slotLimit");
        var others = List(root, "otherRequests");

        var rows = new List<(string Label, string Value)>();
        if (giftType.Length > 0) rows.Add(("Gift box", giftType));
        rows.AddRange(new List<(string Label, string Value)>
        {
            ("Gifts", Str(root, "quantity")),
            ("Budget per gift", Str(root, "budget")),
            ("Delivery by", date.Length > 0 ? date : "Not decided yet"),
            ("For", recipients.Length > 0 ? string.Join(", ", recipients) : "—"),
            ("Needs", requirements.Length > 0 ? string.Join(", ", requirements) : "—"),
        });

        var context = new List<(string Label, string Value)>
        {
            ("Why this route", Str(root, "routeReason")),
            ("Opened from", Str(root, "source")),
            ("Received", $"{Str(root, "receivedAtIst")} IST"),
        };
        if (Str(root, "campaign") is { Length: > 0 } campaign) context.Add(("Campaign", campaign));

        var text = new StringBuilder()
            .AppendLine($"New corporate gifting lead {leadNumber} — {headline}")
            .AppendLine(reference.Length > 0 ? $"Buyer's reference: {reference}" : "")
            .AppendLine()
            .AppendLine($"{name}, {company} ({Str(root, "city")})")
            .AppendLine($"Phone: +91 {phone}")
            .AppendLine(email.Length > 0 ? $"Email: {email}" : "Email: not given")
            .AppendLine();
        foreach (var (label, value) in rows) text.AppendLine($"{label}: {value}");
        if (note.Length > 0) text.AppendLine().AppendLine("Note:").AppendLine(note);
        if (slotLimit) text.AppendLine().AppendLine("Booking limit reached: this number already booked 2 consultations today. Call them about this gift box.");
        if (others.Length > 0)
        {
            text.AppendLine().AppendLine("Also from this number:");
            foreach (var other in others) text.AppendLine($"  {other}");
        }
        text.AppendLine();
        foreach (var (label, value) in context) text.AppendLine($"{label}: {value}");

        var badgeColour = consultation ? Gold : Muted;
        static string h(string s) => WebUtility.HtmlEncode(s);

        var html = Shell($"""
            <p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;color:{badgeColour};font-weight:600">
              {h(headline.ToUpperInvariant())} &middot; {h(leadNumber)}{(reference.Length > 0 ? $" &middot; REF {h(reference)}" : "")}</p>
            <p style="margin:0 0 4px;font-size:22px;font-weight:600;color:{Olive}">{h(company)}</p>
            <p style="margin:0 0 20px;font-size:15px;color:{Ink}">{h(name)} &middot; {h(Str(root, "city"))}</p>

            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px">
              <tr>
                <td style="padding:0 10px 0 0">
                  <a href="tel:+91{h(phone)}"
                     style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;
                            padding:11px 18px;border-radius:4px;font-size:15px">Call +91 {h(phone)}</a>
                </td>
                <td>
                  <a href="https://wa.me/91{h(phone)}"
                     style="display:inline-block;border:1px solid {Olive};color:{Olive};text-decoration:none;
                            padding:10px 18px;border-radius:4px;font-size:15px">WhatsApp</a>
                </td>
              </tr>
            </table>
            {(email.Length > 0
                ? $"""<p style="margin:0 0 22px;font-size:14px;color:{Muted}">Email: <a href="mailto:{h(email)}" style="color:{Olive}">{h(email)}</a></p>"""
                : "")}

            {Rows(rows)}
            {(note.Length > 0
                ? $"""
                  <p style="margin:18px 0 6px;font-size:13px;color:{Muted}">Their note</p>
                  <p style="margin:0;padding:12px 14px;background:#f6f3ec;border-radius:4px;font-size:15px;color:{Ink}">{h(note).Replace("\n", "<br>")}</p>
                  """
                : "")}

            {(slotLimit
                ? $"""<p style="margin:18px 0 0;padding:12px 14px;border-left:3px solid {Gold};background:#f6f3ec;font-size:14px;color:{Ink}"><strong>Booking limit reached.</strong> This number already booked 2 consultations today, so no calendar was offered. Call them about this gift box.</p>"""
                : "")}
            {(others.Length > 0
                ? $"""<p style="margin:18px 0 6px;font-size:13px;color:{Muted}">Also from this number</p>""" +
                  string.Concat(others.Select(o => $"""<p style="margin:0 0 4px;font-size:14px;color:{Ink}">{h(o)}</p>"""))
                : "")}

            <div style="height:22px"></div>
            {Rows(context, muted: true)}
            """);

        return (html, text.ToString());
    }

    /// <summary>
    /// The buyer's confirmation of a booked planning consultation.
    ///
    /// Cal.com sends the calendar invite; this is the email that says what the call
    /// is for and how to make twenty minutes count. It leads with the one thing the
    /// reader needs — when — then the link, then what to have ready, then their own
    /// requirement back to them, so they can see it was understood.
    /// </summary>
    private static (string, string) GiftingBookingConfirmed(JsonElement root)
    {
        static string h(string s) => WebUtility.HtmlEncode(s);

        var moved = Bool(root, "moved");
        var firstName = Str(root, "firstName");
        var day = Str(root, "day");
        var time = Str(root, "time");
        var meetingUrl = SafeUrl(Str(root, "meetingUrl"));
        var reschedule = SafeUrl(Str(root, "rescheduleUrl"));
        var cancel = SafeUrl(Str(root, "cancelUrl"));
        var reference = Str(root, "reference");
        var whatsapp = new string(Str(root, "whatsapp").Where(char.IsDigit).ToArray());
        var whatsappShown = whatsapp.Length == 12 && whatsapp.StartsWith("91", StringComparison.Ordinal)
            ? $"+91 {whatsapp[2..7]} {whatsapp[7..]}"
            : $"+{whatsapp}";
        var recipients = List(root, "recipients");
        var requirements = List(root, "requirements");

        var greeting = firstName.Length > 0 ? $"Dear {firstName}," : "Hello,";
        var heading = moved ? "Your consultation has moved" : "Your consultation is confirmed";
        var intro = moved
            ? "Your gifting planning consultation with Dihat now takes place at the time below."
            : "Thank you for planning your corporate Diwali gifting with Dihat. Your private planning consultation is booked.";

        var prepare = new[]
        {
            "Roughly how many gifts, and whether some recipients should receive more",
            "Who the gifts are for — clients, partners, leadership or your team",
            "Your logo, if you would like the gifts branded",
            "The cities you are sending to, and when they should arrive",
        };

        var requirement = new List<(string Label, string Value)>();
        if (Str(root, "giftType") is { Length: > 0 } boxType) requirement.Add(("Gift box", boxType));
        requirement.Add(("Gifts", Str(root, "quantity")));
        if (recipients.Length > 0) requirement.Add(("For", string.Join(", ", recipients)));
        if (requirements.Length > 0) requirement.Add(("Needs", string.Join(", ", requirements)));

        var text = new StringBuilder()
            .AppendLine(greeting).AppendLine()
            .AppendLine(intro).AppendLine()
            .AppendLine($"When: {day}, {time}")
            .AppendLine("Length: 20 minutes")
            .AppendLine(meetingUrl.Length > 0 ? $"Join: {meetingUrl}" : "Where: the Dihat team will call you on your number")
            .AppendLine()
            .AppendLine("To make the 20 minutes count, it helps to have:");
        foreach (var item in prepare) text.AppendLine($"  - {item}");
        text.AppendLine().AppendLine("Your requirement:");
        foreach (var (label, value) in requirement) text.AppendLine($"  {label}: {value}");
        text.AppendLine()
            .AppendLine(reference.Length > 0 ? $"Your reference: {reference}" : "")
            .AppendLine(reschedule.Length > 0 ? $"Need another time? {reschedule}" : "")
            .AppendLine(cancel.Length > 0 ? $"Cancel: {cancel}" : "")
            .AppendLine()
            .AppendLine($"Questions before the call? Reply to this email or WhatsApp us on {whatsappShown}.")
            .AppendLine().AppendLine("Warm regards,").AppendLine("The Dihat Gifting Team");

        var prepareHtml = string.Concat(prepare.Select(item => $"""
            <tr>
              <td style="padding:5px 10px 5px 0;vertical-align:top;color:{Gold};font-size:15px">&#10022;</td>
              <td style="padding:5px 0;font-size:15px;line-height:1.5;color:{Ink}">{h(item)}</td>
            </tr>
            """));

        var html = Shell($"""
            <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;color:{Gold};font-weight:600">
              {h(heading.ToUpperInvariant())}</p>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:{Ink}">{h(greeting)}<br>{h(intro)}</p>

            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%"
                   style="margin:0 0 22px;background:#f6f3ec;border-radius:6px">
              <tr><td style="padding:20px 22px">
                <p style="margin:0 0 4px;font-size:13px;letter-spacing:.08em;color:{Muted}">WHEN</p>
                <p style="margin:0 0 2px;font-size:21px;font-weight:600;color:{Olive}">{h(day)}</p>
                <p style="margin:0 0 14px;font-size:17px;color:{Ink}">{h(time)} &middot; 20 minutes</p>
                {(meetingUrl.Length > 0
                    ? $"""<a href="{h(meetingUrl)}" style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;padding:12px 22px;border-radius:4px;font-size:15px">Join the meeting</a>"""
                    : $"""<p style="margin:0;font-size:15px;color:{Ink}">The Dihat team will call you on your number.</p>""")}
              </td></tr>
            </table>

            <p style="margin:0 0 8px;font-size:15px;font-weight:600;color:{Ink}">To make the 20 minutes count, it helps to have:</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px">{prepareHtml}</table>

            <p style="margin:0 0 4px;font-size:13px;letter-spacing:.08em;color:{Muted}">YOUR REQUIREMENT</p>
            {Rows(requirement)}

            <p style="margin:22px 0 0;font-size:14px;line-height:1.7;color:{Muted}">
              {(reference.Length > 0 ? $"Your reference: <strong style=\"color:{Ink}\">{h(reference)}</strong><br>" : "")}
              {(reschedule.Length > 0 ? $"""Need another time? <a href="{h(reschedule)}" style="color:{Olive}">Reschedule</a>""" : "")}
              {(cancel.Length > 0 ? $""" &middot; <a href="{h(cancel)}" style="color:{Muted}">Cancel</a>""" : "")}
            </p>
            <p style="margin:18px 0 0;font-size:15px;line-height:1.6;color:{Ink}">
              Questions before the call? Reply to this email or
              <a href="https://wa.me/{h(whatsapp)}" style="color:{Olive}">WhatsApp us on {h(whatsappShown)}</a>.
            </p>
            <p style="margin:18px 0 0;font-size:15px;line-height:1.6;color:{Ink}">Warm regards,<br>The Dihat Gifting Team</p>
            """);

        return (html, text.ToString());
    }

    /// <summary>Sales: a consultation was booked or moved. When, with whom, and the link.</summary>
    private static (string, string) GiftingBookingSales(JsonElement root)
    {
        static string h(string s) => WebUtility.HtmlEncode(s);

        var moved = Bool(root, "moved");
        var leadNumber = Str(root, "leadNumber");
        var reference = Str(root, "reference");
        var company = Str(root, "company");
        var name = Str(root, "name");
        var phone = Str(root, "phone");
        var email = Str(root, "email");
        var day = Str(root, "day");
        var time = Str(root, "time");
        var meetingUrl = SafeUrl(Str(root, "meetingUrl"));
        var recipients = List(root, "recipients");
        var requirements = List(root, "requirements");
        var heading = moved ? "Consultation moved" : "Consultation booked";

        var rows = new List<(string Label, string Value)>
        {
            ("When", $"{day}, {time}"),
            ("Gift box", Str(root, "giftType") is { Length: > 0 } box ? box : "—"),
            ("Gifts", Str(root, "quantity")),
            ("For", recipients.Length > 0 ? string.Join(", ", recipients) : "—"),
            ("Needs", requirements.Length > 0 ? string.Join(", ", requirements) : "—"),
            ("City", Str(root, "city")),
        };

        var text = new StringBuilder()
            .AppendLine($"{heading} — {leadNumber} (ref {reference})")
            .AppendLine()
            .AppendLine($"{name}, {company}")
            .AppendLine($"Phone: +91 {phone}")
            .AppendLine(email.Length > 0 ? $"Email: {email}" : "")
            .AppendLine(meetingUrl.Length > 0 ? $"Meeting: {meetingUrl}" : "");
        foreach (var (label, value) in rows) text.AppendLine($"{label}: {value}");

        var html = Shell($"""
            <p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;color:{Gold};font-weight:600">
              {h(heading.ToUpperInvariant())} &middot; {h(leadNumber)} &middot; REF {h(reference)}</p>
            <p style="margin:0 0 4px;font-size:22px;font-weight:600;color:{Olive}">{h(company)}</p>
            <p style="margin:0 0 6px;font-size:15px;color:{Ink}">{h(name)}</p>
            <p style="margin:0 0 20px;font-size:17px;font-weight:600;color:{Ink}">{h(day)}, {h(time)}</p>

            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px">
              <tr>
                {(meetingUrl.Length > 0
                    ? $"""<td style="padding:0 10px 0 0"><a href="{h(meetingUrl)}" style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;padding:11px 18px;border-radius:4px;font-size:15px">Open meeting</a></td>"""
                    : "")}
                <td style="padding:0 10px 0 0">
                  <a href="tel:+91{h(phone)}" style="display:inline-block;border:1px solid {Olive};color:{Olive};text-decoration:none;padding:10px 18px;border-radius:4px;font-size:15px">Call</a>
                </td>
                <td>
                  <a href="https://wa.me/91{h(phone)}" style="display:inline-block;border:1px solid {Olive};color:{Olive};text-decoration:none;padding:10px 18px;border-radius:4px;font-size:15px">WhatsApp</a>
                </td>
              </tr>
            </table>
            {Rows(rows)}
            """);

        return (html, text.ToString());
    }

    /// <summary>Sales: a booked consultation was cancelled. The slot is free and the lead needs a nudge.</summary>
    private static (string, string) GiftingBookingCancelled(JsonElement root)
    {
        static string h(string s) => WebUtility.HtmlEncode(s);

        var leadNumber = Str(root, "leadNumber");
        var reference = Str(root, "reference");
        var company = Str(root, "company");
        var phone = Str(root, "phone");
        var was = Str(root, "was");
        var reason = Str(root, "reason");

        var text = new StringBuilder()
            .AppendLine($"Consultation cancelled — {leadNumber} (ref {reference})")
            .AppendLine()
            .AppendLine($"{Str(root, "name")}, {company}")
            .AppendLine($"Phone: +91 {phone}")
            .AppendLine(was.Length > 0 ? $"Was: {was}" : "")
            .AppendLine(reason.Length > 0 ? $"Reason: {reason}" : "")
            .AppendLine()
            .AppendLine("Worth a call to offer another time.");

        var html = Shell($"""
            <p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;color:{Muted};font-weight:600">
              CONSULTATION CANCELLED &middot; {h(leadNumber)} &middot; REF {h(reference)}</p>
            <p style="margin:0 0 4px;font-size:22px;font-weight:600;color:{Olive}">{h(company)}</p>
            <p style="margin:0 0 18px;font-size:15px;color:{Ink}">{h(Str(root, "name"))}{(was.Length > 0 ? $" &middot; was {h(was)}" : "")}</p>
            {(reason.Length > 0 ? $"""<p style="margin:0 0 18px;padding:12px 14px;background:#f6f3ec;border-radius:4px;font-size:15px;color:{Ink}">{h(reason)}</p>""" : "")}
            <p style="margin:0 0 16px;font-size:15px;color:{Ink}">Worth a call to offer another time.</p>
            <a href="tel:+91{h(phone)}" style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;padding:11px 18px;border-radius:4px;font-size:15px">Call +91 {h(phone)}</a>
            """);

        return (html, text.ToString());
    }

    /// <summary>Only https links reach an href. Anything else in a payload is dropped.</summary>
    private static string SafeUrl(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps ? u.ToString() : "";

    private static bool Bool(JsonElement root, string name) =>
        root.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.True;

    private static string Rows(IEnumerable<(string Label, string Value)> rows, bool muted = false)
    {
        var body = new StringBuilder();
        foreach (var (label, value) in rows)
        {
            body.Append($"""
                <tr>
                  <td style="padding:6px 14px 6px 0;font-size:13px;color:{Muted};vertical-align:top;white-space:nowrap">{WebUtility.HtmlEncode(label)}</td>
                  <td style="padding:6px 0;font-size:{(muted ? "13px" : "15px")};color:{(muted ? Muted : Ink)}">{WebUtility.HtmlEncode(value)}</td>
                </tr>
                """);
        }

        return $"""<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">{body}</table>""";
    }

    private static string[] List(JsonElement root, string name) =>
        root.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Array
            ? v.EnumerateArray().Select(e => e.GetString() ?? "").Where(s => s.Length > 0).ToArray()
            : [];

    private static (string, string) SignInCode(string code)
    {
        var text =
            $"Your Dihat sign-in code is {code}.\n\n" +
            "It works once and expires in 10 minutes. If you did not ask to sign in, " +
            "ignore this email — nothing has changed on your account.";

        var html = Shell($"""
            <p style="margin:0 0 18px;font-size:16px;color:{Ink}">Here is your sign-in code.</p>
            <p style="margin:0 0 20px;font-family:ui-monospace,Menlo,Consolas,monospace;
                      font-size:34px;letter-spacing:.22em;font-weight:600;color:{Olive}">{code}</p>
            <p style="margin:0;font-size:14px;color:{Muted}">
              It works once and expires in 10 minutes.<br>
              If you did not ask to sign in, ignore this email — nothing has changed.
            </p>
            """);

        return (html, text);
    }

    private static (string, string) OrderConfirmed(JsonElement root)
    {
        var orderNumber = Str(root, "orderNumber");
        var name = Str(root, "name");
        var total = root.TryGetProperty("total", out var t) ? t.GetDecimal() : 0m;

        var greeting = string.IsNullOrWhiteSpace(name) ? "Thank you for your order." : $"Thank you, {name}.";

        var text =
            $"{greeting}\n\n" +
            $"Order {orderNumber} — Rs {total:0.00}\n\n" +
            "We have received your payment and are getting your honey ready. " +
            "You can follow it any time at dihat.in/orders.";

        var html = Shell($"""
            <p style="margin:0 0 18px;font-size:16px;color:{Ink}">{greeting}</p>
            <p style="margin:0 0 6px;font-size:14px;color:{Muted}">Order number</p>
            <p style="margin:0 0 18px;font-size:20px;font-weight:600;color:{Olive}">{orderNumber}</p>
            <p style="margin:0 0 6px;font-size:14px;color:{Muted}">Total paid</p>
            <p style="margin:0 0 22px;font-size:20px;font-weight:600;color:{Ink}">&#8377; {total:0.00}</p>
            <p style="margin:0 0 22px;font-size:15px;color:{Ink}">
              We have your payment and are getting your honey ready.
            </p>
            <a href="https://dihat.in/orders"
               style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;
                      padding:12px 22px;border-radius:4px;font-size:15px">Track this order</a>
            """);

        return (html, text);
    }

    /// <summary>
    /// A new paid order, for the people who pack and ship it.
    ///
    /// Written to be acted on from a phone: who, how to reach them, where it goes,
    /// what is in the box and what was paid. Name, address and phone were typed into
    /// a public checkout form, so every value is HTML-encoded, as for a gifting lead.
    /// A test order placed without paying says so on the badge and in the text.
    /// </summary>
    private static (string, string) OrderAlert(JsonElement root)
    {
        var orderNumber = Str(root, "orderNumber");
        var isTest = Bool(root, "test");
        var name = Str(root, "name");
        var phone = Str(root, "phone");
        var email = Str(root, "email");
        var paidAt = Str(root, "paidAtIst");
        var paymentId = Str(root, "paymentId");
        var method = Str(root, "method");
        var gstin = Str(root, "buyerGstin");
        var coupon = Str(root, "couponCode");
        var total = Dec(root, "total");
        var tax = Dec(root, "tax");
        var discount = Dec(root, "discount");

        var adminUrl = root.TryGetProperty("orderId", out var id) && id.TryGetInt64(out var orderId)
            ? $"https://dihat.in/admin/orders/{orderId.ToString(CultureInfo.InvariantCulture)}"
            : "https://dihat.in/admin/orders";

        var street = Str(root, "address");
        var place = $"{Str(root, "city")}, {Str(root, "state")} {Str(root, "pincode")}".Trim(' ', ',');

        var items = root.TryGetProperty("lines", out var ls) && ls.ValueKind == JsonValueKind.Array
            ? ls.EnumerateArray()
                .Select(l => (Name: Str(l, "name"),
                              Qty: l.TryGetProperty("qty", out var q) && q.TryGetInt32(out var n) ? n : 0,
                              Amount: Dec(l, "amount")))
                .ToList()
            : [];

        var totals = new List<(string Label, string Value)>
        {
            ("Subtotal", $"Rs {Money(Dec(root, "subtotal"))}"),
            ("Shipping", $"Rs {Money(Dec(root, "shipping"))}"),
        };
        if (discount > 0)
        {
            totals.Add((coupon.Length > 0 ? $"Discount ({coupon})" : "Discount", $"- Rs {Money(discount)}"));
        }

        var headline = isTest ? "TEST ORDER - NOT PAID" : "NEW PAID ORDER";
        var payment = method.Length > 0 ? $"{paymentId} ({method})" : paymentId;

        var text = new StringBuilder();
        if (isTest) text.AppendLine("TEST ORDER - placed without paying. Do not ship.").AppendLine();
        text.AppendLine($"{(isTest ? "Test order" : "New paid order")} - {orderNumber}")
            .AppendLine($"Paid {paidAt} IST · {payment}")
            .AppendLine()
            .AppendLine("CUSTOMER")
            .AppendLine($"  {name}")
            .AppendLine($"  {email} · +91 {phone}");
        if (gstin.Length > 0) text.AppendLine($"  GSTIN {gstin}");
        text.AppendLine()
            .AppendLine("SHIP TO")
            .AppendLine($"  {street}")
            .AppendLine($"  {place}")
            .AppendLine()
            .AppendLine("ITEMS");
        foreach (var (itemName, qty, amount) in items) text.AppendLine($"  {itemName} x {qty}    Rs {Money(amount)}");
        text.AppendLine();
        foreach (var (label, value) in totals) text.AppendLine($"  {label}: {value}");
        text.AppendLine($"  Total paid: Rs {Money(total)} (incl. GST Rs {Money(tax)})")
            .AppendLine()
            .AppendLine($"Open in admin: {adminUrl}");

        static string h(string s) => WebUtility.HtmlEncode(s);

        var itemRows = new StringBuilder();
        foreach (var (itemName, qty, amount) in items)
        {
            itemRows.Append($"""
                <tr>
                  <td style="padding:8px 10px 8px 0;font-size:15px;color:{Ink};border-bottom:1px solid #f0ece2">{h(itemName)}</td>
                  <td style="padding:8px 10px;font-size:15px;color:{Ink};border-bottom:1px solid #f0ece2;white-space:nowrap">&times; {qty}</td>
                  <td align="right" style="padding:8px 0;font-size:15px;color:{Ink};border-bottom:1px solid #f0ece2;white-space:nowrap">&#8377; {Money(amount)}</td>
                </tr>
                """);
        }

        var customer = new List<(string Label, string Value)>
        {
            ("Customer", name),
            ("Phone", $"+91 {phone}"),
            ("Email", email),
            ("Ship to", street.Length > 0 ? $"{street}, {place}" : place),
        };
        if (gstin.Length > 0) customer.Add(("GSTIN", gstin));

        var html = Shell($"""
            {(isTest
                ? $"""<p style="margin:0 0 14px;padding:10px 14px;border-left:3px solid {Gold};background:#f6f3ec;font-size:14px;color:{Ink}"><strong>Test order, placed without paying.</strong> Do not ship it.</p>"""
                : "")}
            <p style="margin:0 0 6px;font-size:12px;letter-spacing:.12em;color:{(isTest ? Muted : Gold)};font-weight:600">{h(headline)}</p>
            <p style="margin:0 0 4px;font-size:22px;font-weight:600;color:{Olive}">{h(orderNumber)}</p>
            <p style="margin:0 0 20px;font-size:15px;color:{Ink}">&#8377; {Money(total)} &middot; paid {h(paidAt)} IST</p>

            <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px">
              <tr>
                <td style="padding:0 10px 0 0">
                  <a href="tel:+91{h(phone)}"
                     style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;
                            padding:11px 18px;border-radius:4px;font-size:15px">Call +91 {h(phone)}</a>
                </td>
                <td>
                  <a href="https://wa.me/91{h(phone)}"
                     style="display:inline-block;border:1px solid {Olive};color:{Olive};text-decoration:none;
                            padding:10px 18px;border-radius:4px;font-size:15px">WhatsApp</a>
                </td>
              </tr>
            </table>

            {Rows(customer)}

            <p style="margin:22px 0 6px;font-size:13px;color:{Muted}">Items</p>
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">{itemRows}</table>

            <div style="height:12px"></div>
            {Rows(totals)}
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td style="padding:8px 14px 0 0;font-size:15px;font-weight:600;color:{Ink}">Total paid</td>
                <td align="right" style="padding:8px 0 0;font-size:17px;font-weight:600;color:{Olive};white-space:nowrap">&#8377; {Money(total)}</td>
              </tr>
              <tr>
                <td colspan="2" style="padding:2px 0 0;font-size:12px;color:{Muted}">Includes GST of &#8377; {Money(tax)}</td>
              </tr>
            </table>

            <div style="height:24px"></div>
            <a href="{h(adminUrl)}"
               style="display:inline-block;background:{Olive};color:#fff;text-decoration:none;
                      padding:12px 22px;border-radius:4px;font-size:15px">Open in admin</a>

            <div style="height:22px"></div>
            {Rows([("Payment", payment)], muted: true)}
            """);

        return (html, text.ToString());
    }

    /// <summary>"1,600.00" or "1,00,000.00": Indian digit grouping, as on the invoice.</summary>
    private static string Money(decimal amount) =>
        amount.ToString("N2", CultureInfo.GetCultureInfo("en-IN"));

    private static decimal Dec(JsonElement root, string name) =>
        root.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number && v.TryGetDecimal(out var d) ? d : 0m;

    /// <summary>
    /// An unknown template still gets delivered.
    ///
    /// Dropping it would lose a message the rest of the system believed it had
    /// sent. Ugly beats missing — and the payload is right there to debug from.
    /// </summary>
    private static (string, string) Fallback(string templateKey, string payloadJson) =>
        (Shell($"<pre style=\"font-size:13px;color:{Ink}\">{templateKey}\n\n{payloadJson}</pre>"),
         $"{templateKey}\n\n{payloadJson}");

    /// <summary>The frame every email shares: wordmark, body, quiet footer.</summary>
    private static string Shell(string body) => $"""
        <!doctype html>
        <html><body style="margin:0;padding:0;background:#f6f3ec">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
               style="background:#f6f3ec;padding:28px 12px">
          <tr><td align="center">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"
                   style="max-width:520px;background:#fff;border-radius:6px;padding:32px 30px;
                          font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
              <tr><td style="padding-bottom:22px;border-bottom:1px solid #e8e3d8">
                <span style="font-size:23px;font-weight:600;letter-spacing:.14em;color:{Olive}">DIHAT</span>
                <span style="font-size:12px;letter-spacing:.1em;color:{Gold};padding-left:8px">
                  ROOTED IN RURAL INDIA</span>
              </td></tr>
              <tr><td style="padding-top:26px">{body}</td></tr>
              <tr><td style="padding-top:28px;border-top:1px solid #e8e3d8;margin-top:26px">
                <p style="margin:18px 0 0;font-size:12px;color:{Muted}">
                  Nectabee Farms LLP &middot; sales@dihat.in &middot; dihat.in
                </p>
              </td></tr>
            </table>
          </td></tr>
        </table>
        </body></html>
        """;

    private static string Str(JsonElement root, string name) =>
        root.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : "";
}
