using Dapper;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging.Abstractions;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Infrastructure.Data;
using Tesu.Infrastructure.Security;

namespace Tesu.Tests.Integration;

/// <summary>
/// Passwordless sign-in, against the real schema.
///
/// The channel has moved (email, phone, back to email) and the schema allows
/// both, so these tests assert the channel in force rather than assuming it —
/// which is why the first one reads it out of the challenge row.
/// </summary>
[Collection("Database")]
public sealed class CustomerAuthTests(DatabaseFixture fixture)
{
    private const string Email = "shopper@example.com";
    private const string Phone = "9876543210";

    private (OtpAuthService Service, RecordingSender Sender) Build()
    {
        var sender = new RecordingSender();
        var hasher = new TokenHasher(Microsoft.Extensions.Options.Options.Create(
            new SecurityOptions { OtpPepper = "test-pepper-value-for-integration-tests" }));

        var service = new OtpAuthService(
            new CustomerAuthRepository(fixture.Db),
            sender,
            new SettingsRepository(fixture.Db),
            new OtpCodeHasher(hasher),
            TimeProvider.System,
            NullLogger<OtpAuthService>.Instance);

        return (service, sender);
    }

    [SkippableFact]
    public async Task A_valid_code_signs_the_customer_in()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();

        var (service, sender) = Build();

        var request = await service.RequestAsync(Email, "127.0.0.1");
        Assert.True(request.Sent);
        Assert.NotNull(request.ChallengeId);

        // The code went to the number, and the challenge is recorded against the
        // phone channel — read from the row rather than from the test's own stub,
        // which would only be repeating what the test already assumes.
        Assert.Equal(Email, sender.LastRecipient);

        var channel = await fixture.QuerySingleAsync<string>(
            "SELECT Channel FROM dbo.OtpChallenges WHERE PublicId = @id;",
            new { id = request.ChallengeId!.Value });

        Assert.Equal("email", channel);

        var verify = await service.VerifyAsync(request.ChallengeId!.Value, sender.LastCode!);

        Assert.True(verify.Success);
        Assert.NotNull(verify.Account);
    }

    [SkippableFact]
    public async Task A_wrong_code_is_rejected_and_burns_an_attempt()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();

        var (service, sender) = Build();
        var request = await service.RequestAsync(Email, null);

        var verify = await service.VerifyAsync(request.ChallengeId!.Value, "000000");

        Assert.False(verify.Success);
        Assert.NotNull(verify.AttemptsLeft);
        Assert.True(verify.AttemptsLeft < 5);
    }

    [SkippableFact]
    public async Task A_code_cannot_be_used_twice()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();

        var (service, sender) = Build();
        var request = await service.RequestAsync(Email, null);

        var first = await service.VerifyAsync(request.ChallengeId!.Value, sender.LastCode!);
        var second = await service.VerifyAsync(request.ChallengeId!.Value, sender.LastCode!);

        Assert.True(first.Success);
        Assert.False(second.Success);   // single-use: replay is refused
    }

    [SkippableFact]
    public async Task Repeated_requests_are_throttled()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();

        var (service, _) = Build();

        var first = await service.RequestAsync(Email, null);
        var second = await service.RequestAsync(Email, null);

        Assert.True(first.Sent);
        // Cooldown stops a held-down resend button flooding the mailbox.
        Assert.False(second.Sent);
        Assert.NotNull(second.RetryAfterSeconds);
    }

    [SkippableFact]
    public async Task Malformed_addresses_are_refused()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();

        var (service, _) = Build();

        Assert.False((await service.RequestAsync("", null)).Sent);
        Assert.False((await service.RequestAsync("not-an-email", null)).Sent);
        // A phone number is not the identity right now — the channel is email.
        Assert.False((await service.RequestAsync("9876543210", null)).Sent);
    }

    [SkippableFact]
    public async Task The_same_address_typed_two_ways_is_one_account()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();

        var (service, sender) = Build();

        /*
            Capitals and stray spaces are how real people type the same address.
            Without normalisation each spelling would open its own account, and each
            would hold a share of the customer's orders.
        */
        var first = await service.RequestAsync("  Shopper@Example.com ", null);
        var one = await service.VerifyAsync(first.ChallengeId!.Value, sender.LastCode!);

        await ClearCooldownAsync();

        var second = await service.RequestAsync("SHOPPER@EXAMPLE.COM", null);
        var two = await service.VerifyAsync(second.ChallengeId!.Value, sender.LastCode!);

        Assert.True(one.Success);
        Assert.True(two.Success);
        Assert.Equal(one.Account!.CustomerId, two.Account!.CustomerId);
    }

    [SkippableFact]
    public async Task Signing_in_claims_past_guest_orders_with_the_same_email()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();
        await fixture.SetStockAsync("tulsi", 10);

        // Place an order as a guest.
        var session = await BuildCheckout().StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }],
            GuestCustomer(Email, "9876543210"), customerId: null);

        var before = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.Orders WHERE CustomerId IS NULL AND OrderNumber = @n;",
            new { n = session.OrderNumber });
        Assert.Equal(1, before);

        // Then sign in with that address.
        var (service, sender) = Build();
        var request = await service.RequestAsync(Email, null);
        var verify = await service.VerifyAsync(request.ChallengeId!.Value, sender.LastCode!);

        Assert.True(verify.Success);

        var claimed = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.Orders WHERE CustomerId = @id AND OrderNumber = @n;",
            new { id = verify.Account!.CustomerId, n = session.OrderNumber });

        Assert.Equal(1, claimed);

        // Contact details are backfilled from that order, so a guest who signs in
        // later already has a filled profile rather than an empty one.
        Assert.Equal(Phone, verify.Account!.Phone);
    }

    [SkippableFact]
    public async Task An_unverified_phone_cannot_claim_someone_elses_orders()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await ResetAsync();
        await fixture.SetStockAsync("tulsi", 10);

        // Someone places a guest order. Their phone is on it, but a phone is never
        // verified — it is free text typed into a checkout form.
        var victim = await BuildCheckout().StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }],
            GuestCustomer("victim@example.com", Phone), customerId: null);

        // Somebody else signs in with their own address, which they do control.
        var (service, sender) = Build();
        var request = await service.RequestAsync(Email, null);
        var verify = await service.VerifyAsync(request.ChallengeId!.Value, sender.LastCode!);

        Assert.True(verify.Success);

        // Claiming matches the VERIFIED address only. Sharing a phone number with
        // the order is not enough, and must never be.
        var stolen = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.Orders WHERE CustomerId = @id AND OrderNumber = @n;",
            new { id = verify.Account!.CustomerId, n = victim.OrderNumber });

        Assert.Equal(0, stolen);
    }

    private static CustomerDetails GuestCustomer(string email, string phone) => new()
    {
        Name = "Guest Shopper",
        Email = email,
        Phone = phone,
        AddressLine = "12 MG Road, Near Rajwada",
        City = "Indore",
        Pincode = "452010",
        StateCode = "23"
    };

    private CheckoutService BuildCheckout()
    {
        var settings = new SettingsRepository(fixture.Db);

        return new CheckoutService(
            fixture.Db,
            new CartPricingService(new CatalogRepository(fixture.Db), settings),
            new OrderRepository(fixture.Db),
            new PaymentRepository(fixture.Db),
            new NumberSequenceRepository(),
            new InventoryRepository(fixture.Db),
            new FakeGateway(),
            settings,
            new CouponRepository(fixture.Db),
            new PaymentConfirmationService(
                new OrderRepository(fixture.Db),
                new PaymentRepository(fixture.Db),
                new InventoryRepository(fixture.Db),
                new OutboxRepository(fixture.Db),
                new InvoiceService(
                    new InvoiceRepository(fixture.Db),
                    new OrderRepository(fixture.Db),
                    new NumberSequenceRepository(),
                    new SettingsRepository(fixture.Db),
                    fixture.Db,
                    TimeProvider.System,
                    NullLogger<InvoiceService>.Instance),
                new SettingsRepository(fixture.Db),
                new ReferenceRepository(fixture.Db),
                NullLogger<PaymentConfirmationService>.Instance),
            // Empty allow-list: no test order can slip through here.
            new TestCheckoutOptions(),
            TimeProvider.System,
            NullLogger<CheckoutService>.Instance);
    }

    /// <summary>
    /// Drops the resend cooldown so a test can ask for a second code immediately.
    ///
    /// The cooldown is real behaviour and has its own test; here it would only make
    /// the test sleep for a minute to prove something unrelated.
    /// </summary>
    private async Task ClearCooldownAsync()
    {
        await using var conn = new SqlConnection(fixture.ConnectionString);
        await conn.OpenAsync();
        await conn.ExecuteAsync("DELETE FROM dbo.OtpChallenges;");
    }

    private async Task ResetAsync()
    {
        await fixture.ResetTransactionalDataAsync();

        await using var conn = new SqlConnection(fixture.ConnectionString);
        await conn.OpenAsync();
        await conn.ExecuteAsync("""
            DELETE FROM dbo.CustomerRefreshTokens;
            DELETE FROM dbo.OtpChallenges;
            DELETE FROM dbo.CustomerIdentities;
            DELETE FROM dbo.Addresses;
            DELETE FROM dbo.Customers;
            """);
    }
}

/// <summary>Captures what would have been sent, so tests can read the code back.</summary>
/// <summary>
/// Stands in for the real sender, and keeps the last code so a test can use it.
///
/// It does not know or claim a channel: the interface has no notion of one, and a
/// stub asserting "sms" would only be echoing the test's own assumption. Where the
/// message actually goes is asserted against the challenge row instead.
/// </summary>
internal sealed class RecordingSender : IOtpSender
{
    public string? LastRecipient { get; private set; }
    public string? LastCode { get; private set; }

    public Task SendAsync(string destination, string code, CancellationToken ct = default)
    {
        LastRecipient = destination;
        LastCode = code;
        return Task.CompletedTask;
    }
}
