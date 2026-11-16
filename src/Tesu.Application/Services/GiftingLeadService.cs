using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Common;
using Tesu.Domain.Gifting;

namespace Tesu.Application.Services;

/// <summary>What happened to a submission.</summary>
/// <param name="Lead">Null only when <paramref name="Field"/> is set.</param>
/// <param name="Field">The first field that failed validation, in form order.</param>
public sealed record GiftingLeadSubmission(GiftingLeadCreated? Lead, string? Field)
{
    public static GiftingLeadSubmission Invalid(string field) => new(null, field);
}

/// <summary>
/// Takes a corporate gifting requirement from the landing page, decides whether
/// it earns a planning consultation, stores it, and tells the sales team.
///
/// The page validates everything below before it sends, so a real visitor never
/// sees these rules fail. They are here because the page runs in a browser that
/// anyone can edit: the stored route, the consent timestamp and the tier are
/// decided on this side, never read from the request.
/// </summary>
public sealed partial class GiftingLeadService(
    IDbConnectionFactory db,
    IGiftingLeadRepository leads,
    IOutboxRepository outbox,
    ISettingsRepository settings,
    TimeProvider clock,
    ILogger<GiftingLeadService> log)
{
    /// <summary>The same answers again inside this window are the same enquiry, resent.</summary>
    public static readonly TimeSpan DuplicateWindow = TimeSpan.FromMinutes(10);

    /// <summary>A phone number is offered the consultation booking for at most this many gift boxes a day (IST).</summary>
    public const int MaxSlotsPerDay = 2;

    public const string AlertTemplateKey = "gifting.lead";

    private const int MaxRequirementNoteLength = 1000;

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}$")]
    private static partial Regex IsoDate();

    [GeneratedRegex(@"^[a-z_]{1,20}$")]
    private static partial Regex CampaignKey();

    [GeneratedRegex(@"^\p{L}[\p{L}\s.,()'-]{1,79}$")]
    private static partial Regex CityShape();

    public async Task<GiftingLeadSubmission> SubmitAsync(GiftingLeadInput input, CancellationToken ct = default)
    {
        var nowUtc = clock.GetUtcNow().UtcDateTime;
        var (lead, field) = Validate(input, nowUtc);
        if (lead is null) return GiftingLeadSubmission.Invalid(field!);

        var config = await settings.GetAllAsync(ct);
        var alertTo = ParseRecipients(config.GetValueOrDefault("gifting.alert_email", ""));

        await using var conn = await db.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

        try
        {
            var existing = await leads.FindRecentAsync(
                lead.Fingerprint, lead.ConsentAt - DuplicateWindow, conn, tx, ct);

            if (existing is not null)
            {
                await tx.CommitAsync(ct);
                log.LogInformation("Gifting lead {LeadNumber} resubmitted; returning the stored lead", existing.LeadNumber);
                return new GiftingLeadSubmission(existing, null);
            }

            /*
                The daily limit. Only a request that would be offered the booking counts,
                and a request over the limit is stored anyway — the buyer is not turned
                away, they are called instead of shown the calendar.
            */
            if (lead.Route == "A")
            {
                var istMidnightUtc = IndiaTime.DateFor(nowUtc).ToDateTime(TimeOnly.MinValue) - IndiaTime.Offset;
                var offeredToday = await leads.CountSlotOffersSinceAsync(lead.Phone, istMidnightUtc, conn, tx, ct);
                if (offeredToday >= MaxSlotsPerDay) lead = lead with { ConsultationStatus = "slot_limit" };
            }

            // The same buyer's other gift boxes, for the sales email.
            var siblings = await leads.GetSiblingsAsync(lead.Phone, null, conn, tx, ct);

            var created = await leads.InsertAsync(lead, conn, tx, ct);

            /*
                The alert commits with the lead. If the mail server is down the
                message waits in the outbox and retries; what cannot happen is a
                lead stored with nobody ever told about it.
            */
            foreach (var recipient in alertTo)
            {
                await outbox.EnqueueAsync(BuildAlert(created, lead, siblings, recipient), conn, tx, ct);
            }

            await tx.CommitAsync(ct);

            // Route and rule only. Never the name, number, email or note.
            log.LogInformation(
                "Gifting lead {LeadNumber} stored (route {Route}, rule {RuleId}, {AlertCount} alert(s))",
                created.LeadNumber, created.Route, lead.RouteRuleId, alertTo.Count);

            if (alertTo.Count == 0)
            {
                log.LogWarning("gifting.alert_email is empty; lead {LeadNumber} was stored without an alert", created.LeadNumber);
            }

            return new GiftingLeadSubmission(created, null);
        }
        catch
        {
            await tx.RollbackAsync(CancellationToken.None);
            throw;
        }
    }

    /// <summary>
    /// Records the button the buyer pressed on the thank-you screen.
    /// Null means the action is not one the screen offers; false means no such lead.
    /// </summary>
    public async Task<bool?> RecordNextStepAsync(Guid publicId, string? action, CancellationToken ct = default)
    {
        if (action is null || !GiftingLeadOptions.NextSteps.TryGetValue(action, out var status)) return null;
        return await leads.RecordNextStepAsync(publicId, status, action, ct);
    }

    /// <summary>
    /// Rebuilds the lead field by field from the request. Nothing is copied across
    /// wholesale: unknown values are rejected, duplicates dropped, free text trimmed
    /// and capped. Fields are checked in the order the form asks for them, so the
    /// error names the earliest step a visitor would have to go back to.
    /// </summary>
    public static (NewGiftingLead? Lead, string? Field) Validate(GiftingLeadInput input, DateTime nowUtc)
    {
        var giftType = Clean(input.GiftType, 80);
        if (!GiftingLeadOptions.GiftTypes.ContainsKey(giftType)) return (null, "giftType");

        var quantity = Clean(input.Quantity, 20);
        if (!GiftingLeadOptions.Quantities.ContainsKey(quantity)) return (null, "quantity");

        var budget = Clean(input.Budget, 20);
        if (!GiftingLeadOptions.Budgets.ContainsKey(budget)) return (null, "budget");

        DateOnly? deliveryDate = null;
        if (!input.DateUndecided)
        {
            var raw = Clean(input.DeliveryDate, 10);
            if (!IsoDate().IsMatch(raw) ||
                !DateOnly.TryParseExact(raw, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
            {
                return (null, "date");
            }

            // A Diwali gift for last year is a typo. More than two years out is too.
            // One day of slack behind: the page's date picker takes "today" from the
            // visitor's clock, which can still be yesterday somewhere west of India.
            var todayIst = DateOnly.FromDateTime(nowUtc + IndiaTime.Offset);
            if (parsed < todayIst.AddDays(-1) || parsed > todayIst.AddYears(2)) return (null, "date");

            deliveryDate = parsed;
        }

        var recipients = Pick(input.Recipients, GiftingLeadOptions.Recipients);
        if (recipients.Count == 0) return (null, "recipients");

        var requirements = Pick(input.Requirements, GiftingLeadOptions.Requirements);

        var name = Clean(input.Name, 120);
        if (name.Length == 0) return (null, "name");

        var company = Clean(input.Company, 160);
        if (company.Length == 0) return (null, "company");

        var phone = ContactNormalizer.NormalizePhone(input.Phone);
        // One digit ten times is someone getting past the field, not a phone. Checked
        // here rather than in ContactNormalizer, which the shop's sign-in shares.
        if (phone is null || phone.Distinct().Count() == 1) return (null, "phone");

        string? email = null;
        if (!string.IsNullOrWhiteSpace(input.Email))
        {
            email = input.Email.Trim().Length > 160 ? null : ContactNormalizer.NormalizeEmail(input.Email);
            if (email is null) return (null, "email");
        }

        // The page only offers "City, State" labels from its list of Indian cities;
        // this is the looser server-side floor: letters, spaces and . , ( ) - only.
        var city = Clean(input.City, 80);
        if (!CityShape().IsMatch(city)) return (null, "city");

        // Consent must be an explicit yes. The form's checkbox starts unticked.
        if (!input.Consent) return (null, "consent");

        var source = Clean(input.Source, 20);
        if (!GiftingLeadOptions.Sources.ContainsKey(source)) source = "hero";

        var note = Clean(input.Note, MaxRequirementNoteLength);

        var decision = GiftingLeadRouting.Decide(new GiftingLeadAnswers(quantity, budget, recipients, requirements, source));

        var lead = new NewGiftingLead
        {
            GiftType = giftType,
            Quantity = quantity,
            Budget = budget,
            DeliveryDate = deliveryDate,
            Recipients = recipients,
            Requirements = requirements,
            Note = note.Length == 0 ? null : note,
            Name = name,
            Company = company,
            Phone = phone,
            Email = email,
            City = city,
            ConsentAt = nowUtc,
            // Where consent was given: this form, from this button.
            ConsentSource = $"gifting-requirement-form:{source}",
            Source = source,
            CampaignJson = CampaignJson(input.Campaign),
            Route = decision.Route,
            RouteRuleId = decision.RuleId,
            Tier = decision.Tier,
            ConsultationStatus = decision.Route == "A" ? "offered" : "not_offered",
            Fingerprint = [],
        };

        return (lead with { Fingerprint = Fingerprint(lead) }, null);
    }

    private static string Clean(string? value, int max)
    {
        var trimmed = value?.Trim() ?? "";
        return trimmed.Length > max ? trimmed[..max].TrimEnd() : trimmed;
    }

    /// <summary>Known ids only, each once, in the order the form lists them.</summary>
    private static List<string> Pick(List<string>? chosen, IReadOnlyDictionary<string, string> options)
    {
        if (chosen is null) return [];
        var set = chosen.ToHashSet(StringComparer.Ordinal);
        return options.Keys.Where(set.Contains).ToList();
    }

    /// <summary>utm_* style keys only, ten at most, values capped — a QR code's worth, not a payload.</summary>
    private static string? CampaignJson(Dictionary<string, string>? campaign)
    {
        if (campaign is null) return null;

        var kept = campaign
            .Where(p => CampaignKey().IsMatch(p.Key) && p.Value is not null)
            .Take(10)
            .ToDictionary(p => p.Key, p => p.Value.Length > 120 ? p.Value[..120] : p.Value);

        return kept.Count == 0 ? null : JsonSerializer.Serialize(kept);
    }

    /// <summary>
    /// A hash of everything the buyer answered. Two submissions with the same
    /// fingerprint are one enquiry sent twice; change any answer and it is new.
    /// </summary>
    private static byte[] Fingerprint(NewGiftingLead lead)
    {
        // The gift box is part of it: the same buyer asking for a second box is a
        // second request, not a resend of the first.
        var canonical = string.Join('\u001f',
            lead.GiftType, lead.Quantity, lead.Budget, lead.DeliveryDate?.ToString("yyyy-MM-dd") ?? "",
            string.Join(',', lead.Recipients), string.Join(',', lead.Requirements), lead.Note ?? "",
            lead.Name.ToLowerInvariant(), lead.Company.ToLowerInvariant(), lead.Phone,
            lead.Email ?? "", lead.City.ToLowerInvariant());

        return SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
    }

    /// <summary>The sales inboxes in a <c>gifting.alert_email</c> setting: valid addresses only, each once.</summary>
    public static List<string> ParseRecipients(string raw) =>
        raw.Split([',', ';'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(ContactNormalizer.NormalizeEmail)
            .OfType<string>()
            .Distinct(StringComparer.Ordinal)
            .ToList();

    private static OutboxMessage BuildAlert(
        GiftingLeadCreated created, NewGiftingLead lead, IReadOnlyList<GiftingLeadSibling> siblings, string recipient)
    {
        var quantity = GiftingLeadOptions.Label(GiftingLeadOptions.Quantities, lead.Quantity);
        var priority = lead.Route == "A" ? "Consultation" : "Standard";

        return new OutboxMessage
        {
            Channel = "email",
            Recipient = recipient,
            TemplateKey = AlertTemplateKey,
            // The inbox line should be enough to decide what to open first.
            Subject = Truncate($"{priority} gifting lead {created.LeadNumber} · {lead.Company} · {quantity} gifts", 300),
            PayloadJson = JsonSerializer.Serialize(new
            {
                leadNumber = created.LeadNumber,
                // What the buyer was shown and will quote on WhatsApp.
                reference = GiftingLeadNumbers.Reference(created.PublicId),
                giftType = GiftingLeadOptions.Label(GiftingLeadOptions.GiftTypes, lead.GiftType),
                slotLimit = created.SlotLimitReached,
                otherRequests = siblings.Select(s =>
                    $"{s.LeadNumber} · {(s.GiftType is null ? "Gift box not asked" : GiftingLeadOptions.Label(GiftingLeadOptions.GiftTypes, s.GiftType))} · " +
                    $"{GiftingLeadOptions.Label(GiftingLeadOptions.Quantities, s.Quantity)} · " +
                    $"{(s.ReceivedAt + IndiaTime.Offset).ToString("d MMM", CultureInfo.InvariantCulture)}").ToArray(),
                route = lead.Route,
                routeReason = GiftingLeadRouting.Explain(lead.RouteRuleId),
                name = lead.Name,
                company = lead.Company,
                city = lead.City,
                phone = lead.Phone,
                email = lead.Email,
                quantity,
                budget = GiftingLeadOptions.Label(GiftingLeadOptions.Budgets, lead.Budget),
                deliveryDate = lead.DeliveryDate?.ToString("d MMM yyyy", CultureInfo.InvariantCulture),
                recipients = lead.Recipients.Select(r => GiftingLeadOptions.Label(GiftingLeadOptions.Recipients, r)).ToArray(),
                requirements = lead.Requirements.Select(r => GiftingLeadOptions.Label(GiftingLeadOptions.Requirements, r)).ToArray(),
                note = lead.Note,
                source = GiftingLeadOptions.Label(GiftingLeadOptions.Sources, lead.Source),
                campaign = CampaignText(lead.CampaignJson),
                receivedAtIst = (lead.ConsentAt + IndiaTime.Offset).ToString("d MMM yyyy, h:mm tt", CultureInfo.InvariantCulture),
            }),
            RelatedEntityType = "GiftingLead",
            RelatedEntityId = created.GiftingLeadId.ToString(CultureInfo.InvariantCulture),
        };
    }

    /// <summary>"utm_source: qr · utm_medium: event" — readable in an inbox, unlike the stored JSON.</summary>
    private static string? CampaignText(string? campaignJson)
    {
        if (campaignJson is null) return null;
        var pairs = JsonSerializer.Deserialize<Dictionary<string, string>>(campaignJson) ?? [];
        return string.Join(" · ", pairs.Select(p => $"{p.Key}: {p.Value}"));
    }

    private static string Truncate(string s, int max) => s.Length <= max ? s : s[..(max - 1)] + "…";
}
