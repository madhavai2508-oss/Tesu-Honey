using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Dapper;
using Microsoft.Data.SqlClient;
using Tesu.Infrastructure.Data;
using Tesu.Infrastructure.Security;

namespace Tesu.Tests.Integration;

/// <summary>
/// The gifting endpoints over real HTTP: the intake key, the honeypot, validation,
/// rate limiting, the Cal.com webhook and the admin screen's API — the parts that
/// only exist once requests go through the middleware, not just the services.
/// </summary>
[Collection("Database")]
public sealed class GiftingHttpTests(DatabaseFixture fixture) : IDisposable
{
    private readonly GiftingApiFactory _api = new(fixture.ConnectionString);

    public void Dispose() => _api.Dispose();

    private static object Lead(string company, string quantity = "251-500") => new
    {
        giftType = "acacia-tulsi",
        quantity,
        budget = "guidance",
        dateUndecided = true,
        recipients = new[] { "key-clients" },
        requirements = new[] { "branding" },
        name = "Asha Verma",
        company,
        phone = "9876543210",
        email = "asha@example.in",
        city = "Indore",
        consent = true,
        source = "hero",
    };

    private HttpClient Client(string? clientIp = null, bool withKey = true)
    {
        var client = _api.CreateClient();
        if (withKey) client.DefaultRequestHeaders.Add("X-Gifting-Intake-Key", GiftingApiFactory.IntakeKey);
        // A distinct visitor per test, so one test's requests never spend another's rate limit.
        client.DefaultRequestHeaders.Add("X-Gifting-Client-Ip", clientIp ?? $"203.0.113.{Random.Shared.Next(1, 250)}-{Guid.NewGuid():N}"[..40]);
        return client;
    }

    private async Task PrepareAsync()
    {
        await fixture.ResetTransactionalDataAsync();
        await using var conn = new SqlConnection(fixture.ConnectionString);
        await conn.ExecuteAsync("UPDATE dbo.Settings SET [Value] = 'sales@dihat.in' WHERE [Key] = 'gifting.alert_email';");
    }

    private async Task<(Guid Id, string Route)> SubmitAsync(HttpClient client, string company)
    {
        var response = await client.PostAsJsonAsync("/api/gifting-leads", Lead(company));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (body.GetProperty("id").GetGuid(), body.GetProperty("route").GetString()!);
    }

    [SkippableFact]
    public async Task Without_the_intake_key_nothing_is_accepted()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var response = await Client(withKey: false).PostAsJsonAsync("/api/gifting-leads", Lead("No Key Ltd"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal(0, await fixture.QuerySingleAsync<int>("SELECT COUNT(*) FROM dbo.GiftingLeads;"));
    }

    [SkippableFact]
    public async Task A_valid_submission_is_stored_routed_and_alerted_with_the_buyers_reference()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var (id, route) = await SubmitAsync(Client(), "Http Textiles");

        Assert.Equal("A", route);
        var payload = await fixture.QuerySingleAsync<string>("""
            SELECT o.PayloadJson FROM dbo.OutboxMessages o
            JOIN dbo.GiftingLeads l ON o.RelatedEntityId = CAST(l.GiftingLeadId AS VARCHAR(20))
            WHERE l.PublicId = @id AND o.TemplateKey = 'gifting.lead';
            """, new { id });
        Assert.Equal(id.ToString("N")[..8].ToUpperInvariant(), JsonDocument.Parse(payload).RootElement.GetProperty("reference").GetString());
    }

    [SkippableFact]
    public async Task The_honeypot_looks_like_success_and_keeps_nothing()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var bot = new Dictionary<string, object?>(JsonSerializer.Deserialize<Dictionary<string, object?>>(JsonSerializer.Serialize(Lead("Bot Co")))!)
        {
            ["website"] = "http://spam.example",
        };
        var response = await Client().PostAsJsonAsync("/api/gifting-leads", bot);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.Equal(0, await fixture.QuerySingleAsync<int>("SELECT COUNT(*) FROM dbo.GiftingLeads;"));
        Assert.Equal(0, await fixture.QuerySingleAsync<int>("SELECT COUNT(*) FROM dbo.OutboxMessages;"));
    }

    [SkippableFact]
    public async Task An_invalid_answer_is_named_in_the_problem()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var response = await Client().PostAsJsonAsync("/api/gifting-leads", new { giftType = "acacia-tulsi", quantity = "a million", consent = true });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(problem.GetProperty("errors").TryGetProperty("quantity", out _));
    }

    [SkippableFact]
    public async Task The_next_step_checks_the_action_and_the_lead()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var client = Client();
        var (id, _) = await SubmitAsync(client, "Next Step Co");

        Assert.Equal(HttpStatusCode.BadRequest,
            (await client.PatchAsJsonAsync($"/api/gifting-leads/{id}/next-step", new { action = "teleport" })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await client.PatchAsJsonAsync($"/api/gifting-leads/{Guid.NewGuid()}/next-step", new { action = "callback" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK,
            (await client.PatchAsJsonAsync($"/api/gifting-leads/{id}/next-step", new { action = "callback" })).StatusCode);
    }

    [SkippableFact]
    public async Task Each_visitor_has_their_own_rate_limit()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        // Empty bodies: rejected by validation, so nothing is stored and no email is
        // queued, but every one still counts against the limit.
        var busy = Client(clientIp: "198.51.100.7");
        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 13; i++)
        {
            statuses.Add((await busy.PostAsJsonAsync("/api/gifting-leads", new { })).StatusCode);
        }

        Assert.All(statuses.Take(12), s => Assert.Equal(HttpStatusCode.BadRequest, s));
        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[12]);

        // Someone else at the same event is not caught by the first visitor's limit.
        var neighbour = Client(clientIp: "198.51.100.8");
        Assert.Equal(HttpStatusCode.BadRequest, (await neighbour.PostAsJsonAsync("/api/gifting-leads", new { })).StatusCode);
    }

    private static string Booking(string trigger, string uid, Guid? leadRef, DateTime startsUtc, string attendeeEmail = "asha.booked@example.in", string? rescheduleUid = null, string attendeePhone = "+919876543210") =>
        JsonSerializer.Serialize(new
        {
            triggerEvent = trigger,
            createdAt = DateTime.UtcNow,
            payload = new
            {
                uid,
                rescheduleUid,
                title = "Gifting Planning Consultation",
                startTime = startsUtc.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                endTime = startsUtc.AddMinutes(20).ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                attendees = new[] { new { name = "Asha Verma", email = attendeeEmail, timeZone = "Asia/Kolkata" } },
                responses = new { phone = new { label = "Phone", value = attendeePhone }, company = new { value = "Http Textiles" } },
                location = "integrations:google:meet",
                videoCallData = new { type = "google_video", url = "https://meet.google.com/abc-defg-hij" },
                metadata = leadRef is null ? (object)new { } : new { leadRef = leadRef.Value.ToString() },
                cancellationReason = trigger == "BOOKING_CANCELLED" ? "Travelling that week" : null,
            },
        });

    private static StringContent Signed(string json, string secret = GiftingApiFactory.CalSecret)
    {
        var content = new StringContent(json, Encoding.UTF8, "application/json");
        var signature = Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(json))).ToLowerInvariant();
        content.Headers.Add("X-Cal-Signature-256", signature);
        return content;
    }

    private async Task<string> CalAsync(HttpClient client, string json)
    {
        var response = await client.PostAsync("/api/gifting-leads/cal-webhook", Signed(json));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("outcome").GetString()!;
    }

    [SkippableFact]
    public async Task A_webhook_with_a_wrong_signature_changes_nothing()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var client = Client();
        var (id, _) = await SubmitAsync(client, "Forged Booking Co");
        var json = Booking("BOOKING_CREATED", "uid-forged", id, DateTime.UtcNow.AddDays(2));

        var response = await _api.CreateClient().PostAsync("/api/gifting-leads/cal-webhook", Signed(json, "not-the-secret"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Equal("offered", await fixture.QuerySingleAsync<string>(
            "SELECT ConsultationStatus FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id }));
    }

    [SkippableFact]
    public async Task A_booking_is_recorded_once_confirmed_to_the_buyer_and_can_be_moved_and_cancelled()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var (id, _) = await SubmitAsync(Client(), "Booking Textiles");
        var cal = _api.CreateClient();
        var starts = DateTime.UtcNow.Date.AddDays(3).AddHours(6); // 11:30 IST

        Assert.Equal("recorded", await CalAsync(cal, Booking("BOOKING_CREATED", "uid-1", id, starts)));

        var lead = await fixture.QuerySingleAsync<(string Status, DateTime Starts, string Url, string Uid, long LeadId)>(
            "SELECT ConsultationStatus, MeetingStartsAt, MeetingUrl, BookingUid, GiftingLeadId FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id });
        Assert.Equal(("booked", starts, "https://meet.google.com/abc-defg-hij", "uid-1"), (lead.Status, lead.Starts, lead.Url, lead.Uid));

        async Task<int> Emails(string template) => await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE RelatedEntityId = @leadId AND TemplateKey = @template;",
            new { leadId = lead.LeadId.ToString(), template });

        Assert.Equal(1, await Emails("gifting.booking.confirmed"));
        Assert.Equal(1, await Emails("gifting.booking.sales"));
        Assert.Equal("asha.booked@example.in", await fixture.QuerySingleAsync<string>(
            "SELECT Recipient FROM dbo.OutboxMessages WHERE RelatedEntityId = @leadId AND TemplateKey = 'gifting.booking.confirmed';",
            new { leadId = lead.LeadId.ToString() }));

        // Cal.com retries: the same delivery again is a no-op.
        Assert.Equal("duplicate", await CalAsync(cal, Booking("BOOKING_CREATED", "uid-1", id, starts)));
        Assert.Equal(1, await Emails("gifting.booking.confirmed"));

        // Moved to the next day under a new uid: new time, a second confirmation.
        Assert.Equal("recorded", await CalAsync(cal, Booking("BOOKING_RESCHEDULED", "uid-2", null, starts.AddDays(1), rescheduleUid: "uid-1")));
        Assert.Equal(starts.AddDays(1), await fixture.QuerySingleAsync<DateTime>(
            "SELECT MeetingStartsAt FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id }));
        Assert.Equal(2, await Emails("gifting.booking.confirmed"));

        // A late cancellation of the replaced booking is stale and ignored…
        Assert.Equal("ignored", await CalAsync(cal, Booking("BOOKING_CANCELLED", "uid-1", null, starts)));
        Assert.Equal("booked", await fixture.QuerySingleAsync<string>(
            "SELECT ConsultationStatus FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id }));

        // …while cancelling the current one frees the lead and tells sales.
        Assert.Equal("cancelled", await CalAsync(cal, Booking("BOOKING_CANCELLED", "uid-2", null, starts.AddDays(1))));
        Assert.Equal("offered", await fixture.QuerySingleAsync<string>(
            "SELECT ConsultationStatus FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id }));
        Assert.Equal(1, await Emails("gifting.booking.cancelled"));
    }

    [SkippableFact]
    public async Task A_booking_without_the_reference_is_matched_by_email_and_a_stranger_is_not()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var (id, _) = await SubmitAsync(Client(), "Email Match Co");
        var cal = _api.CreateClient();

        Assert.Equal("recorded", await CalAsync(cal, Booking("BOOKING_CREATED", "uid-email", null, DateTime.UtcNow.AddDays(2), attendeeEmail: "asha@example.in")));
        Assert.Equal("booked", await fixture.QuerySingleAsync<string>(
            "SELECT ConsultationStatus FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id }));

        Assert.Equal("unmatched", await CalAsync(cal, Booking("BOOKING_CREATED", "uid-stranger", null, DateTime.UtcNow.AddDays(2), attendeeEmail: "someone.else@example.com", attendeePhone: "+919000000001")));
    }

    [SkippableFact]
    public async Task A_ping_from_cal_com_is_acknowledged()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var json = """{"triggerEvent":"PING","createdAt":"2026-09-15T10:00:00Z","payload":{"type":"Test"}}""";
        Assert.Equal("ignored", await CalAsync(_api.CreateClient(), json));
    }

    private async Task<int> CreateAdminAsync(string role) =>
        await new AdminAuthRepository(fixture.Db).CreateAsync(
            email: $"{role.ToLowerInvariant()}-{Guid.NewGuid():N}@dihat.test",
            name: $"Test {role}",
            passwordHash: new AdminPasswordHasher().Hash("a-long-enough-password"),
            role: role,
            mustChangePassword: false);

    private HttpClient Admin(int adminId, string role)
    {
        var client = _api.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", _api.AdminToken(adminId, role));
        return client;
    }

    [SkippableFact]
    public async Task The_admin_inbox_needs_a_token_and_finds_a_lead_by_reference_or_number()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var (id, _) = await SubmitAsync(Client(), "Findable Pvt Ltd");
        var leadId = await fixture.QuerySingleAsync<long>("SELECT GiftingLeadId FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id });

        Assert.Equal(HttpStatusCode.Unauthorized, (await _api.CreateClient().GetAsync("/api/admin/gifting-leads")).StatusCode);

        var staff = Admin(await CreateAdminAsync("Staff"), "Staff");
        foreach (var q in new[] { id.ToString("N")[..8].ToLowerInvariant(), $"DG-{leadId:0000}", "findable" })
        {
            var page = await staff.GetFromJsonAsync<JsonElement>($"/api/admin/gifting-leads?q={Uri.EscapeDataString(q)}");
            var item = Assert.Single(page.GetProperty("items").EnumerateArray());
            Assert.Equal(leadId, item.GetProperty("giftingLeadId").GetInt64());
            Assert.Equal(id.ToString("N")[..8].ToUpperInvariant(), item.GetProperty("reference").GetString());
            // Timestamps carry their zone, so a browser shows IST, not UTC mislabelled.
            Assert.EndsWith("Z", item.GetProperty("receivedAt").GetString());
        }
    }

    [SkippableFact]
    public async Task Erasing_takes_an_owner_or_admin_and_the_typed_lead_number()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await PrepareAsync();

        var (id, _) = await SubmitAsync(Client(), "Erase Me Ltd");
        var leadId = await fixture.QuerySingleAsync<long>("SELECT GiftingLeadId FROM dbo.GiftingLeads WHERE PublicId = @id;", new { id });
        var number = $"DG-{leadId:0000}";

        var staff = Admin(await CreateAdminAsync("Staff"), "Staff");
        Assert.Equal(HttpStatusCode.Forbidden,
            (await staff.PostAsJsonAsync($"/api/admin/gifting-leads/{leadId}/erase", new { confirm = number })).StatusCode);

        var owner = Admin(await CreateAdminAsync("Owner"), "Owner");
        Assert.Equal(HttpStatusCode.BadRequest,
            (await owner.PostAsJsonAsync($"/api/admin/gifting-leads/{leadId}/erase", new { confirm = "DG-9999" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK,
            (await owner.PostAsJsonAsync($"/api/admin/gifting-leads/{leadId}/erase", new { confirm = number })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await owner.PostAsJsonAsync($"/api/admin/gifting-leads/{leadId}/erase", new { confirm = number })).StatusCode);

        var detail = await owner.GetFromJsonAsync<JsonElement>($"/api/admin/gifting-leads/{leadId}");
        Assert.Equal("[erased]", detail.GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("email").ValueKind);
        Assert.NotEqual(JsonValueKind.Null, detail.GetProperty("erasedAt").ValueKind);
        Assert.Equal("251-500", detail.GetProperty("quantity").GetString());

        Assert.Equal(1, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.AdminAuditLog WHERE Action = 'GiftingLead.Erased' AND EntityId = @leadId;",
            new { leadId = leadId.ToString() }));
    }
}
