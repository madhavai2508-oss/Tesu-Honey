using Tesu.Domain.Pricing;
using Xunit;

namespace Tesu.Tests;

public class CouponRulesTests
{
    private static readonly DateTime Now = new(2026, 11, 14, 10, 0, 0, DateTimeKind.Utc);

    private static Coupon Make() => new()
    {
        CouponId = 1, Code = "SAVE10", DiscountType = CouponDiscountType.Percent, DiscountValue = 10m, IsActive = true
    };

    [Fact]
    public void Percent_discount_is_applied_to_the_goods()
    {
        var o = CouponRules.Evaluate(Make(), 1000m, Now);
        Assert.True(o.Applied);
        Assert.Equal(100m, o.DiscountAmount);
    }

    [Fact]
    public void Percent_discount_respects_the_cap()
    {
        var o = CouponRules.Evaluate(Make() with { DiscountValue = 50m, MaxDiscountAmount = 120m }, 1000m, Now);
        Assert.Equal(120m, o.DiscountAmount);
    }

    [Fact]
    public void First_order_only_code_is_refused_after_a_previous_order()
    {
        var c = Make() with { FirstOrderOnly = true };
        var o = CouponRules.Evaluate(c, 1000m, Now, priorOrders: 1);
        Assert.False(o.Applied);
        Assert.Equal("That code is for first orders only.", o.Rejection);
    }

    [Fact]
    public void First_order_only_code_works_for_a_new_customer()
    {
        var c = Make() with { FirstOrderOnly = true };
        Assert.True(CouponRules.Evaluate(c, 1000m, Now, priorOrders: 0).Applied);
    }

    [Fact]
    public void An_ordinary_code_ignores_order_history()
    {
        Assert.True(CouponRules.Evaluate(Make(), 1000m, Now, priorOrders: 5).Applied);
    }

    [Fact]
    public void Per_customer_limit_is_enforced()
    {
        var c = Make() with { MaxPerCustomer = 1 };
        Assert.False(CouponRules.Evaluate(c, 1000m, Now, timesUsedByThisCustomer: 1).Applied);
    }

    [Fact]
    public void Once_per_phone_is_enforced_only_when_the_coupon_asks_for_it()
    {
        var refused = CouponRules.Evaluate(Make() with { OncePerPhone = true }, 1000m, Now, usedByThisPhone: true);
        Assert.False(refused.Applied);
        Assert.Equal(CouponRules.PhoneAlreadyUsed, refused.Rejection);

        Assert.True(CouponRules.Evaluate(Make() with { OncePerPhone = true }, 1000m, Now).Applied);
        Assert.True(CouponRules.Evaluate(Make(), 1000m, Now, usedByThisPhone: true).Applied);
    }

    [Fact]
    public void Used_up_and_expired_codes_are_refused()
    {
        Assert.False(CouponRules.Evaluate(Make() with { MaxRedemptions = 5, RedemptionCount = 5 }, 1000m, Now).Applied);
        Assert.False(CouponRules.Evaluate(Make() with { EndsAt = Now.AddMinutes(-1) }, 1000m, Now).Applied);
        Assert.False(CouponRules.Evaluate(Make() with { StartsAt = Now.AddDays(1) }, 1000m, Now).Applied);
    }

    [Fact]
    public void Minimum_order_is_enforced()
    {
        var o = CouponRules.Evaluate(Make() with { MinOrderValue = 999m }, 500m, Now);
        Assert.False(o.Applied);
    }

    [Theory]
    [InlineData("SAVE10", "Percent", 10, true)]
    [InlineData("save-10", "percent", 10, true)]
    [InlineData("AB", "Percent", 10, false)]            // too short
    [InlineData("HAS SPACE", "Percent", 10, false)]
    [InlineData("SAVE10", "Percent", 0, false)]
    [InlineData("SAVE10", "Percent", 101, false)]
    [InlineData("FLAT50", "Flat", 50, true)]
    [InlineData("FLAT50", "Flat", 0, false)]
    [InlineData("SHIP", "FreeShipping", 0, true)]
    [InlineData("SHIP", "FreeShipping", 5, false)]
    [InlineData("SAVE10", "BuyOneGetOne", 10, false)]   // unknown type
    public void Definition_validation(string code, string type, decimal value, bool ok)
    {
        var errors = CouponRules.ValidateDefinition(code, type, value, null, 0m, null, null, null, null);
        Assert.Equal(ok, errors.Count == 0);
    }

    [Fact]
    public void A_cap_is_refused_on_a_flat_coupon_and_a_bad_window_is_refused()
    {
        Assert.Contains("maxDiscountAmount",
            CouponRules.ValidateDefinition("FLAT50", "Flat", 50m, 20m, 0m, null, null, null, null).Keys);
        Assert.Contains("endsAt",
            CouponRules.ValidateDefinition("SAVE10", "Percent", 10m, null, 0m, null, null, Now, Now.AddDays(-1)).Keys);
        Assert.Contains("maxRedemptions",
            CouponRules.ValidateDefinition("SAVE10", "Percent", 10m, null, 0m, 0, null, null, null).Keys);
    }
}
