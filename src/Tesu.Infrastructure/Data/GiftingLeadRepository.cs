using System.Data.Common;
using System.Text;
using System.Text.RegularExpressions;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed partial class GiftingLeadRepository(IDbConnectionFactory db) : IGiftingLeadRepository
{
    [GeneratedRegex(@"^DG-?0*(\d{1,12})$", RegexOptions.IgnoreCase)]
    private static partial Regex LeadNumber();

    [GeneratedRegex(@"^[0-9A-Fa-f]{8}$")]
    private static partial Regex ReferenceShape();

    /*
        Every timestamp in these tables is UTC, but DATETIME2 carries no zone, so
        Dapper hands back DateTimeKind.Unspecified — which serialises without a "Z"
        and a browser then reads as local time. Stamping the kind here is what makes
        the admin screen show 11:30 IST instead of 06:00 labelled IST.
    */
    private static DateTime Utc(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);

    private static DateTime? Utc(DateTime? value) => value is { } v ? Utc(v) : null;

    public Task<GiftingLeadCreated?> FindRecentAsync(
        byte[] fingerprint, DateTime sinceUtc, DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        /*
            UPDLOCK + HOLDLOCK turns this read into a range lock on the fingerprint
            index, held to the end of the transaction. The second of two identical
            requests arriving together waits here, then finds the first one's row —
            rather than both reading "nothing yet" and both inserting.
        */
        const string sql = """
            SELECT TOP 1 GiftingLeadId, PublicId, Route, Tier, ConsultationStatus, CAST(1 AS BIT) AS Duplicate
            FROM   dbo.GiftingLeads WITH (UPDLOCK, HOLDLOCK)
            WHERE  Fingerprint = @fingerprint AND ReceivedAt >= @sinceUtc
            ORDER  BY GiftingLeadId DESC;
            """;

        return conn.QuerySingleOrDefaultAsync<GiftingLeadCreated?>(new CommandDefinition(
            sql, new { fingerprint, sinceUtc }, transaction: tx, cancellationToken: ct));
    }

    public async Task<GiftingLeadCreated> InsertAsync(
        NewGiftingLead lead, DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        const string insert = """
            INSERT INTO dbo.GiftingLeads
                (GiftType, Quantity, Budget, DeliveryDate, Recipients, Requirements, Note,
                 Name, Company, Phone, Email, City, ConsentAt, ConsentSource,
                 Source, CampaignJson, Route, RouteRuleId, Tier, ConsultationStatus, Fingerprint)
            OUTPUT inserted.GiftingLeadId, inserted.PublicId, inserted.Route, inserted.Tier, inserted.ConsultationStatus, CAST(0 AS BIT) AS Duplicate
            VALUES
                (@GiftType, @Quantity, @Budget, @DeliveryDate, @Recipients, @Requirements, @Note,
                 @Name, @Company, @Phone, @Email, @City, @ConsentAt, @ConsentSource,
                 @Source, @CampaignJson, @Route, @RouteRuleId, @Tier, @ConsultationStatus, @Fingerprint);
            """;

        var created = await conn.QuerySingleAsync<GiftingLeadCreated>(new CommandDefinition(insert, new
        {
            lead.GiftType,
            lead.Quantity,
            lead.Budget,
            // Dapper has no DateOnly mapping on every provider version; a date-only
            // DateTime lands in a DATE column the same way.
            DeliveryDate = lead.DeliveryDate?.ToDateTime(TimeOnly.MinValue),
            Recipients = string.Join(',', lead.Recipients),
            Requirements = string.Join(',', lead.Requirements),
            lead.Note,
            lead.Name,
            lead.Company,
            lead.Phone,
            lead.Email,
            lead.City,
            lead.ConsentAt,
            lead.ConsentSource,
            lead.Source,
            lead.CampaignJson,
            lead.Route,
            lead.RouteRuleId,
            lead.Tier,
            lead.ConsultationStatus,
            lead.Fingerprint,
        }, transaction: tx, cancellationToken: ct));

        await AddEventAsync(conn, tx, created.GiftingLeadId, "created", null,
            $"Route {lead.Route}", $"rule: {lead.RouteRuleId}", "visitor", ct);

        return created;
    }

    public async Task<bool> RecordNextStepAsync(
        Guid publicId, string consultationStatus, string action, CancellationToken ct = default)
    {
        /*
            A booked consultation is the furthest a visitor can get; a later tap on
            "request a callback" from a stale tab must not knock it back.
            The OUTPUT row is what tells found-and-unchanged apart from not found.
        */
        const string update = """
            SET XACT_ABORT ON;
            BEGIN TRANSACTION;

            DECLARE @changed TABLE (GiftingLeadId BIGINT, FromValue VARCHAR(20), ToValue VARCHAR(20));

            UPDATE dbo.GiftingLeads
               SET ConsultationStatus = CASE WHEN ConsultationStatus = 'booked' THEN ConsultationStatus ELSE @consultationStatus END,
                   UpdatedAt = SYSUTCDATETIME()
            OUTPUT inserted.GiftingLeadId, deleted.ConsultationStatus, inserted.ConsultationStatus INTO @changed
             WHERE PublicId = @publicId;

            INSERT INTO dbo.GiftingLeadEvents (GiftingLeadId, EventType, FromValue, ToValue, Note, ChangedBy)
            SELECT GiftingLeadId, 'next_step', FromValue, ToValue, @action, 'visitor'
            FROM   @changed;

            COMMIT;

            SELECT COUNT(*) FROM @changed;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            update, new { publicId, consultationStatus, action }, cancellationToken: ct));

        return rows > 0;
    }

    public async Task<PagedResult<GiftingLeadSummary>> SearchAsync(
        GiftingLeadSearchQuery query, CancellationToken ct = default)
    {
        var page = Math.Max(query.Page, 1);
        var pageSize = Math.Clamp(query.PageSize, 1, 200);

        // Fixed strings only; every value stays a parameter.
        var where = new StringBuilder("WHERE 1 = 1");
        if (query.Status is not null) where.Append(" AND Status = @status");
        if (query.Route is not null) where.Append(" AND Route = @route");
        if (query.FromUtc is not null) where.Append(" AND ReceivedAt >= @fromUtc");
        if (query.ToUtc is not null) where.Append(" AND ReceivedAt < @toUtc");
        var term = query.Search?.Trim() ?? "";
        long? leadId = null;
        string? reference = null;
        if (term.Length > 0)
        {
            // "DG-0042" or "dg42" is a lead number; eight hex digits are the reference
            // the buyer was shown. Either is matched exactly, alongside the text search.
            var number = LeadNumber().Match(term);
            if (number.Success && long.TryParse(number.Groups[1].Value, out var id)) leadId = id;
            if (ReferenceShape().IsMatch(term)) reference = term.ToUpperInvariant();

            where.Append("""
                 AND (Name LIKE @search OR Company LIKE @search OR Phone LIKE @search
                      OR Email LIKE @search OR City LIKE @search
                      OR GiftingLeadId = @leadId
                      OR LEFT(CONVERT(CHAR(36), PublicId), 8) = @reference)
                """);
        }

        var sql = $"""
            SELECT  GiftingLeadId, PublicId, GiftType, Name, Company, City, Phone, Quantity, DeliveryDate,
                    Route, Tier, ConsultationStatus, Status, AssignedTo, ReceivedAt,
                    MeetingStartsAt, ErasedAt
            FROM    dbo.GiftingLeads
            {where}
            ORDER BY ReceivedAt DESC, GiftingLeadId DESC
            OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;

            SELECT COUNT(*) FROM dbo.GiftingLeads {where};
            """;

        await using var conn = await db.OpenAsync(ct);
        using var grid = await conn.QueryMultipleAsync(new CommandDefinition(sql, new
        {
            status = query.Status,
            route = query.Route,
            fromUtc = query.FromUtc,
            toUtc = query.ToUtc,
            search = $"%{EscapeLike(term)}%",
            leadId,
            reference,
            offset = (page - 1) * pageSize,
            pageSize,
        }, cancellationToken: ct));

        var rows = (await grid.ReadAsync<SummaryRow>()).Select(r => r.ToSummary()).ToList();
        var total = await grid.ReadSingleAsync<int>();

        return new PagedResult<GiftingLeadSummary> { Items = rows, Page = page, PageSize = pageSize, TotalCount = total };
    }

    public async Task<GiftingLeadDetail?> GetAsync(long giftingLeadId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT  GiftingLeadId, PublicId, GiftType, Quantity, Budget, DeliveryDate, Recipients, Requirements, Note,
                    Name, Company, Phone, Email, City, ConsentAt, ConsentSource, Source, CampaignJson,
                    Route, RouteRuleId, Tier, ConsultationStatus, Status, AssignedTo, InternalNotes,
                    ReceivedAt, UpdatedAt, MeetingStartsAt, MeetingEndsAt, MeetingUrl, BookingUid, ErasedAt
            FROM    dbo.GiftingLeads
            WHERE   GiftingLeadId = @giftingLeadId;

            SELECT  EventType, FromValue, ToValue, Note, ChangedBy, CreatedAt
            FROM    dbo.GiftingLeadEvents
            WHERE   GiftingLeadId = @giftingLeadId
            ORDER BY CreatedAt, GiftingLeadEventId;
            """;

        await using var conn = await db.OpenAsync(ct);
        using var grid = await conn.QueryMultipleAsync(new CommandDefinition(sql, new { giftingLeadId }, cancellationToken: ct));

        var row = await grid.ReadSingleOrDefaultAsync<DetailRow>();
        if (row is null) return null;

        var timeline = (await grid.ReadAsync<GiftingLeadEvent>())
            .Select(e => e with { CreatedAt = Utc(e.CreatedAt) })
            .ToList();

        var siblings = row.ErasedAt is null && row.Phone.Length > 0
            ? await GetSiblingsAsync(row.Phone, row.GiftingLeadId, conn, null, ct)
            : [];

        return row.ToDetail(timeline) with { OtherRequests = siblings };
    }

    public Task<bool> SetStatusAsync(
        long giftingLeadId, string status, string? note, string changedBy, CancellationToken ct = default) =>
        ChangeAsync(giftingLeadId, "Status", "status", status, note, changedBy, ct);

    public Task<bool> AssignAsync(
        long giftingLeadId, string? assignedTo, string changedBy, CancellationToken ct = default) =>
        ChangeAsync(giftingLeadId, "AssignedTo", "assigned", assignedTo, null, changedBy, ct);

    public Task<bool> SetNotesAsync(
        long giftingLeadId, string? notes, string changedBy, CancellationToken ct = default) =>
        // The timeline records that the notes changed, not the notes: they can run
        // to two thousand characters and the column beside them already holds them.
        ChangeAsync(giftingLeadId, "InternalNotes", "notes", notes, null, changedBy, ct, recordValues: false);

    /// <summary>
    /// One column change plus its timeline entry, in one batch.
    ///
    /// <paramref name="column"/> is only ever one of three literals passed from the
    /// methods above, never caller input, so interpolating it is safe.
    /// </summary>
    private async Task<bool> ChangeAsync(
        long giftingLeadId, string column, string eventType, string? value, string? note, string changedBy,
        CancellationToken ct, bool recordValues = true)
    {
        var sql = $"""
            SET XACT_ABORT ON;
            BEGIN TRANSACTION;

            DECLARE @changed TABLE (FromValue NVARCHAR(2000));

            UPDATE dbo.GiftingLeads
               SET {column} = @value, UpdatedAt = SYSUTCDATETIME()
            OUTPUT deleted.{column} INTO @changed
             WHERE GiftingLeadId = @giftingLeadId;

            INSERT INTO dbo.GiftingLeadEvents (GiftingLeadId, EventType, FromValue, ToValue, Note, ChangedBy)
            SELECT @giftingLeadId, @eventType,
                   CASE WHEN @recordValues = 1 THEN LEFT(FromValue, 120) END,
                   CASE WHEN @recordValues = 1 THEN LEFT(@value, 120) END,
                   @note, @changedBy
            FROM   @changed;

            COMMIT;

            SELECT COUNT(*) FROM @changed;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            giftingLeadId,
            value,
            eventType,
            note,
            changedBy,
            recordValues,
        }, cancellationToken: ct));

        return rows > 0;
    }

    private static async Task AddEventAsync(
        DbConnection conn, DbTransaction tx, long giftingLeadId, string eventType,
        string? fromValue, string? toValue, string? note, string changedBy, CancellationToken ct)
    {
        const string sql = """
            INSERT INTO dbo.GiftingLeadEvents (GiftingLeadId, EventType, FromValue, ToValue, Note, ChangedBy)
            VALUES (@giftingLeadId, @eventType, @fromValue, @toValue, @note, @changedBy);
            """;

        await conn.ExecuteAsync(new CommandDefinition(sql,
            new { giftingLeadId, eventType, fromValue, toValue, note, changedBy },
            transaction: tx, cancellationToken: ct));
    }

    public Task<int> CountSlotOffersSinceAsync(
        string phone, DateTime sinceUtc, DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        // Offered means Route A with the booking shown: offered, booked or turned into
        // a callback. A request already over the limit does not count against it again.
        const string sql = """
            SELECT COUNT(*)
            FROM   dbo.GiftingLeads WITH (UPDLOCK, HOLDLOCK)
            WHERE  Phone = @phone
              AND  ReceivedAt >= @sinceUtc
              AND  Route = 'A'
              AND  ConsultationStatus <> 'slot_limit'
              AND  ErasedAt IS NULL;
            """;

        return conn.ExecuteScalarAsync<int>(new CommandDefinition(
            sql, new { phone, sinceUtc }, transaction: tx, cancellationToken: ct));
    }

    public async Task<IReadOnlyList<GiftingLeadSibling>> GetSiblingsAsync(
        string phone, long? exceptLeadId, DbConnection conn, DbTransaction? tx, CancellationToken ct = default)
    {
        const string sql = """
            SELECT TOP 20 GiftingLeadId, GiftType, Quantity, Status, ConsultationStatus, ReceivedAt
            FROM   dbo.GiftingLeads
            WHERE  Phone = @phone
              AND  (@exceptLeadId IS NULL OR GiftingLeadId <> @exceptLeadId)
              AND  ErasedAt IS NULL
            ORDER BY ReceivedAt DESC, GiftingLeadId DESC;
            """;

        var rows = await conn.QueryAsync<GiftingLeadSibling>(new CommandDefinition(
            sql, new { phone, exceptLeadId }, transaction: tx, cancellationToken: ct));

        return rows.Select(r => r with { ReceivedAt = Utc(r.ReceivedAt) }).ToList();
    }

    public async Task<GiftingBookingLead?> FindForBookingAsync(
        GiftingBooking booking, string? attendeePhone10, DateTime sinceUtc,
        DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        /*
            Best evidence first. The reference in the booking link names the lead
            outright; the booking uid ties a reschedule or cancellation to the booking
            it changes; an email or phone match is a fallback for someone who reached
            the calendar without going through the form's link.
        */
        const string sql = """
            SELECT TOP 1
                   GiftingLeadId, PublicId, Name, Company, City, Phone, Email, GiftType, Quantity,
                   Recipients, Requirements, BookingUid, MeetingStartsAt, ErasedAt
            FROM   dbo.GiftingLeads WITH (UPDLOCK, ROWLOCK)
            WHERE  ErasedAt IS NULL
              AND (    PublicId = @leadRef
                    OR BookingUid = @uid
                    OR BookingUid = @previousUid
                    OR (ReceivedAt >= @sinceUtc AND (Email = @email OR Phone = @phone)))
            ORDER BY CASE WHEN PublicId = @leadRef THEN 0
                          WHEN BookingUid = @uid OR BookingUid = @previousUid THEN 1
                          ELSE 2 END,
                     GiftingLeadId DESC;
            """;

        var lead = await conn.QuerySingleOrDefaultAsync<GiftingBookingLead?>(new CommandDefinition(sql, new
        {
            leadRef = booking.LeadRef,
            uid = booking.Uid,
            previousUid = booking.PreviousUid,
            sinceUtc,
            email = booking.AttendeeEmail,
            phone = attendeePhone10,
        }, transaction: tx, cancellationToken: ct));

        return lead is null ? null : lead with { MeetingStartsAt = Utc(lead.MeetingStartsAt) };
    }

    public async Task RecordBookingAsync(
        long giftingLeadId, GiftingBooking booking, string timelineText,
        DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.GiftingLeads
               SET ConsultationStatus = 'booked',
                   MeetingStartsAt = @startsAt,
                   MeetingEndsAt = @endsAt,
                   MeetingUrl = @meetingUrl,
                   BookingUid = @uid,
                   -- The form's email is optional; the calendar's is not.
                   Email = COALESCE(Email, @email),
                   UpdatedAt = SYSUTCDATETIME()
             WHERE GiftingLeadId = @giftingLeadId;

            INSERT INTO dbo.GiftingLeadEvents (GiftingLeadId, EventType, ToValue, Note, ChangedBy)
            VALUES (@giftingLeadId, 'booking', @timelineText, @trigger, 'cal.com');
            """;

        await conn.ExecuteAsync(new CommandDefinition(sql, new
        {
            giftingLeadId,
            startsAt = booking.StartsAtUtc,
            endsAt = booking.EndsAtUtc,
            meetingUrl = booking.MeetingUrl,
            uid = booking.Uid,
            email = booking.AttendeeEmail,
            timelineText,
            trigger = booking.Trigger,
        }, transaction: tx, cancellationToken: ct));
    }

    public async Task<bool> RecordCancellationAsync(
        long giftingLeadId, GiftingBooking booking, DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        const string sql = """
            DECLARE @changed TABLE (GiftingLeadId BIGINT);

            UPDATE dbo.GiftingLeads
               SET ConsultationStatus = 'offered',
                   MeetingStartsAt = NULL,
                   MeetingEndsAt = NULL,
                   MeetingUrl = NULL,
                   BookingUid = NULL,
                   UpdatedAt = SYSUTCDATETIME()
            OUTPUT inserted.GiftingLeadId INTO @changed
             WHERE GiftingLeadId = @giftingLeadId AND BookingUid = @uid;

            INSERT INTO dbo.GiftingLeadEvents (GiftingLeadId, EventType, FromValue, ToValue, Note, ChangedBy)
            SELECT GiftingLeadId, 'booking_cancelled', 'booked', 'offered', @reason, 'cal.com'
            FROM   @changed;

            SELECT COUNT(*) FROM @changed;
            """;

        var rows = await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            giftingLeadId,
            uid = booking.Uid,
            reason = booking.CancellationReason is { Length: > 1000 } r ? r[..1000] : booking.CancellationReason,
        }, transaction: tx, cancellationToken: ct));

        return rows > 0;
    }

    public async Task<bool> EraseAsync(long giftingLeadId, string changedBy, CancellationToken ct = default) =>
        await EraseWhereAsync("GiftingLeadId = @giftingLeadId", new { giftingLeadId, changedBy }, ct) > 0;

    public Task<int> EraseReceivedBeforeAsync(DateTime cutoffUtc, string changedBy, CancellationToken ct = default) =>
        EraseWhereAsync("ReceivedAt < @cutoffUtc", new { cutoffUtc, changedBy }, ct);

    /// <summary>
    /// The erasure itself, for one lead or many.
    ///
    /// <paramref name="where"/> is one of the two literals above, never caller input.
    ///
    /// What stays: the answers that say nothing about a person — quantity, budget,
    /// recipient groups, requirements, dates, route, status, who handled it — so a
    /// season can still be counted. What goes: name, company, phone, email, city,
    /// the free-text note, campaign tags, internal notes, the meeting link, every
    /// free-text timeline note, and the personal fields inside emails already sent.
    /// Emails not yet sent are deleted, not scrubbed: nothing about an erased lead
    /// should leave the building afterwards. The fingerprint is zeroed so a new
    /// enquiry with the same answers is never mistaken for this one.
    /// </summary>
    private async Task<int> EraseWhereAsync(string where, object args, CancellationToken ct)
    {
        // $$: the SQL writes an empty JSON object, '{}', so holes take double braces.
        var sql = $$"""
            SET XACT_ABORT ON;
            BEGIN TRANSACTION;

            DECLARE @erased TABLE (GiftingLeadId BIGINT PRIMARY KEY);

            UPDATE dbo.GiftingLeads
               SET Name = N'[erased]',
                   Company = N'[erased]',
                   Phone = '',
                   Email = NULL,
                   City = N'[erased]',
                   Note = NULL,
                   CampaignJson = NULL,
                   InternalNotes = NULL,
                   MeetingUrl = NULL,
                   Fingerprint = CAST(0x00 AS BINARY(32)),
                   ErasedAt = SYSUTCDATETIME(),
                   ErasedBy = @changedBy,
                   UpdatedAt = SYSUTCDATETIME()
            OUTPUT inserted.GiftingLeadId INTO @erased
             WHERE {{where}} AND ErasedAt IS NULL;

            UPDATE e
               SET Note = NULL,
                   FromValue = CASE WHEN e.EventType IN ('assigned', 'booking') THEN NULL ELSE e.FromValue END,
                   ToValue = CASE WHEN e.EventType IN ('assigned', 'booking') THEN NULL ELSE e.ToValue END
              FROM dbo.GiftingLeadEvents e
              JOIN @erased x ON x.GiftingLeadId = e.GiftingLeadId;

            INSERT INTO dbo.GiftingLeadEvents (GiftingLeadId, EventType, ChangedBy)
            SELECT GiftingLeadId, 'erased', @changedBy FROM @erased;

            DELETE o
              FROM dbo.OutboxMessages o
              JOIN @erased x ON o.RelatedEntityType = 'GiftingLead'
                            AND o.RelatedEntityId = CAST(x.GiftingLeadId AS VARCHAR(20))
             WHERE o.Status = 'Pending';

            -- The sales inbox address is not the buyer's; a buyer's own address is.
            UPDATE o
               SET PayloadJson = N'{}',
                   Subject = N'[erased]',
                   Recipient = CASE WHEN o.TemplateKey = 'gifting.booking.confirmed' THEN N'[erased]' ELSE o.Recipient END,
                   LastError = NULL
              FROM dbo.OutboxMessages o
              JOIN @erased x ON o.RelatedEntityType = 'GiftingLead'
                            AND o.RelatedEntityId = CAST(x.GiftingLeadId AS VARCHAR(20));

            COMMIT;

            SELECT COUNT(*) FROM @erased;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, args, cancellationToken: ct));
    }

    /// <summary>A search for "50%" means the characters, not "50 then anything".</summary>
    private static string EscapeLike(string s) =>
        s.Replace("[", "[[]").Replace("%", "[%]").Replace("_", "[_]");

    /*
        DATE comes back from SQL Server as DateTime. These rows take it that way and
        hand DateOnly to the contract, instead of registering a global Dapper type
        handler that would change how every other repository reads dates.
    */

    private sealed record SummaryRow
    {
        public long GiftingLeadId { get; init; }
        public Guid PublicId { get; init; }
        public string? GiftType { get; init; }
        public string Name { get; init; } = "";
        public string Company { get; init; } = "";
        public string City { get; init; } = "";
        public string Phone { get; init; } = "";
        public string Quantity { get; init; } = "";
        public DateTime? DeliveryDate { get; init; }
        public string Route { get; init; } = "";
        public string Tier { get; init; } = "";
        public string ConsultationStatus { get; init; } = "";
        public string Status { get; init; } = "";
        public string? AssignedTo { get; init; }
        public DateTime ReceivedAt { get; init; }
        public DateTime? MeetingStartsAt { get; init; }
        public DateTime? ErasedAt { get; init; }

        public GiftingLeadSummary ToSummary() => new()
        {
            GiftingLeadId = GiftingLeadId,
            PublicId = PublicId,
            GiftType = GiftType,
            Name = Name,
            Company = Company,
            City = City,
            Phone = Phone,
            Quantity = Quantity,
            DeliveryDate = DeliveryDate is { } d ? DateOnly.FromDateTime(d) : null,
            Route = Route,
            Tier = Tier,
            ConsultationStatus = ConsultationStatus,
            Status = Status,
            AssignedTo = AssignedTo,
            ReceivedAt = Utc(ReceivedAt),
            MeetingStartsAt = Utc(MeetingStartsAt),
            ErasedAt = Utc(ErasedAt),
        };
    }

    private sealed record DetailRow
    {
        public long GiftingLeadId { get; init; }
        public Guid PublicId { get; init; }
        public string? GiftType { get; init; }
        public string Quantity { get; init; } = "";
        public string Budget { get; init; } = "";
        public DateTime? DeliveryDate { get; init; }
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

        public GiftingLeadDetail ToDetail(IReadOnlyList<GiftingLeadEvent> timeline) => new()
        {
            GiftingLeadId = GiftingLeadId,
            PublicId = PublicId,
            GiftType = GiftType,
            Quantity = Quantity,
            Budget = Budget,
            DeliveryDate = DeliveryDate is { } d ? DateOnly.FromDateTime(d) : null,
            Recipients = Recipients,
            Requirements = Requirements,
            Note = Note,
            Name = Name,
            Company = Company,
            Phone = Phone,
            Email = Email,
            City = City,
            ConsentAt = Utc(ConsentAt),
            ConsentSource = ConsentSource,
            Source = Source,
            CampaignJson = CampaignJson,
            Route = Route,
            RouteRuleId = RouteRuleId,
            Tier = Tier,
            ConsultationStatus = ConsultationStatus,
            Status = Status,
            AssignedTo = AssignedTo,
            InternalNotes = InternalNotes,
            ReceivedAt = Utc(ReceivedAt),
            UpdatedAt = Utc(UpdatedAt),
            MeetingStartsAt = Utc(MeetingStartsAt),
            MeetingEndsAt = Utc(MeetingEndsAt),
            MeetingUrl = MeetingUrl,
            BookingUid = BookingUid,
            ErasedAt = Utc(ErasedAt),
            Timeline = timeline,
        };
    }
}
