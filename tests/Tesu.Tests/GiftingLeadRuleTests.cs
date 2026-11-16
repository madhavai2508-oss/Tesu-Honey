using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Domain.Gifting;
using Tesu.Infrastructure.Messaging;

namespace Tesu.Tests;

/// <summary>
/// The routing rules are a port of the gifting page's lead-routing.ts. These pin
/// the port: if either side changes, the page and the stored route start to
/// disagree, and a buyer shown "we'll plan this with you" is filed as standard.
/// </summary>
public class GiftingLeadRoutingTests
{
    private static GiftingLeadAnswers Answers(
        string quantity = "25-50",
        string budget = "undecided",
        string[]? recipients = null,
        string[]? requirements = null,
        string source = "hero") =>
        new(quantity, budget, recipients ?? ["employees"], requirements ?? [], source);

    [Fact]
    public void A_small_simple_enquiry_is_route_B() =>
        Assert.Equal(new GiftingRouteDecision("B", "default"), GiftingLeadRouting.Decide(Answers()));

    [Theory]
    [InlineData("101-250")]
    [InlineData("251-500")]
    [InlineData("500+")]
    public void More_than_a_hundred_gifts_is_route_A(string quantity) =>
        Assert.Equal("large-quantity", GiftingLeadRouting.Decide(Answers(quantity: quantity)).RuleId);

    [Theory]
    [InlineData("25-50")]
    [InlineData("51-100")]
    [InlineData("undecided")]
    public void Smaller_or_undecided_quantities_do_not_trigger_on_their_own(string quantity) =>
        Assert.Equal("B", GiftingLeadRouting.Decide(Answers(quantity: quantity)).Route);

    [Theory]
    [InlineData("key-clients")]
    [InlineData("leadership")]
    [InlineData("partners")]
    public void Strategic_recipients_are_route_A(string recipient) =>
        Assert.Equal("strategic-relationship",
            GiftingLeadRouting.Decide(Answers(recipients: ["employees", recipient])).RuleId);

    [Fact]
    public void One_complex_requirement_is_not_enough() =>
        Assert.Equal("B", GiftingLeadRouting.Decide(Answers(requirements: ["sample"])).Route);

    [Fact]
    public void Two_complex_requirements_are_route_A() =>
        Assert.Equal("complex-requirement",
            GiftingLeadRouting.Decide(Answers(requirements: ["branding", "multi-address"])).RuleId);

    [Fact]
    public void A_personalised_message_is_not_a_complex_requirement() =>
        Assert.Equal("B", GiftingLeadRouting.Decide(Answers(requirements: ["message", "sample"])).Route);

    [Fact]
    public void Asking_for_help_is_route_A() =>
        Assert.Equal("asked-for-help", GiftingLeadRouting.Decide(Answers(requirements: ["help"])).RuleId);

    [Fact]
    public void Needing_budget_guidance_is_route_A() =>
        Assert.Equal("asked-for-help", GiftingLeadRouting.Decide(Answers(budget: "guidance")).RuleId);

    [Fact]
    public void Opening_the_form_from_format_help_is_route_A() =>
        Assert.Equal("format-help-entry", GiftingLeadRouting.Decide(Answers(source: "format_help")).RuleId);

    [Fact]
    public void The_first_matching_rule_names_the_decision()
    {
        // Large AND strategic AND asked for help: the order in the list decides the label.
        var decision = GiftingLeadRouting.Decide(Answers(
            quantity: "500+", budget: "guidance", recipients: ["key-clients"], requirements: ["help"]));

        Assert.Equal(new GiftingRouteDecision("A", "large-quantity"), decision);
        Assert.Equal("strategic", decision.Tier);
    }
}

public class GiftTypeTests
{
    [Fact]
    public void There_are_fifteen_boxes_keyed_like_the_shops_bundles()
    {
        var types = GiftingLeadOptions.GiftTypes;

        Assert.Equal(15, types.Count);
        Assert.Equal(4, types.Keys.Count(k => !k.Contains('-')));
        Assert.Equal(6, types.Keys.Count(k => k.Count(c => c == '-') == 1));
        Assert.Equal(4, types.Keys.Count(k => k.Count(c => c == '-') == 2));
        // Every key is exactly what the shop's Bundle.BuildKey makes of its honeys.
        Assert.All(types.Keys, k => Assert.Equal(Tesu.Domain.Catalog.Bundle.BuildKey(k.Split('-')), k));
        Assert.Equal("Duo Gift · Tulsi + Acacia", types["acacia-tulsi"]);
        Assert.Equal("Complete Collection · Tulsi + Acacia + Multifloral + Barseem", types["acacia-barseem-multifloral-tulsi"]);
    }
}

public class GiftingLeadValidationTests
{
    private static readonly DateTime Now = new(2026, 9, 15, 6, 0, 0, DateTimeKind.Utc);

    private static GiftingLeadInput Valid() => new()
    {
        GiftType = "acacia-tulsi",
        Quantity = "51-100",
        Budget = "undecided",
        DeliveryDate = "2026-10-20",
        Recipients = ["employees"],
        Requirements = [],
        Name = "Asha Verma",
        Company = "Verma Textiles",
        Phone = "+91 98765 43210",
        Email = "Asha@VermaTextiles.in",
        City = "Indore",
        Consent = true,
        Source = "hero",
    };

    [Fact]
    public void A_complete_submission_is_accepted_and_normalised()
    {
        var (lead, field) = GiftingLeadService.Validate(Valid(), Now);

        Assert.Null(field);
        Assert.NotNull(lead);
        Assert.Equal("9876543210", lead.Phone);
        Assert.Equal("asha@vermatextiles.in", lead.Email);
        Assert.Equal(new DateOnly(2026, 10, 20), lead.DeliveryDate);
        Assert.Equal("B", lead.Route);
        Assert.Equal("not_offered", lead.ConsultationStatus);
        Assert.Equal("gifting-requirement-form:hero", lead.ConsentSource);
        Assert.Equal(Now, lead.ConsentAt);
        Assert.Equal(32, lead.Fingerprint.Length);
    }

    public static TheoryData<string, GiftingLeadInput> Invalid() => new()
    {
        { "giftType", Valid() with { GiftType = null } },
        { "giftType", Valid() with { GiftType = "tulsi-mango" } },
        { "quantity", Valid() with { Quantity = "10000" } },
        { "budget", Valid() with { Budget = "₹5000" } },
        { "date", Valid() with { DeliveryDate = "20/10/2026" } },
        { "date", Valid() with { DeliveryDate = "2026-02-30" } },
        { "date", Valid() with { DeliveryDate = "2025-10-20" } },
        { "recipients", Valid() with { Recipients = ["everyone"] } },
        { "name", Valid() with { Name = "   " } },
        { "company", Valid() with { Company = null } },
        { "phone", Valid() with { Phone = "12345" } },
        { "phone", Valid() with { Phone = "5876543210" } },
        { "phone", Valid() with { Phone = "9999999999" } },
        { "city", Valid() with { City = "12345" } },
        { "city", Valid() with { City = "<script>" } },
        { "email", Valid() with { Email = "asha@" } },
        { "city", Valid() with { City = "" } },
        { "consent", Valid() with { Consent = false } },
    };

    [Theory]
    [MemberData(nameof(Invalid))]
    public void The_first_bad_field_is_named(string expected, GiftingLeadInput input)
    {
        var (lead, field) = GiftingLeadService.Validate(input, Now);

        Assert.Null(lead);
        Assert.Equal(expected, field);
    }

    [Fact]
    public void An_undecided_date_needs_no_date()
    {
        var (lead, _) = GiftingLeadService.Validate(Valid() with { DateUndecided = true, DeliveryDate = "garbage" }, Now);
        Assert.Null(lead!.DeliveryDate);
    }

    [Fact]
    public void Unknown_choices_are_dropped_and_known_ones_kept_in_form_order()
    {
        var (lead, _) = GiftingLeadService.Validate(Valid() with
        {
            Recipients = ["delegates", "not-a-group", "employees", "employees"],
            Requirements = ["sample", "<script>", "branding"],
        }, Now);

        Assert.Equal(["employees", "delegates"], lead!.Recipients);
        Assert.Equal(["branding", "sample"], lead.Requirements);
        // Branding and a sample are two complex requirements.
        Assert.Equal("complex-requirement", lead.RouteRuleId);
    }

    [Fact]
    public void An_unknown_source_falls_back_rather_than_failing()
    {
        var (lead, _) = GiftingLeadService.Validate(Valid() with { Source = "somewhere-else" }, Now);
        Assert.Equal("hero", lead!.Source);
    }

    [Fact]
    public void Free_text_is_trimmed_and_capped()
    {
        var (lead, _) = GiftingLeadService.Validate(Valid() with
        {
            Name = "  Asha  ",
            Note = new string('x', 5000),
        }, Now);

        Assert.Equal("Asha", lead!.Name);
        Assert.Equal(1000, lead.Note!.Length);
    }

    [Fact]
    public void Campaign_keeps_only_tracking_shaped_keys()
    {
        var (lead, _) = GiftingLeadService.Validate(Valid() with
        {
            Campaign = new() { ["utm_source"] = "qr", ["Bad Key"] = "x", ["utm_medium"] = "event" },
        }, Now);

        Assert.Equal("""{"utm_source":"qr","utm_medium":"event"}""", lead!.CampaignJson);
    }

    [Fact]
    public void The_same_answers_give_the_same_fingerprint_and_a_change_does_not()
    {
        var (first, _) = GiftingLeadService.Validate(Valid(), Now);
        var (again, _) = GiftingLeadService.Validate(Valid() with { Phone = "09876543210", Company = "VERMA TEXTILES" }, Now.AddMinutes(3));
        var (changed, _) = GiftingLeadService.Validate(Valid() with { Quantity = "101-250" }, Now);
        var (otherBox, _) = GiftingLeadService.Validate(Valid() with { GiftType = "barseem" }, Now);
        Assert.NotEqual(first!.Fingerprint, otherBox!.Fingerprint);

        Assert.Equal(first!.Fingerprint, again!.Fingerprint);
        Assert.NotEqual(first.Fingerprint, changed!.Fingerprint);
    }
}

public class CalWebhookTests
{
    private const string Secret = "cal-secret-for-tests";

    private static string Sign(string body) =>
        Convert.ToHexString(System.Security.Cryptography.HMACSHA256.HashData(
            System.Text.Encoding.UTF8.GetBytes(Secret), System.Text.Encoding.UTF8.GetBytes(body))).ToLowerInvariant();

    [Fact]
    public void Only_the_right_secret_signs_the_body()
    {
        var body = """{"triggerEvent":"PING"}""";
        var bytes = System.Text.Encoding.UTF8.GetBytes(body);

        Assert.True(CalWebhook.IsSignatureValid(bytes, Sign(body), Secret));
        Assert.True(CalWebhook.IsSignatureValid(bytes, Sign(body).ToUpperInvariant(), Secret));
        Assert.False(CalWebhook.IsSignatureValid(bytes, Sign(body), "another-secret"));
        Assert.False(CalWebhook.IsSignatureValid(System.Text.Encoding.UTF8.GetBytes(body + " "), Sign(body), Secret));
        Assert.False(CalWebhook.IsSignatureValid(bytes, "no-secret-provided", Secret));
        Assert.False(CalWebhook.IsSignatureValid(bytes, null, Secret));
    }

    [Fact]
    public void A_booking_is_read_from_cal_coms_payload()
    {
        var leadRef = Guid.NewGuid();
        var json = $$"""
            {
              "triggerEvent": "BOOKING_CREATED",
              "createdAt": "2026-09-15T10:00:00.000Z",
              "payload": {
                "uid": "bFJeNb2uX8ANpT3JL5EfXw",
                "startTime": "2026-09-17T06:00:00.000Z",
                "endTime": "2026-09-17T06:20:00.000Z",
                "attendees": [{ "name": "Asha Verma", "email": "Asha@Verma.in", "timeZone": "Asia/Kolkata" }],
                "responses": { "phone": { "label": "Phone", "value": "+91 98765 43210" }, "company": "Verma Textiles" },
                "location": "integrations:google:meet",
                "videoCallData": { "type": "google_video", "url": "https://meet.google.com/abc-defg-hij" },
                "metadata": { "videoCallUrl": "https://meet.google.com/abc-defg-hij", "leadRef": "{{leadRef}}" },
                "status": "ACCEPTED"
              }
            }
            """;

        var booking = CalWebhook.Parse(json)!;

        Assert.Equal("BOOKING_CREATED", booking.Trigger);
        Assert.Equal("bFJeNb2uX8ANpT3JL5EfXw", booking.Uid);
        Assert.Equal(leadRef, booking.LeadRef);
        Assert.Equal(new DateTime(2026, 9, 17, 6, 0, 0, DateTimeKind.Utc), booking.StartsAtUtc);
        Assert.Equal(DateTimeKind.Utc, booking.StartsAtUtc!.Value.Kind);
        Assert.Equal("https://meet.google.com/abc-defg-hij", booking.MeetingUrl);
        Assert.Equal("asha@verma.in", booking.AttendeeEmail);
        Assert.Equal("+91 98765 43210", booking.AttendeePhone);
    }

    [Theory]
    [InlineData("""{"triggerEvent":"PING","payload":{"type":"Test"}}""")]
    [InlineData("""{"payload":{"uid":"x"}}""")]
    [InlineData("""not json at all""")]
    [InlineData("""{"triggerEvent":"BOOKING_CREATED","payload":{"uid":"x","metadata":{"leadRef":"not-a-guid"},"attendees":"oops"}}""")]
    public void Anything_unrecognisable_is_skipped_or_read_without_throwing(string json)
    {
        var booking = CalWebhook.Parse(json);
        if (booking is not null) Assert.Null(booking.LeadRef);
    }

    [Fact]
    public void Meeting_times_are_told_in_IST() =>
        Assert.Equal(
            new GiftingConsultationService.MeetingTime("Thursday, 17 September 2026", "11:30 AM – 11:50 AM IST", "17 Sep 2026, 11:30 AM IST"),
            GiftingConsultationService.Describe(new DateTime(2026, 9, 17, 6, 0, 0, DateTimeKind.Utc), new DateTime(2026, 9, 17, 6, 20, 0, DateTimeKind.Utc)));
}

public class GiftingBookingEmailTests
{
    [Fact]
    public void The_buyer_confirmation_leads_with_the_time_and_the_link()
    {
        var payload = """
            {"moved":false,"firstName":"Asha","company":"Verma <Textiles>","reference":"2921C8B8",
             "day":"Thursday, 17 September 2026","time":"11:30 AM – 11:50 AM IST",
             "meetingUrl":"https://meet.google.com/abc-defg-hij",
             "rescheduleUrl":"https://app.cal.com/reschedule/uid-1","cancelUrl":"https://app.cal.com/booking/uid-1?cancel=true",
             "quantity":"251–500","recipients":["Key clients"],"requirements":["Corporate branding"],"whatsapp":"919232830133"}
            """;

        var (html, text) = EmailTemplates.Render("gifting.booking.confirmed", payload);

        Assert.Contains("YOUR CONSULTATION IS CONFIRMED", html, StringComparison.Ordinal);
        Assert.Contains("Thursday, 17 September 2026", html, StringComparison.Ordinal);
        Assert.Contains("href=\"https://meet.google.com/abc-defg-hij\"", html, StringComparison.Ordinal);
        Assert.Contains("https://app.cal.com/reschedule/uid-1", html, StringComparison.Ordinal);
        Assert.Contains("+91 92328 30133", html, StringComparison.Ordinal);
        Assert.Contains("2921C8B8", html, StringComparison.Ordinal);
        Assert.Contains("Dear Asha,", text, StringComparison.Ordinal);
        Assert.Contains("When: Thursday, 17 September 2026, 11:30 AM – 11:50 AM IST", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_link_that_is_not_https_never_reaches_an_href()
    {
        var payload = """
            {"moved":true,"firstName":"Asha","reference":"2921C8B8","day":"Thursday","time":"11:30 AM IST",
             "meetingUrl":"javascript:alert(1)","rescheduleUrl":"http://evil.example/r","cancelUrl":"",
             "quantity":"25–50","recipients":[],"requirements":[],"whatsapp":"919232830133"}
            """;

        var (html, _) = EmailTemplates.Render("gifting.booking.confirmed", payload);

        Assert.Contains("YOUR CONSULTATION HAS MOVED", html, StringComparison.Ordinal);
        Assert.DoesNotContain("javascript:", html, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("evil.example", html, StringComparison.Ordinal);
        Assert.Contains("will call you", html, StringComparison.Ordinal);
    }

    [Fact]
    public void Sales_hear_about_bookings_and_cancellations()
    {
        var booked = EmailTemplates.Render("gifting.booking.sales", """
            {"moved":false,"leadNumber":"DG-0009","reference":"2921C8B8","company":"Verma Textiles","name":"Asha","city":"Indore",
             "phone":"9876543210","email":"asha@verma.in","day":"Thursday, 17 September 2026","time":"11:30 AM – 11:50 AM IST",
             "meetingUrl":"https://meet.google.com/abc","quantity":"251–500","recipients":["Key clients"],"requirements":[]}
            """);
        Assert.Contains("CONSULTATION BOOKED", booked.Html, StringComparison.Ordinal);
        Assert.Contains("tel:+919876543210", booked.Html, StringComparison.Ordinal);

        var cancelled = EmailTemplates.Render("gifting.booking.cancelled", """
            {"leadNumber":"DG-0009","reference":"2921C8B8","company":"Verma Textiles","name":"Asha","phone":"9876543210",
             "was":"17 Sep 2026, 11:30 AM IST","reason":"Travelling that week"}
            """);
        Assert.Contains("CONSULTATION CANCELLED", cancelled.Html, StringComparison.Ordinal);
        Assert.Contains("Travelling that week", cancelled.Text, StringComparison.Ordinal);
    }
}

public class GiftingLeadEmailTests
{
    [Fact]
    public void Everything_the_visitor_typed_is_encoded()
    {
        var payload = """
            {"leadNumber":"DG-0001","route":"A","routeReason":"More than 100 gifts",
             "name":"<b>Asha</b>","company":"<a href=\"https://evil.example\">Verma</a>","city":"Indore",
             "phone":"9876543210","email":"asha@verma.in","quantity":"101–250","budget":"Need guidance",
             "deliveryDate":"20 Oct 2026","recipients":["Key clients"],"requirements":["Corporate branding"],
             "note":"Line one\n<script>alert(1)</script>","source":"Hero button","campaign":null,
             "receivedAtIst":"15 Sep 2026, 11:30 AM"}
            """;

        var (html, text) = EmailTemplates.Render("gifting.lead", payload);

        Assert.DoesNotContain("<script>", html, StringComparison.Ordinal);
        Assert.DoesNotContain("evil.example\">", html, StringComparison.Ordinal);
        Assert.Contains("&lt;b&gt;Asha&lt;/b&gt;", html, StringComparison.Ordinal);
        Assert.Contains("tel:+919876543210", html, StringComparison.Ordinal);
        Assert.Contains("https://wa.me/919876543210", html, StringComparison.Ordinal);
        Assert.Contains("CONSULTATION OFFERED", html, StringComparison.Ordinal);

        // The plain-text part carries the same facts.
        Assert.Contains("Phone: +91 9876543210", text, StringComparison.Ordinal);
        Assert.Contains("For: Key clients", text, StringComparison.Ordinal);
    }

    [Fact]
    public void A_lead_without_email_or_note_still_renders()
    {
        var payload = """
            {"leadNumber":"DG-0002","route":"B","routeReason":"Standard enquiry","name":"Ravi","company":"RK Traders",
             "city":"Bhopal","phone":"9123456780","email":null,"quantity":"25–50","budget":"Not decided yet",
             "deliveryDate":null,"recipients":["Employees"],"requirements":[],"note":null,"source":"Sticky bar",
             "campaign":null,"receivedAtIst":"15 Sep 2026, 11:30 AM"}
            """;

        var (html, text) = EmailTemplates.Render("gifting.lead", payload);

        Assert.Contains("STANDARD ENQUIRY", html, StringComparison.Ordinal);
        Assert.Contains("Not decided yet", html, StringComparison.Ordinal);
        Assert.DoesNotContain("mailto:", html, StringComparison.Ordinal);
        Assert.Contains("Email: not given", text, StringComparison.Ordinal);
    }
}
