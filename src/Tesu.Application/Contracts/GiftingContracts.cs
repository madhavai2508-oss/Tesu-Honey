namespace Tesu.Application.Contracts;

/// <summary>
/// A corporate gifting requirement as the page sends it. Everything is nullable
/// because nothing from a browser can be trusted to be present;
/// <see cref="Services.GiftingLeadService"/> decides what is actually valid.
/// </summary>
public sealed record GiftingLeadInput
{
    /// <summary>Which gift box: a shop bundle key such as "acacia-tulsi".</summary>
    public string? GiftType { get; init; }

    /* Step 1 */
    public string? Quantity { get; init; }
    public string? Budget { get; init; }
    /// <summary>yyyy-MM-dd, or empty when <see cref="DateUndecided"/>.</summary>
    public string? DeliveryDate { get; init; }
    public bool DateUndecided { get; init; }

    /* Step 2 */
    public List<string>? Recipients { get; init; }
    public List<string>? Requirements { get; init; }
    public string? Note { get; init; }

    /* Step 3 */
    public string? Name { get; init; }
    public string? Company { get; init; }
    public string? Phone { get; init; }
    public string? Email { get; init; }
    public string? City { get; init; }
    public bool Consent { get; init; }

    /* Context */
    public string? Source { get; init; }
    public Dictionary<string, string>? Campaign { get; init; }

    /// <summary>
    /// A field no person can see or fill. Anything in it came from a bot filling
    /// every input it found.
    /// </summary>
    public string? Website { get; init; }
}

/// <summary>A validated lead, ready to store. Built only by the service.</summary>
public sealed record NewGiftingLead
{
    public required string GiftType { get; init; }
    public required string Quantity { get; init; }
    public required string Budget { get; init; }
    public DateOnly? DeliveryDate { get; init; }
    public required IReadOnlyList<string> Recipients { get; init; }
    public required IReadOnlyList<string> Requirements { get; init; }
    public string? Note { get; init; }
    public required string Name { get; init; }
    public required string Company { get; init; }
    public required string Phone { get; init; }
    public string? Email { get; init; }
    public required string City { get; init; }
    public required DateTime ConsentAt { get; init; }
    public required string ConsentSource { get; init; }
    public required string Source { get; init; }
    public string? CampaignJson { get; init; }
    public required string Route { get; init; }
    public required string RouteRuleId { get; init; }
    public required string Tier { get; init; }
    public required string ConsultationStatus { get; init; }
    public required byte[] Fingerprint { get; init; }
}

/// <param name="Duplicate">
/// True when the same answers arrived moments ago: the existing lead is returned
/// and nothing new is stored or emailed.
/// </param>
public sealed record GiftingLeadCreated(
    long GiftingLeadId, Guid PublicId, string Route, string Tier, string ConsultationStatus, bool Duplicate)
{
    public string LeadNumber => GiftingLeadNumbers.Format(GiftingLeadId);

    /// <summary>
    /// False when this number has already been offered the booking for two gift boxes
    /// today: the request is stored, and the team calls instead.
    /// </summary>
    public bool SlotLimitReached => ConsultationStatus == "slot_limit";
}

/// <summary>Another request from the same phone number — the same buyer, another gift box.</summary>
public sealed record GiftingLeadSibling
{
    public long GiftingLeadId { get; init; }
    public string LeadNumber => GiftingLeadNumbers.Format(GiftingLeadId);
    public string? GiftType { get; init; }
    public string Quantity { get; init; } = "";
    public string Status { get; init; } = "";
    public string ConsultationStatus { get; init; } = "";
    public DateTime ReceivedAt { get; init; }
}

public static class GiftingLeadNumbers
{
    /// <summary>
    /// "DG-0042" — something a salesperson can say on the phone. Derived from the
    /// row id rather than a sequence: a gap in lead numbers costs nothing, unlike
    /// a gap in invoice numbers.
    /// </summary>
    public static string Format(long id) => $"DG-{id:0000}";

    /// <summary>
    /// "2921C8B8" — the reference the buyer sees on the thank-you screen and sends
    /// on WhatsApp: the first eight hex digits of the lead's public id. It is not a
    /// secret and not guaranteed unique forever, but eight hex digits will not
    /// collide within a gifting season, and sales can always fall back to DG-0042.
    /// </summary>
    public static string Reference(Guid publicId) => publicId.ToString("N")[..8].ToUpperInvariant();
}

public sealed record GiftingLeadSearchQuery
{
    public string? Status { get; init; }
    public string? Route { get; init; }
    /// <summary>Matches name, company, phone, email, city, a lead number ("DG-0042") or a reference ("2921C8B8").</summary>
    public string? Search { get; init; }
    public DateTime? FromUtc { get; init; }
    public DateTime? ToUtc { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 50;
}

/// <summary>One row of the sales inbox.</summary>
public sealed record GiftingLeadSummary
{
    public long GiftingLeadId { get; init; }
    public string LeadNumber => GiftingLeadNumbers.Format(GiftingLeadId);
    public Guid PublicId { get; init; }
    public string Reference => GiftingLeadNumbers.Reference(PublicId);
    public string? GiftType { get; init; }
    public string Name { get; init; } = "";
    public string Company { get; init; } = "";
    public string City { get; init; } = "";
    public string Phone { get; init; } = "";
    public string Quantity { get; init; } = "";
    public DateOnly? DeliveryDate { get; init; }
    public string Route { get; init; } = "";
    public string Tier { get; init; } = "";
    public string ConsultationStatus { get; init; } = "";
    public string Status { get; init; } = "";
    public string? AssignedTo { get; init; }
    public DateTime ReceivedAt { get; init; }
    public DateTime? MeetingStartsAt { get; init; }
    public DateTime? ErasedAt { get; init; }
}

public sealed record GiftingLeadDetail
{
    public long GiftingLeadId { get; init; }
    public string LeadNumber => GiftingLeadNumbers.Format(GiftingLeadId);
    public Guid PublicId { get; init; }
    public string Reference => GiftingLeadNumbers.Reference(PublicId);
    public string? GiftType { get; init; }
    public string Quantity { get; init; } = "";
    public string Budget { get; init; } = "";
    public DateOnly? DeliveryDate { get; init; }
    public string Recipients { get; init; } = "";
    public string Requirements { get; init; } = "";
    public string? Note { get; init; }
    public string Name { get; init; } = "";
    public string Company { get; init; } = "";
    public string Phone { get; init; } = "";
    public string? Email { get; init; }
    public string City { get; init; } = "";
    public DateTime ConsentAt { get; init; }
    public string ConsentSource { get; init; } = "";
    public string Source { get; init; } = "";
    public string? CampaignJson { get; init; }
    public string Route { get; init; } = "";
    public string RouteRuleId { get; init; } = "";
    public string Tier { get; init; } = "";
    public string ConsultationStatus { get; init; } = "";
    public string Status { get; init; } = "";
    public string? AssignedTo { get; init; }
    public string? InternalNotes { get; init; }
    public DateTime ReceivedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public DateTime? MeetingStartsAt { get; init; }
    public DateTime? MeetingEndsAt { get; init; }
    public string? MeetingUrl { get; init; }
    public string? BookingUid { get; init; }
    public DateTime? ErasedAt { get; init; }
    /// <summary>Every other request from this phone number, newest first.</summary>
    public IReadOnlyList<GiftingLeadSibling> OtherRequests { get; init; } = [];
    public IReadOnlyList<GiftingLeadEvent> Timeline { get; init; } = [];
}

public sealed record GiftingLeadEvent
{
    public string EventType { get; init; } = "";
    public string? FromValue { get; init; }
    public string? ToValue { get; init; }
    public string? Note { get; init; }
    public string ChangedBy { get; init; } = "";
    public DateTime CreatedAt { get; init; }
}

/// <summary>A Cal.com booking, reduced to what a lead needs.</summary>
public sealed record GiftingBooking
{
    /// <summary>BOOKING_CREATED, BOOKING_RESCHEDULED or BOOKING_CANCELLED.</summary>
    public required string Trigger { get; init; }
    public required string Uid { get; init; }
    /// <summary>On a reschedule, the uid of the booking it replaces.</summary>
    public string? PreviousUid { get; init; }
    /// <summary>The lead's public id, passed to Cal.com in the booking link.</summary>
    public Guid? LeadRef { get; init; }
    public DateTime? StartsAtUtc { get; init; }
    public DateTime? EndsAtUtc { get; init; }
    public string? MeetingUrl { get; init; }
    public string? AttendeeName { get; init; }
    public string? AttendeeEmail { get; init; }
    public string? AttendeePhone { get; init; }
    public string? CancellationReason { get; init; }
}

/// <summary>The lead a booking belongs to, with what the emails need.</summary>
public sealed record GiftingBookingLead
{
    public long GiftingLeadId { get; init; }
    public string LeadNumber => GiftingLeadNumbers.Format(GiftingLeadId);
    public Guid PublicId { get; init; }
    public string Reference => GiftingLeadNumbers.Reference(PublicId);
    public string Name { get; init; } = "";
    public string Company { get; init; } = "";
    public string City { get; init; } = "";
    public string Phone { get; init; } = "";
    public string? Email { get; init; }
    public string? GiftType { get; init; }
    public string Quantity { get; init; } = "";
    public string Recipients { get; init; } = "";
    public string Requirements { get; init; } = "";
    public string? BookingUid { get; init; }
    public DateTime? MeetingStartsAt { get; init; }
    public DateTime? ErasedAt { get; init; }
}
