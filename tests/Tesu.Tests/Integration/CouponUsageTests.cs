using Microsoft.Extensions.Logging.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Domain.Orders;
using Tesu.Domain.Pricing;
using Tesu.Infrastructure.Data;

namespace Tesu.Tests.Integration;

/// <summary>
/// Who may use a coupon again, against the real schema and through the real checkout.
///
/// Two promises are pinned here. A code is spent by an order that was placed, not by a
/// payment that failed or was abandoned. And a once-per-phone code stays with the number,
/// whatever email is typed.
/// </summary>
[Collection("Database")]
public sealed class CouponUsageTests(DatabaseFixture fixture)
{
    private const string PhoneA = "9876543210";
    private const string PhoneB = "9123456789";

    private static CustomerDetails Shopper(string email, string phone) => new()
    {
        Name = "Test Shopper",
        Email = email,
        Phone = phone,
        AddressLine = "12 MG Road, Near Rajwada",
        City = "Indore",
        Pincode = "452010",
        StateCode = "23"
    };

    private CartPricingService Pricing() => new(
        new CatalogRepository(fixture.Db), new SettingsRepository(fixture.Db), new CouponRepository(fixture.Db));

    private PaymentConfirmationService Confirmation() => new(
        new OrderRepository(fixture.Db),
        new PaymentRepository(fixture.Db),
        new InventoryRepository(fixture.Db),
        new OutboxRepository(fixture.Db),
        new InvoiceService(
            new InvoiceRepository(fixture.Db), new OrderRepository(fixture.Db), new NumberSequenceRepository(),
            new SettingsRepository(fixture.Db), fixture.Db, TimeProvider.System, NullLogger<InvoiceService>.Instance),
        new SettingsRepository(fixture.Db),
        new ReferenceRepository(fixture.Db),
        NullLogger<PaymentConfirmationService>.Instance);

    private CheckoutService Checkout() => new(
        fixture.Db, Pricing(),
        new OrderRepository(fixture.Db), new PaymentRepository(fixture.Db), new NumberSequenceRepository(),
        new InventoryRepository(fixture.Db), new FakeGateway(), new SettingsRepository(fixture.Db),
        new CouponRepository(fixture.Db), Confirmation(), new TestCheckoutOptions(),
        TimeProvider.System, NullLogger<CheckoutService>.Instance);

    private static CartLineInput[] OneJar => [new CartLineInput { Kind = "product", Slug = "tulsi", Qty = 1 }];

    private async Task<(int Id, string Code)> NewCouponAsync(
        bool oncePerPhone = false, int? perCustomer = null, int? total = null)
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await fixture.ResetTransactionalDataAsync();
        await fixture.SetStockAsync("tulsi", 100);

        var code = $"T{Guid.NewGuid():N}"[..16].ToUpperInvariant();
        var id = await new CouponAdminRepository(fixture.Db).CreateAsync(new SaveCouponRequest(
            code, null, "Percent", 10m, null, 0m, total, perCustomer, null, null,
            IsActive: true, FirstOrderOnly: false, IsListed: false, OncePerPhone: oncePerPhone));
        return (id, code);
    }

    private Task<CheckoutSession> StartAsync(string code, string email, string phone) =>
        Checkout().StartAsync(OneJar, Shopper(email, phone), null, code);

    private async Task<CheckoutSession> StartAndPayAsync(string code, string email, string phone)
    {
        var session = await StartAsync(code, email, phone);
        await Confirmation().ConfirmAsync(session.RazorpayOrderId, $"pay_{Guid.NewGuid():N}", "upi", null, "test");
        return session;
    }

    private Task<long> OrderIdAsync(CheckoutSession s) => fixture.QuerySingleAsync<long>(
        "SELECT OrderId FROM dbo.Orders WHERE OrderNumber = @n;", new { n = s.OrderNumber });

    private Task<int> UsedCountAsync(int id) =>
        new CouponAdminRepository(fixture.Db).GetAsync(id).ContinueWith(t => t.Result!.RedemptionCount);

    // ---- Once per phone number ----

    [SkippableFact]
    public async Task A_phone_number_cannot_use_the_code_twice_even_with_another_email()
    {
        var (_, code) = await NewCouponAsync(oncePerPhone: true);
        var first = await StartAndPayAsync(code, "a@example.com", PhoneA);
        Assert.True(first.Cart.DiscountAmount > 0);

        var refused = await Assert.ThrowsAsync<CheckoutError>(() => StartAsync(code, "b@example.com", PhoneA));
        Assert.Equal("This code has already been used with this phone number.", refused.Message);

        // Someone else is not affected.
        var other = await StartAsync(code, "c@example.com", PhoneB);
        Assert.True(other.Cart.DiscountAmount > 0);
    }

    [SkippableFact]
    public async Task The_cart_says_so_as_soon_as_the_number_is_known()
    {
        var (_, code) = await NewCouponAsync(oncePerPhone: true);
        await StartAndPayAsync(code, "a@example.com", PhoneA);

        var noNumberYet = await Pricing().ResolveAsync(OneJar, "23", code, null, null, null);
        Assert.True(noNumberYet.Coupon.Applied);

        var used = await Pricing().ResolveAsync(OneJar, "23", code, null, PhoneA, null);
        Assert.Equal(CouponRules.PhoneAlreadyUsed, used.View.CouponRejection);
        Assert.Equal(0m, used.Totals.DiscountAmount);

        Assert.True((await Pricing().ResolveAsync(OneJar, "23", code, null, PhoneB, null)).Coupon.Applied);
    }

    [SkippableFact]
    public async Task Without_the_box_ticked_the_phone_number_does_not_matter()
    {
        var (_, code) = await NewCouponAsync();
        await StartAndPayAsync(code, "a@example.com", PhoneA);

        Assert.True((await StartAsync(code, "b@example.com", PhoneA)).Cart.DiscountAmount > 0);
    }

    [SkippableFact]
    public async Task Ticking_the_box_later_counts_the_orders_already_placed()
    {
        var (id, code) = await NewCouponAsync();
        await StartAndPayAsync(code, "a@example.com", PhoneA);

        await new CouponAdminRepository(fixture.Db).UpdateAsync(id, new SaveCouponRequest(
            code, null, "Percent", 10m, null, 0m, null, null, null, null, true, false, false, OncePerPhone: true));

        await Assert.ThrowsAsync<CheckoutError>(() => StartAsync(code, "b@example.com", PhoneA));
    }

    // ---- Only a placed order spends the code ----

    [SkippableFact]
    public async Task An_unfinished_or_failed_payment_does_not_spend_the_code()
    {
        var (id, code) = await NewCouponAsync(oncePerPhone: true, perCustomer: 1, total: 1);

        // Closed the payment window, then a payment that failed, then it goes through.
        await StartAsync(code, "a@example.com", PhoneA);
        var failed = await StartAsync(code, "a@example.com", PhoneA);
        await Confirmation().FailAsync(failed.RazorpayOrderId, "declined", null);
        Assert.Equal(0, await UsedCountAsync(id));

        await StartAndPayAsync(code, "a@example.com", PhoneA);
        Assert.Equal(1, await UsedCountAsync(id));

        await Assert.ThrowsAsync<CheckoutError>(() => StartAsync(code, "a@example.com", PhoneA));
    }

    [SkippableFact]
    public async Task Uses_per_customer_still_stops_the_same_email_after_a_paid_order()
    {
        var (_, code) = await NewCouponAsync(perCustomer: 1);
        await StartAndPayAsync(code, "a@example.com", PhoneA);

        var refused = await Assert.ThrowsAsync<CheckoutError>(() => StartAsync(code, "a@example.com", PhoneB));
        Assert.Equal("You have already used that code.", refused.Message);
        Assert.True((await StartAsync(code, "b@example.com", PhoneA)).Cart.DiscountAmount > 0);
    }

    [SkippableFact]
    public async Task Cancelling_gives_the_code_back_and_undoing_the_cancel_takes_it_again()
    {
        var (id, code) = await NewCouponAsync(oncePerPhone: true, perCustomer: 1);
        var orderId = await OrderIdAsync(await StartAndPayAsync(code, "a@example.com", PhoneA));
        var orders = new OrderRepository(fixture.Db);

        await orders.TransitionStatusAsync(orderId, OrderStatus.Paid, OrderStatus.Cancelled, "test", null);
        Assert.Equal(0, await UsedCountAsync(id));

        // Cancelled by mistake and put back: CancelledAt stays, but the order stands.
        await orders.RevertStatusAsync(orderId, OrderStatus.Cancelled, OrderStatus.Paid, "test", "mistake");
        Assert.Equal(1, await UsedCountAsync(id));
        await Assert.ThrowsAsync<CheckoutError>(() => StartAsync(code, "a@example.com", PhoneA));

        // Cancelled for real, then refunded: still given back.
        await orders.TransitionStatusAsync(orderId, OrderStatus.Paid, OrderStatus.Cancelled, "test", null);
        await orders.TransitionStatusAsync(orderId, OrderStatus.Cancelled, OrderStatus.Refunded, "test", null);
        Assert.Equal(0, await UsedCountAsync(id));
        Assert.True((await StartAsync(code, "a@example.com", PhoneA)).Cart.DiscountAmount > 0);
    }

    // ---- Total limit ----

    [SkippableFact]
    public async Task The_last_redemption_is_held_while_someone_is_paying_and_freed_if_they_never_do()
    {
        var (_, code) = await NewCouponAsync(total: 1);
        var open = await StartAsync(code, "a@example.com", PhoneA);

        var refused = await Assert.ThrowsAsync<CheckoutError>(() => StartAsync(code, "b@example.com", PhoneB));
        Assert.Equal("That code has just been fully claimed.", refused.Message);

        await fixture.QuerySingleAsync<int>(
            "UPDATE dbo.CouponRedemptions SET CreatedAt = DATEADD(HOUR, -1, CreatedAt) WHERE OrderId = @id; SELECT 1;",
            new { id = await OrderIdAsync(open) });

        Assert.True((await StartAsync(code, "b@example.com", PhoneB)).Cart.DiscountAmount > 0);
    }

    [SkippableFact]
    public async Task Many_checkouts_at_once_never_oversell_a_limited_code_or_deadlock()
    {
        var (_, code) = await NewCouponAsync(oncePerPhone: true, perCustomer: 1, total: 5);

        var attempts = await Task.WhenAll(Enumerable.Range(0, 30).Select(i => Task.Run(async () =>
        {
            try
            {
                await StartAndPayAsync(code, $"shopper{i}@example.com", $"98000000{i:00}");
                return "ok";
            }
            catch (CheckoutError e)
            {
                return e.Message;
            }
        })));

        // Anything but these two outcomes (a deadlock, say) would have thrown out of WhenAll.
        Assert.Equal(5, attempts.Count(a => a == "ok"));
        Assert.All(attempts.Where(a => a != "ok"), a => Assert.Contains("fully claimed", a, StringComparison.Ordinal));
    }

    // ---- Admin ----

    [SkippableFact]
    public async Task The_admin_screen_round_trips_the_box_and_new_coupons_default_to_off()
    {
        var (id, code) = await NewCouponAsync(oncePerPhone: true);
        var repo = new CouponAdminRepository(fixture.Db);
        Assert.True((await repo.GetAsync(id))!.OncePerPhone);
        Assert.True((await repo.ListAsync()).Single(c => c.Code == code).OncePerPhone);

        // A request from an admin page that does not know the field yet.
        var older = System.Text.Json.JsonSerializer.Deserialize<SaveCouponRequest>(
            """{"code":"X1","discountType":"Percent","discountValue":10,"minOrderValue":0,"isActive":true}""",
            System.Text.Json.JsonSerializerOptions.Web)!;
        Assert.False(older.OncePerPhone);
    }

    [SkippableFact]
    public async Task A_listed_code_is_offered_until_placed_orders_use_it_up()
    {
        var (id, code) = await NewCouponAsync(total: 1);
        await new CouponAdminRepository(fixture.Db).UpdateAsync(id, new SaveCouponRequest(
            code, null, "Percent", 10m, null, 0m, 1, null, null, null, true, false, IsListed: true));
        var coupons = new CouponRepository(fixture.Db);

        Assert.Contains(await coupons.ListOfferedAsync(DateTime.UtcNow), c => c.Code == code);
        await StartAndPayAsync(code, "a@example.com", PhoneA);
        Assert.DoesNotContain(await coupons.ListOfferedAsync(DateTime.UtcNow), c => c.Code == code);
    }
}
