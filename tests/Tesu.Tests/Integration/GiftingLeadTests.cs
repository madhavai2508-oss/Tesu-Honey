using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Infrastructure.Data;

namespace Tesu.Tests.Integration;

/// <summary>
/// Corporate gifting leads against the real schema: a lead is stored with its
/// alert or not at all, a resent form is one lead, and the timeline records
/// every change.
/// </summary>
[Collection("Database")]
public sealed class GiftingLeadTests(DatabaseFixture fixture)
{
    private GiftingLeadRepository Repo => new(fixture.Db);

    private GiftingLeadService Service() => new(
        fixture.Db,
        Repo,
        new OutboxRepository(fixture.Db),
        new SettingsRepository(fixture.Db),
        TimeProvider.System,
        NullLogger<GiftingLeadService>.Instance);

    private static GiftingLeadInput Input(string company) => new()
    {
        GiftType = "acacia-barseem-multifloral-tulsi",
        Quantity = "251-500",
        Budget = "guidance",
        DateUndecided = true,
        Recipients = ["key-clients", "employees"],
        Requirements = ["branding", "multi-address"],
        Note = "Two offices, logo on the sleeve.",
        Name = "Asha Verma",
        Company = company,
        Phone = "9876543210",
        Email = "asha@example.in",
        City = "Indore",
        Consent = true,
        Source = "hero",
        Campaign = new() { ["utm_source"] = "qr" },
    };

    private async Task SetAlertEmailAsync(string value)
    {
        await using var conn = new SqlConnection(fixture.ConnectionString);
        await conn.ExecuteAsync("UPDATE dbo.Settings SET [Value] = @value WHERE [Key] = 'gifting.alert_email';", new { value });
    }

    [SkippableFact]
    public async Task A_lead_is_stored_with_its_route_and_the_sales_alert_queued()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await SetAlertEmailAsync("sales@dihat.in");

        var result = await Service().SubmitAsync(Input("Verma Textiles"));

        Assert.Null(result.Field);
        var lead = result.Lead!;
        Assert.False(lead.Duplicate);
        Assert.Equal("A", lead.Route);
        Assert.Equal("strategic", lead.Tier);

        var detail = await Repo.GetAsync(lead.GiftingLeadId);
        Assert.NotNull(detail);
        Assert.Equal(lead.PublicId, detail.PublicId);
        Assert.Equal("large-quantity", detail.RouteRuleId);
        Assert.Equal("offered", detail.ConsultationStatus);
        Assert.Equal("new", detail.Status);
        Assert.Null(detail.DeliveryDate);
        Assert.Equal("key-clients,employees", detail.Recipients);
        Assert.Equal("""{"utm_source":"qr"}""", detail.CampaignJson);
        Assert.Equal("created", Assert.Single(detail.Timeline).EventType);

        var alert = await fixture.QuerySingleAsync<(string Recipient, string TemplateKey, string Subject)>("""
            SELECT Recipient, TemplateKey, Subject FROM dbo.OutboxMessages
            WHERE RelatedEntityType = 'GiftingLead' AND RelatedEntityId = @id;
            """, new { id = lead.GiftingLeadId.ToString() });

        Assert.Equal("sales@dihat.in", alert.Recipient);
        Assert.Equal("gifting.lead", alert.TemplateKey);
        Assert.Contains("Verma Textiles", alert.Subject, StringComparison.Ordinal);
        Assert.StartsWith("Consultation gifting lead DG-", alert.Subject, StringComparison.Ordinal);
    }

    [SkippableFact]
    public async Task The_same_form_sent_twice_is_one_lead_and_one_email()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await SetAlertEmailAsync("sales@dihat.in");

        var service = Service();
        var first = await service.SubmitAsync(Input("Retry Traders"));

        // Two retries racing each other, as a flaky venue connection would send them.
        var retries = await Task.WhenAll(
            service.SubmitAsync(Input("Retry Traders")),
            Service().SubmitAsync(Input("Retry Traders")));

        Assert.All(retries, r =>
        {
            Assert.True(r.Lead!.Duplicate);
            Assert.Equal(first.Lead!.PublicId, r.Lead.PublicId);
        });

        Assert.Equal(1, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.GiftingLeads WHERE Company = 'Retry Traders';"));
        Assert.Equal(1, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE RelatedEntityType = 'GiftingLead';"));

        // A changed answer is a new enquiry, not a resend.
        var changed = await service.SubmitAsync(Input("Retry Traders") with { Quantity = "500+" });
        Assert.False(changed.Lead!.Duplicate);
        Assert.NotEqual(first.Lead!.PublicId, changed.Lead.PublicId);
    }

    [SkippableFact]
    public async Task Several_alert_inboxes_each_get_a_message_and_an_empty_setting_still_stores()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();

        await SetAlertEmailAsync("sales@dihat.in, founder@dihat.in; not-an-address");
        var two = await Service().SubmitAsync(Input("Two Inbox Co"));
        Assert.Equal(2, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE RelatedEntityId = @id;",
            new { id = two.Lead!.GiftingLeadId.ToString() }));

        await SetAlertEmailAsync("");
        var none = await Service().SubmitAsync(Input("No Inbox Co"));
        Assert.NotNull(await Repo.GetAsync(none.Lead!.GiftingLeadId));
        Assert.Equal(0, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE RelatedEntityId = @id;",
            new { id = none.Lead.GiftingLeadId.ToString() }));

        await SetAlertEmailAsync("sales@dihat.in");
    }

    [SkippableFact]
    public async Task An_invalid_submission_stores_nothing()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();

        var result = await Service().SubmitAsync(Input("Nope Ltd") with { Consent = false });

        Assert.Null(result.Lead);
        Assert.Equal("consent", result.Field);
        Assert.Equal(0, await fixture.QuerySingleAsync<int>("SELECT COUNT(*) FROM dbo.GiftingLeads;"));
    }

    [SkippableFact]
    public async Task The_visitors_next_step_is_recorded_but_never_undoes_a_booking()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();

        var service = Service();
        var lead = (await service.SubmitAsync(Input("Callback Co"))).Lead!;

        Assert.True(await service.RecordNextStepAsync(lead.PublicId, "callback"));
        Assert.Equal("callback_requested", (await Repo.GetAsync(lead.GiftingLeadId))!.ConsultationStatus);

        Assert.Null(await service.RecordNextStepAsync(lead.PublicId, "book_a_yacht"));
        Assert.False(await service.RecordNextStepAsync(Guid.NewGuid(), "callback"));

        await using (var conn = new SqlConnection(fixture.ConnectionString))
        {
            await conn.ExecuteAsync("UPDATE dbo.GiftingLeads SET ConsultationStatus = 'booked' WHERE GiftingLeadId = @id;",
                new { id = lead.GiftingLeadId });
        }

        Assert.True(await service.RecordNextStepAsync(lead.PublicId, "whatsapp"));
        var detail = await Repo.GetAsync(lead.GiftingLeadId);
        Assert.Equal("booked", detail!.ConsultationStatus);
        Assert.Equal(["created", "next_step", "next_step"], detail.Timeline.Select(e => e.EventType));
    }

    [SkippableFact]
    public async Task A_number_is_offered_the_booking_for_two_gift_boxes_a_day_and_its_requests_are_grouped()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await SetAlertEmailAsync("sales@dihat.in");

        var service = Service();
        var first = (await service.SubmitAsync(Input("Same Buyer Co") with { GiftType = "tulsi" })).Lead!;
        var second = (await service.SubmitAsync(Input("Same Buyer Co") with { GiftType = "acacia-tulsi" })).Lead!;
        var third = (await service.SubmitAsync(Input("Same Buyer Co") with { GiftType = "barseem" })).Lead!;

        Assert.False(first.SlotLimitReached);
        Assert.False(second.SlotLimitReached);
        Assert.True(third.SlotLimitReached);
        Assert.Equal("slot_limit", (await Repo.GetAsync(third.GiftingLeadId))!.ConsultationStatus);

        // A different number the same day has its own two.
        var neighbour = (await service.SubmitAsync(Input("Neighbour Co") with { Phone = "9123456780", GiftType = "barseem" })).Lead!;
        Assert.False(neighbour.SlotLimitReached);

        // The third box is still a stored request, grouped with the other two.
        var detail = (await Repo.GetAsync(third.GiftingLeadId))!;
        Assert.Equal("barseem", detail.GiftType);
        Assert.Equal([second.GiftingLeadId, first.GiftingLeadId], detail.OtherRequests.Select(o => o.GiftingLeadId));
        Assert.Equal("acacia-tulsi", detail.OtherRequests[0].GiftType);

        var alert = await fixture.QuerySingleAsync<string>(
            "SELECT PayloadJson FROM dbo.OutboxMessages WHERE RelatedEntityId = @id AND TemplateKey = 'gifting.lead';",
            new { id = third.GiftingLeadId.ToString() });
        using var json = System.Text.Json.JsonDocument.Parse(alert);
        Assert.True(json.RootElement.GetProperty("slotLimit").GetBoolean());
        Assert.Equal(2, json.RootElement.GetProperty("otherRequests").GetArrayLength());
        Assert.Equal("Single Gift · Barseem", json.RootElement.GetProperty("giftType").GetString());
    }

    [SkippableFact]
    public async Task Erasure_removes_the_person_everywhere_and_keeps_the_answers()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await SetAlertEmailAsync("sales@dihat.in");

        var service = Service();
        var lead = (await service.SubmitAsync(Input("Private Person Pvt Ltd"))).Lead!;
        await Repo.SetStatusAsync(lead.GiftingLeadId, "contacted", "Spoke to Asha on 98765 43210", "owner@dihat.in");
        await Repo.SetNotesAsync(lead.GiftingLeadId, "Asha prefers WhatsApp", "owner@dihat.in");

        // One alert already sent, one still waiting to go.
        await using (var conn = new SqlConnection(fixture.ConnectionString))
        {
            await conn.ExecuteAsync("UPDATE dbo.OutboxMessages SET Status = 'Sent' WHERE RelatedEntityId = @id;", new { id = lead.GiftingLeadId.ToString() });
            await conn.ExecuteAsync("""
                INSERT INTO dbo.OutboxMessages (Channel, Recipient, TemplateKey, PayloadJson, RelatedEntityType, RelatedEntityId)
                VALUES ('email', 'asha@example.in', 'gifting.booking.confirmed', '{"firstName":"Asha"}', 'GiftingLead', @id);
                """, new { id = lead.GiftingLeadId.ToString() });
        }

        Assert.True(await Repo.EraseAsync(lead.GiftingLeadId, "owner@dihat.in"));
        Assert.False(await Repo.EraseAsync(lead.GiftingLeadId, "owner@dihat.in"));

        var detail = (await Repo.GetAsync(lead.GiftingLeadId))!;
        Assert.Equal(("[erased]", "[erased]", "", "[erased]"), (detail.Name, detail.Company, detail.Phone, detail.City));
        Assert.Null(detail.Email);
        Assert.Null(detail.Note);
        Assert.Null(detail.CampaignJson);
        Assert.Null(detail.InternalNotes);
        Assert.NotNull(detail.ErasedAt);
        // The answers that say nothing about a person survive.
        Assert.Equal(("251-500", "contacted", "A"), (detail.Quantity, detail.Status, detail.Route));
        Assert.All(detail.Timeline, e => Assert.Null(e.Note));
        Assert.Equal("erased", detail.Timeline[^1].EventType);

        Assert.Equal(0, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE RelatedEntityId = @id AND Status = 'Pending';", new { id = lead.GiftingLeadId.ToString() }));
        Assert.Equal(0, await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE RelatedEntityId = @id AND (PayloadJson LIKE '%Asha%' OR Subject LIKE '%Private Person%');",
            new { id = lead.GiftingLeadId.ToString() }));

        // The same answers again are a new enquiry, not a resend of the erased one.
        var again = await service.SubmitAsync(Input("Private Person Pvt Ltd"));
        Assert.False(again.Lead!.Duplicate);
    }

    [SkippableFact]
    public async Task Retention_erases_only_leads_past_the_configured_age()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();

        var old = (await Service().SubmitAsync(Input("Old Enquiry Co"))).Lead!;
        var recent = (await Service().SubmitAsync(Input("Recent Enquiry Co"))).Lead!;

        await using var conn = new SqlConnection(fixture.ConnectionString);
        await conn.ExecuteAsync("UPDATE dbo.GiftingLeads SET ReceivedAt = DATEADD(MONTH, -25, SYSUTCDATETIME()) WHERE GiftingLeadId = @id;", new { id = old.GiftingLeadId });

        var retention = new Tesu.Infrastructure.Messaging.GiftingLeadRetention(
            Repo, new SettingsRepository(fixture.Db), TimeProvider.System,
            NullLogger<Tesu.Infrastructure.Messaging.GiftingLeadRetention>.Instance);

        await conn.ExecuteAsync("UPDATE dbo.Settings SET [Value] = '0' WHERE [Key] = 'gifting.retention_months';");
        Assert.Equal(0, await retention.RunOnceAsync(CancellationToken.None));

        await conn.ExecuteAsync("UPDATE dbo.Settings SET [Value] = '24' WHERE [Key] = 'gifting.retention_months';");
        Assert.Equal(1, await retention.RunOnceAsync(CancellationToken.None));

        Assert.NotNull((await Repo.GetAsync(old.GiftingLeadId))!.ErasedAt);
        Assert.Null((await Repo.GetAsync(recent.GiftingLeadId))!.ErasedAt);
        Assert.Equal("retention", await fixture.QuerySingleAsync<string>(
            "SELECT ErasedBy FROM dbo.GiftingLeads WHERE GiftingLeadId = @id;", new { id = old.GiftingLeadId }));
    }

    [SkippableFact]
    public async Task Sales_changes_are_stored_with_who_made_them()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();

        var lead = (await Service().SubmitAsync(Input("Pipeline Pvt Ltd"))).Lead!;

        Assert.True(await Repo.SetStatusAsync(lead.GiftingLeadId, "contacted", "Called, sending samples", "owner@dihat.in"));
        Assert.True(await Repo.AssignAsync(lead.GiftingLeadId, "Priya", "owner@dihat.in"));
        Assert.True(await Repo.SetNotesAsync(lead.GiftingLeadId, "Prefers Trio. Budget around 900.", "owner@dihat.in"));
        Assert.False(await Repo.SetStatusAsync(999_999_999, "contacted", null, "owner@dihat.in"));

        var detail = await Repo.GetAsync(lead.GiftingLeadId);
        Assert.Equal("contacted", detail!.Status);
        Assert.Equal("Priya", detail.AssignedTo);
        Assert.Equal("Prefers Trio. Budget around 900.", detail.InternalNotes);

        var status = detail.Timeline.Single(e => e.EventType == "status");
        Assert.Equal(("new", "contacted", "Called, sending samples", "owner@dihat.in"),
            (status.FromValue, status.ToValue, status.Note, status.ChangedBy));

        // The notes themselves are not copied into the timeline.
        var notes = detail.Timeline.Single(e => e.EventType == "notes");
        Assert.Null(notes.ToValue);

        var inbox = await Repo.SearchAsync(new GiftingLeadSearchQuery { Status = "contacted", Search = "pipeline" });
        Assert.Equal(lead.GiftingLeadId, Assert.Single(inbox.Items).GiftingLeadId);
        Assert.Empty((await Repo.SearchAsync(new GiftingLeadSearchQuery { Search = "100%" })).Items);
    }
}
