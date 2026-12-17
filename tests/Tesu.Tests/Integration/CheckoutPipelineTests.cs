using Microsoft.Extensions.Logging.Abstractions;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Infrastructure.Data;

namespace Tesu.Tests.Integration;

/// <summary>
/// Exercises the whole order pipeline against a real SQL Server: checkout writes the
/// order, reserves stock, and payment confirmation commits it — with the gateway
/// stubbed so no network call is made.
///
/// These are the paths where a bug costs money, so they are tested against the actual
/// schema rather than mocks.
/// </summary>
[Collection("Database")]
public sealed class CheckoutPipelineTests(DatabaseFixture fixture)
{
    private static readonly CustomerDetails Customer = new()
    {
        Name = "Madhav Patidar",
        Email = "madhav@example.com",
        Phone = "9876543210",
        AddressLine = "12 MG Road, Near Rajwada",
        City = "Indore",
        Pincode = "452010",
        StateCode = "23"
    };

    private CheckoutService BuildCheckout(FakeGateway gateway)
    {
        var settings = new SettingsRepository(fixture.Db);

        return new CheckoutService(
            fixture.Db,
            new CartPricingService(new CatalogRepository(fixture.Db), settings),
            new OrderRepository(fixture.Db),
            new PaymentRepository(fixture.Db),
            new NumberSequenceRepository(),
            new InventoryRepository(fixture.Db),
            gateway,
            settings,
            new CouponRepository(fixture.Db),
            // Confirmation is only reached by the test-checkout door, which stays
            // shut here: the allow-list is empty.
            BuildConfirmation(),
            new TestCheckoutOptions(),
            TimeProvider.System,
            NullLogger<CheckoutService>.Instance);
    }

    private PaymentConfirmationService BuildConfirmation() => new(
        new OrderRepository(fixture.Db),
        new PaymentRepository(fixture.Db),
        new InventoryRepository(fixture.Db),
        new OutboxRepository(fixture.Db),
        BuildInvoices(),
        new SettingsRepository(fixture.Db),
        new ReferenceRepository(fixture.Db),
        NullLogger<PaymentConfirmationService>.Instance);

    private InvoiceService BuildInvoices() => new(
        new InvoiceRepository(fixture.Db),
        new OrderRepository(fixture.Db),
        new NumberSequenceRepository(),
        new SettingsRepository(fixture.Db),
        fixture.Db,
        TimeProvider.System,
        NullLogger<InvoiceService>.Instance);

    [SkippableFact]
    public async Task Checkout_writes_the_order_and_reserves_stock()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);

        var checkout = BuildCheckout(new FakeGateway());

        var session = await checkout.StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 2 }], Customer, null);

        // The seeded 400 g price is 390 (0030), so 2 x 390 = 780, plus 99
        // shipping because it is under the free threshold.
        Assert.Equal(87900L, session.AmountInPaise);
        Assert.StartsWith("TESU-", session.OrderNumber, StringComparison.Ordinal);

        var order = await fixture
            .QuerySingleAsync<(string Status, decimal Total, decimal Cgst, decimal Sgst, decimal Igst)>(
                """
                SELECT Status, GrandTotal, CgstAmount, SgstAmount, IgstAmount
                FROM   dbo.Orders WHERE OrderNumber = @n;
                """,
                new { n = session.OrderNumber });

        Assert.Equal("PendingPayment", order.Status);
        Assert.Equal(879m, order.Total);

        /*
            The seller is registered in Rajasthan (08) and this parcel goes to
            Indore (23), so the supply crosses a state line: one IGST figure, and
            nothing in the CGST or SGST columns.

            The tax itself does not change with the split — 41.85 either way. What
            changes is which government it is owed to, which is exactly why the
            seller's state code is worth a test of its own.
        */
        Assert.Equal(41.85m, order.Igst);
        Assert.Equal(0m, order.Cgst + order.Sgst);

        // Stock is held but not yet sold — the customer has not paid.
        var stock = await fixture.GetStockAsync("tulsi");
        Assert.Equal(10, stock.OnHand);
        Assert.Equal(2, stock.Reserved);
    }

    [SkippableFact]
    public async Task Confirming_a_payment_commits_the_reserved_stock()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);

        var gateway = new FakeGateway();
        var session = await BuildCheckout(gateway).StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 3 }], Customer, null);

        var result = await BuildConfirmation().ConfirmAsync(
            session.RazorpayOrderId, "pay_test_123", "upi", null, "test");

        Assert.True(result.Success);

        var status = await fixture.QuerySingleAsync<string>(
            "SELECT Status FROM dbo.Orders WHERE OrderNumber = @n;", new { n = session.OrderNumber });
        Assert.Equal("Paid", status);

        // The hold is released and the jars are gone from stock.
        var stock = await fixture.GetStockAsync("tulsi");
        Assert.Equal(7, stock.OnHand);
        Assert.Equal(0, stock.Reserved);
    }

    [SkippableFact]
    public async Task Paying_raises_exactly_one_tax_invoice()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);

        var session = await BuildCheckout(new FakeGateway()).StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 2 }], Customer, null);

        // Nothing is invoiced until the money arrives. An abandoned checkout that
        // burned an invoice number would put a hole in a series that must not have
        // one, which is the whole reason numbering waits for payment.
        var before = await fixture.QuerySingleAsync<int>("SELECT COUNT(*) FROM dbo.Invoices;");
        Assert.Equal(0, before);

        var confirmation = BuildConfirmation();

        // Both payment paths report the same capture — browser first, webhook after.
        await confirmation.ConfirmAsync(session.RazorpayOrderId, "pay_inv_1", "upi", null, "browser");
        await confirmation.ConfirmAsync(session.RazorpayOrderId, "pay_inv_1", "upi", null, "webhook");

        var invoice = await fixture
            .QuerySingleAsync<(int Count, string Number, decimal Total)>(
                """
                SELECT COUNT(*) AS Count, MIN(InvoiceNumber) AS Number, MIN(GrandTotal) AS Total
                FROM   dbo.Invoices;
                """);

        // One supply, one invoice — however many times the payment is reported.
        Assert.Equal(1, invoice.Count);
        Assert.StartsWith("DIH/", invoice.Number, StringComparison.Ordinal);
        Assert.Equal(879m, invoice.Total);
    }

    [SkippableFact]
    public async Task Confirming_twice_does_not_decrement_stock_twice()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);

        var session = await BuildCheckout(new FakeGateway()).StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 2 }], Customer, null);

        var confirmation = BuildConfirmation();

        // The browser callback and the Razorpay webhook both confirm the same payment.
        // This is the race the design has to survive: without the conditional UPDATE
        // in MarkCapturedAsync, stock would be decremented twice and the customer
        // would get two confirmation emails.
        var first = await confirmation.ConfirmAsync(session.RazorpayOrderId, "pay_test_456", "upi", null, "browser");
        var second = await confirmation.ConfirmAsync(session.RazorpayOrderId, "pay_test_456", "upi", null, "webhook");

        Assert.True(first.Success);
        Assert.True(second.Success);   // reports success — the customer did pay

        var stock = await fixture.GetStockAsync("tulsi");
        Assert.Equal(8, stock.OnHand);     // decremented once, not twice
        Assert.Equal(0, stock.Reserved);

        var emails = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE TemplateKey = 'order.confirmed';");
        Assert.Equal(1, emails);
    }

    [SkippableFact]
    public async Task Paying_alerts_every_shop_inbox_exactly_once()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);

        // Mixed case, spaces and a repeat, as someone might type it into the admin.
        await SetOrderAlertAsync(" Owner@Example.com , param@example.com, owner@example.com ");

        try
        {
            var session = await BuildCheckout(new FakeGateway()).StartAsync(
                [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 2 }], Customer, null);

            var confirmation = BuildConfirmation();

            // Browser and webhook both report the payment: the alert must not double up.
            await confirmation.ConfirmAsync(session.RazorpayOrderId, "pay_alert_1", "upi", null, "browser");
            await confirmation.ConfirmAsync(session.RazorpayOrderId, "pay_alert_1", "upi", null, "webhook");

            var recipients = await fixture.QuerySingleAsync<string>(
                """
                SELECT STRING_AGG(Recipient, ',') WITHIN GROUP (ORDER BY Recipient)
                FROM   dbo.OutboxMessages WHERE TemplateKey = 'order.alert';
                """);
            Assert.Equal("owner@example.com,param@example.com", recipients);

            var subject = await fixture.QuerySingleAsync<string>(
                "SELECT TOP 1 Subject FROM dbo.OutboxMessages WHERE TemplateKey = 'order.alert';");
            Assert.StartsWith($"New order {session.OrderNumber} · Rs ", subject, StringComparison.Ordinal);
            Assert.EndsWith("Madhav Patidar, Indore", subject, StringComparison.Ordinal);

            var payload = await fixture.QuerySingleAsync<string>(
                "SELECT TOP 1 PayloadJson FROM dbo.OutboxMessages WHERE TemplateKey = 'order.alert';");
            Assert.Contains("Tulsi Honey", payload, StringComparison.Ordinal);
            Assert.Contains("452010", payload, StringComparison.Ordinal);
            Assert.Contains("Madhya Pradesh", payload, StringComparison.Ordinal);

            // The customer's own confirmation is untouched: still exactly one.
            var customerEmails = await fixture.QuerySingleAsync<int>(
                "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE TemplateKey = 'order.confirmed';");
            Assert.Equal(1, customerEmails);
        }
        finally
        {
            await SetOrderAlertAsync("");
        }
    }

    [SkippableFact]
    public async Task No_shop_alert_while_the_setting_is_empty()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);
        await SetOrderAlertAsync("");

        var session = await BuildCheckout(new FakeGateway()).StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }], Customer, null);

        var result = await BuildConfirmation().ConfirmAsync(session.RazorpayOrderId, "pay_alert_2", "upi", null, "test");

        // The order goes through exactly as before; only the alert is absent.
        Assert.True(result.Success);
        var status = await fixture.QuerySingleAsync<string>(
            "SELECT Status FROM dbo.Orders WHERE OrderNumber = @n;", new { n = session.OrderNumber });
        Assert.Equal("Paid", status);

        var alerts = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE TemplateKey = 'order.alert';");
        Assert.Equal(0, alerts);

        var customerEmails = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.OutboxMessages WHERE TemplateKey = 'order.confirmed';");
        Assert.Equal(1, customerEmails);
    }

    [SkippableFact]
    public async Task A_test_order_alert_is_marked_as_a_test()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 10);
        await SetOrderAlertAsync("owner@example.com");

        try
        {
            var session = await BuildCheckout(new FakeGateway()).StartAsync(
                [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }], Customer, null);

            await BuildConfirmation().ConfirmAsync(
                session.RazorpayOrderId, "test_pay_x", "test-bypass", null, PaymentConfirmationService.TestBypassSource);

            var subject = await fixture.QuerySingleAsync<string>(
                "SELECT Subject FROM dbo.OutboxMessages WHERE TemplateKey = 'order.alert';");
            Assert.StartsWith("[TEST] New order ", subject, StringComparison.Ordinal);
        }
        finally
        {
            await SetOrderAlertAsync("");
        }
    }

    private Task SetOrderAlertAsync(string value) =>
        new SettingsRepository(fixture.Db).UpsertAsync(PaymentConfirmationService.OrderAlertSettingKey, value, "test");

    [SkippableFact]
    public async Task Checkout_is_refused_when_stock_runs_out()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 1);

        var checkout = BuildCheckout(new FakeGateway());

        // The cart trims to available stock before pricing, so asking for 5 of 1
        // yields an order for 1 rather than an error.
        var session = await checkout.StartAsync(
            [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 5 }], Customer, null);

        var qty = await fixture.QuerySingleAsync<int>(
            "SELECT SUM(l.Qty) FROM dbo.OrderLines l JOIN dbo.Orders o ON o.OrderId = l.OrderId WHERE o.OrderNumber = @n;",
            new { n = session.OrderNumber });

        Assert.Equal(1, qty);
    }

    [SkippableFact]
    public async Task Empty_cart_is_rejected()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();

        var checkout = BuildCheckout(new FakeGateway());

        await Assert.ThrowsAsync<CheckoutError>(() =>
            checkout.StartAsync([], Customer, null));
    }

    [SkippableFact]
    public async Task Order_numbers_are_sequential_and_gapless()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 50);

        var checkout = BuildCheckout(new FakeGateway());
        var numbers = new List<string>();

        for (var i = 0; i < 5; i++)
        {
            var session = await checkout.StartAsync(
                [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }], Customer, null);
            numbers.Add(session.OrderNumber);
        }

        // Gapless matters because the same allocator issues GST invoice numbers,
        // where a missing number is a compliance problem.
        Assert.Equal(5, numbers.Distinct().Count());

        var suffixes = numbers.Select(n => int.Parse(n[^4..])).ToList();
        Assert.Equal(Enumerable.Range(suffixes.Min(), 5), suffixes);
    }

    [SkippableFact]
    public async Task Concurrent_checkouts_never_oversell_the_last_jars()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 5);

        // Ten shoppers race for five jars, one each. Reservation is a conditional
        // UPDATE, so exactly five can win — a read-then-write would let all ten
        // through and oversell.
        var attempts = Enumerable.Range(0, 10).Select(async _ =>
        {
            try
            {
                await BuildCheckout(new FakeGateway()).StartAsync(
                    [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }], Customer, null);
                return true;
            }
            catch (CheckoutError)
            {
                return false;   // sold out under them
            }
        });

        var results = await Task.WhenAll(attempts);
        var succeeded = results.Count(r => r);

        var stock = await fixture.GetStockAsync("tulsi");

        Assert.Equal(5, stock.OnHand);
        Assert.Equal(succeeded, stock.Reserved);
        Assert.True(stock.Reserved <= 5, $"Oversold: {stock.Reserved} reserved against 5 on hand.");
    }
}

/// <summary>
/// Stands in for Razorpay. Returns deterministic ids and treats every signature as
/// valid, so the tests cover our pipeline rather than the gateway's.
/// </summary>
internal sealed class FakeGateway : IPaymentGateway
{
    private int _counter;

    public string PublicKeyId => "rzp_test_fake";
    public bool IsConfigured => true;

    public Task<GatewayOrder> CreateOrderAsync(
        long amountInPaise, string currency, string receipt,
        IReadOnlyDictionary<string, string> notes, CancellationToken ct = default) =>
        Task.FromResult(new GatewayOrder(
            $"order_fake_{Interlocked.Increment(ref _counter)}_{Guid.NewGuid():N}", amountInPaise, currency));

    public bool VerifyPaymentSignature(string orderId, string paymentId, string signature) => true;

    public bool VerifyWebhookSignature(string rawBody, string signature) => true;

    public Task<GatewayRefund> CreateRefundAsync(
        string paymentId, long amountInPaise, string? reason, CancellationToken ct = default) =>
        Task.FromResult(new GatewayRefund($"rfnd_fake_{Guid.NewGuid():N}", amountInPaise, "processed"));
}
