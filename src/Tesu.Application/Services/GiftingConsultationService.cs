using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Common;
using Tesu.Domain.Gifting;

namespace Tesu.Application.Services;

public enum GiftingBookingOutcome
{
    /// <summary>A new or moved meeting was recorded and its emails queued.</summary>
    Recorded,
    /// <summary>The same booking arrived again — Cal.com retries — so nothing changed.</summary>
    Duplicate,
    Cancelled,
    /// <summary>No lead matched. Answered 200 anyway: a retry would not find one either.</summary>
    Unmatched,
    /// <summary>An event this service does not act on (a ping, a stale cancellation).</summary>
    Ignored,
}

/// <summary>
/// Route A's planning consultation, booked on Cal.com.
///
/// Cal.com calls the API when a meeting is booked, moved or cancelled. The booking
/// is tied back to its lead — by the reference the thank-you screen put in the
/// booking link, failing that by email or phone — the lead is marked booked with
/// the meeting's time and link, and two emails are queued in the same transaction:
/// a confirmation to the buyer in Dihat's own voice, and a heads-up to sales.
///
/// Cal.com sends its own calendar invite as well. Ours is the one that says what
/// the call is for and what to have ready.
/// </summary>
public sealed class GiftingConsultationService(
    IDbConnectionFactory db,
    IGiftingLeadRepository leads,
    IOutboxRepository outbox,
    ISettingsRepository settings,
    ILogger<GiftingConsultationService> log)
{
    public const string BuyerTemplateKey = "gifting.booking.confirmed";
    public const string SalesTemplateKey = "gifting.booking.sales";
    public const string CancelledTemplateKey = "gifting.booking.cancelled";

    /// <summary>Where Cal.com serves a booking's reschedule and cancel pages.</summary>
    public const string CalAppUrl = "https://app.cal.com";

    /// <summary>A booking without the reference is matched by email or phone on a lead this recent.</summary>
    public static readonly TimeSpan FallbackMatchWindow = TimeSpan.FromDays(60);

    public async Task<GiftingBookingOutcome> HandleAsync(GiftingBooking booking, DateTime nowUtc, CancellationToken ct = default)
    {
        var isCancel = booking.Trigger == "BOOKING_CANCELLED";
        var isBooking = booking.Trigger is "BOOKING_CREATED" or "BOOKING_RESCHEDULED";
        if (!isCancel && !isBooking) return GiftingBookingOutcome.Ignored;
        if (isBooking && booking.StartsAtUtc is null) return GiftingBookingOutcome.Ignored;

        var config = await settings.GetAllAsync(ct);
        var salesInboxes = GiftingLeadService.ParseRecipients(config.GetValueOrDefault("gifting.alert_email", ""));
        var whatsapp = config.GetValueOrDefault("gifting.whatsapp", "919232830133");

        await using var conn = await db.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

        try
        {
            var lead = await leads.FindForBookingAsync(
                booking, ContactNormalizer.NormalizePhone(booking.AttendeePhone), nowUtc - FallbackMatchWindow, conn, tx, ct);

            if (lead is null)
            {
                await tx.CommitAsync(ct);
                log.LogWarning("Cal.com {Trigger} {Uid} matched no gifting lead", booking.Trigger, booking.Uid);
                return GiftingBookingOutcome.Unmatched;
            }

            if (isCancel)
            {
                var cancelled = await leads.RecordCancellationAsync(lead.GiftingLeadId, booking, conn, tx, ct);
                if (cancelled)
                {
                    foreach (var inbox in salesInboxes)
                    {
                        await outbox.EnqueueAsync(CancelledAlert(lead, booking, inbox), conn, tx, ct);
                    }
                }

                await tx.CommitAsync(ct);
                log.LogInformation("Cal.com cancellation for {LeadNumber}: {Outcome}", lead.LeadNumber, cancelled ? "recorded" : "stale, ignored");
                return cancelled ? GiftingBookingOutcome.Cancelled : GiftingBookingOutcome.Ignored;
            }

            if (lead.BookingUid == booking.Uid && lead.MeetingStartsAt == booking.StartsAtUtc)
            {
                await tx.CommitAsync(ct);
                return GiftingBookingOutcome.Duplicate;
            }

            // A reschedule, or a second booking for a lead that already had one.
            var moved = booking.Trigger == "BOOKING_RESCHEDULED" || lead.MeetingStartsAt is not null;
            var when = Describe(booking.StartsAtUtc!.Value, booking.EndsAtUtc);

            await leads.RecordBookingAsync(lead.GiftingLeadId, booking, when.Short, conn, tx, ct);

            var buyerEmail = booking.AttendeeEmail ?? lead.Email;
            if (buyerEmail is not null)
            {
                await outbox.EnqueueAsync(BuyerConfirmation(lead, booking, when, moved, whatsapp, buyerEmail), conn, tx, ct);
            }

            foreach (var inbox in salesInboxes)
            {
                await outbox.EnqueueAsync(SalesAlert(lead, booking, when, moved, inbox), conn, tx, ct);
            }

            await tx.CommitAsync(ct);
            log.LogInformation("Consultation {Action} for {LeadNumber} at {StartsAt:o}",
                moved ? "moved" : "booked", lead.LeadNumber, booking.StartsAtUtc);
            return GiftingBookingOutcome.Recorded;
        }
        catch
        {
            await tx.RollbackAsync(CancellationToken.None);
            throw;
        }
    }

    /// <summary>The meeting's time in IST, the three ways the emails and the timeline need it.</summary>
    public sealed record MeetingTime(string Day, string Time, string Short);

    public static MeetingTime Describe(DateTime startsUtc, DateTime? endsUtc)
    {
        var start = IndiaTime.ToIst(startsUtc);
        var end = IndiaTime.ToIst(endsUtc ?? startsUtc.AddMinutes(20));
        var culture = CultureInfo.InvariantCulture;

        return new MeetingTime(
            Day: start.ToString("dddd, d MMMM yyyy", culture),
            Time: $"{start.ToString("h:mm tt", culture)} – {end.ToString("h:mm tt", culture)} IST",
            Short: $"{start.ToString("d MMM yyyy, h:mm tt", culture)} IST");
    }

    private static string[] Labels(string csv, IReadOnlyDictionary<string, string> options) =>
        csv.Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Select(id => GiftingLeadOptions.Label(options, id))
            .ToArray();

    private static OutboxMessage BuyerConfirmation(
        GiftingBookingLead lead, GiftingBooking booking, MeetingTime when, bool moved, string whatsapp, string email)
    {
        var start = IndiaTime.ToIst(booking.StartsAtUtc!.Value);
        var firstName = (booking.AttendeeName ?? lead.Name).Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "";

        return new OutboxMessage
        {
            Channel = "email",
            Recipient = email,
            TemplateKey = BuyerTemplateKey,
            Subject = moved
                ? $"Updated: your Dihat gifting consultation, {start.ToString("ddd d MMM 'at' h:mm tt", CultureInfo.InvariantCulture)}"
                : $"Confirmed: your Dihat gifting consultation, {start.ToString("ddd d MMM 'at' h:mm tt", CultureInfo.InvariantCulture)}",
            PayloadJson = JsonSerializer.Serialize(new
            {
                moved,
                firstName,
                company = lead.Company,
                reference = lead.Reference,
                giftType = lead.GiftType is null ? "" : GiftingLeadOptions.Label(GiftingLeadOptions.GiftTypes, lead.GiftType),
                day = when.Day,
                time = when.Time,
                meetingUrl = booking.MeetingUrl,
                rescheduleUrl = $"{CalAppUrl}/reschedule/{Uri.EscapeDataString(booking.Uid)}",
                cancelUrl = $"{CalAppUrl}/booking/{Uri.EscapeDataString(booking.Uid)}?cancel=true",
                quantity = GiftingLeadOptions.Label(GiftingLeadOptions.Quantities, lead.Quantity),
                recipients = Labels(lead.Recipients, GiftingLeadOptions.Recipients),
                requirements = Labels(lead.Requirements, GiftingLeadOptions.Requirements),
                whatsapp,
            }),
            RelatedEntityType = "GiftingLead",
            RelatedEntityId = lead.GiftingLeadId.ToString(CultureInfo.InvariantCulture),
        };
    }

    private static OutboxMessage SalesAlert(
        GiftingBookingLead lead, GiftingBooking booking, MeetingTime when, bool moved, string inbox) => new()
    {
        Channel = "email",
        Recipient = inbox,
        TemplateKey = SalesTemplateKey,
        Subject = Truncate($"{(moved ? "Consultation moved" : "Consultation booked")} · {lead.LeadNumber} · {lead.Company} · {when.Short}", 300),
        PayloadJson = JsonSerializer.Serialize(new
        {
            moved,
            leadNumber = lead.LeadNumber,
            reference = lead.Reference,
            giftType = lead.GiftType is null ? "" : GiftingLeadOptions.Label(GiftingLeadOptions.GiftTypes, lead.GiftType),
            company = lead.Company,
            name = booking.AttendeeName ?? lead.Name,
            city = lead.City,
            phone = lead.Phone,
            email = booking.AttendeeEmail ?? lead.Email,
            day = when.Day,
            time = when.Time,
            meetingUrl = booking.MeetingUrl,
            quantity = GiftingLeadOptions.Label(GiftingLeadOptions.Quantities, lead.Quantity),
            recipients = Labels(lead.Recipients, GiftingLeadOptions.Recipients),
            requirements = Labels(lead.Requirements, GiftingLeadOptions.Requirements),
        }),
        RelatedEntityType = "GiftingLead",
        RelatedEntityId = lead.GiftingLeadId.ToString(CultureInfo.InvariantCulture),
    };

    private static OutboxMessage CancelledAlert(GiftingBookingLead lead, GiftingBooking booking, string inbox) => new()
    {
        Channel = "email",
        Recipient = inbox,
        TemplateKey = CancelledTemplateKey,
        Subject = Truncate($"Consultation cancelled · {lead.LeadNumber} · {lead.Company}", 300),
        PayloadJson = JsonSerializer.Serialize(new
        {
            leadNumber = lead.LeadNumber,
            reference = lead.Reference,
            company = lead.Company,
            name = lead.Name,
            phone = lead.Phone,
            was = lead.MeetingStartsAt is { } s ? Describe(s, null).Short : "",
            reason = booking.CancellationReason,
        }),
        RelatedEntityType = "GiftingLead",
        RelatedEntityId = lead.GiftingLeadId.ToString(CultureInfo.InvariantCulture),
    };

    private static string Truncate(string s, int max) => s.Length <= max ? s : s[..(max - 1)] + "…";
}

/// <summary>
/// Cal.com's webhook, read defensively.
///
/// The payload is Cal.com's, not ours, and has grown fields over the years. Only
/// what a lead needs is read, every field is optional, and a shape this does not
/// recognise yields null rather than an exception — an unreadable event is logged
/// and acknowledged, never retried into a loop.
/// </summary>
public static class CalWebhook
{
    public const string SignatureHeader = "X-Cal-Signature-256";

    /// <summary>
    /// Cal.com signs the raw body with HMAC-SHA256 and the secret set on the webhook,
    /// hex-encoded. Compared in constant time.
    /// </summary>
    public static bool IsSignatureValid(byte[] body, string? signatureHex, string secret)
    {
        if (string.IsNullOrWhiteSpace(signatureHex) || string.IsNullOrEmpty(secret)) return false;

        byte[] supplied;
        try
        {
            supplied = Convert.FromHexString(signatureHex.Trim());
        }
        catch (FormatException)
        {
            return false;
        }

        var expected = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), body);
        return CryptographicOperations.FixedTimeEquals(expected, supplied);
    }

    public static GiftingBooking? Parse(string json)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var root = doc.RootElement;

            var trigger = Str(root, "triggerEvent");
            if (trigger is null || !root.TryGetProperty("payload", out var p) || p.ValueKind != JsonValueKind.Object)
            {
                return null;
            }

            var uid = Str(p, "uid");
            if (uid is null) return null;

            JsonElement attendee = default;
            if (p.TryGetProperty("attendees", out var attendees) && attendees.ValueKind == JsonValueKind.Array)
            {
                attendee = attendees.EnumerateArray().FirstOrDefault();
            }

            p.TryGetProperty("metadata", out var metadata);
            p.TryGetProperty("responses", out var responses);

            var meetingUrl =
                (p.TryGetProperty("videoCallData", out var video) ? Str(video, "url") : null)
                ?? Str(metadata, "videoCallUrl")
                ?? (Str(p, "location") is { } location && location.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ? location : null);

            return new GiftingBooking
            {
                Trigger = trigger,
                Uid = Cap(uid, 120)!,
                PreviousUid = Cap(Str(p, "rescheduleUid") ?? Str(p, "fromReschedule"), 120),
                LeadRef = Guid.TryParse(Str(metadata, "leadRef") ?? Response(responses, "leadRef"), out var leadRef) ? leadRef : null,
                StartsAtUtc = Time(Str(p, "startTime")),
                EndsAtUtc = Time(Str(p, "endTime")),
                MeetingUrl = Cap(meetingUrl, 500),
                AttendeeName = Cap(Str(attendee, "name") ?? Response(responses, "name"), 120),
                AttendeeEmail = ContactNormalizer.NormalizeEmail(Str(attendee, "email") ?? Response(responses, "email")),
                AttendeePhone = Response(responses, "phone") ?? Response(responses, "attendeePhoneNumber"),
                CancellationReason = Cap(Str(p, "cancellationReason"), 1000),
            };
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static string? Str(JsonElement e, string name) =>
        e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String
            ? v.GetString() is { Length: > 0 } s ? s : null
            : null;

    /// <summary>A booking answer is either a bare string or <c>{ "label": …, "value": … }</c>.</summary>
    private static string? Response(JsonElement responses, string name)
    {
        if (responses.ValueKind != JsonValueKind.Object || !responses.TryGetProperty(name, out var v)) return null;
        if (v.ValueKind == JsonValueKind.String) return v.GetString();
        return Str(v, "value");
    }

    private static DateTime? Time(string? iso) =>
        DateTimeOffset.TryParse(iso, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var t)
            ? t.UtcDateTime
            : null;

    private static string? Cap(string? s, int max) => s is null ? null : s.Length <= max ? s : s[..max];
}
