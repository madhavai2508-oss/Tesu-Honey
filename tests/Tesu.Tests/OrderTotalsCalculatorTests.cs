using Tesu.Domain.Pricing;

namespace Tesu.Tests;

/// <summary>
/// Guards the rules ported from the storefront's src/lib/order.ts. If any of these
/// change, the cart page, the checkout summary and the amount charged stop agreeing.
/// </summary>
public class OrderTotalsCalculatorTests
{
    // The values the storefront ships with today: 99 flat, free above 1500.
    private static readonly PricingRules Rules = new(
        ShippingFlatRate: 99m,
        FreeShippingAbove: 1500m,
        MaxQtyPerProduct: 10,
        MaxQtyPerBundle: 10,
        ShippingGstRatePercent: 5m,
        SellerStateCode: "23");

    private static PricedLineInput Jar(int qty = 1, decimal price = 399m) => new()
    {
        Kind = LineKind.Product,
        ProductId = 1,
        Sku = "tulsi",
        DisplayName = "Tulsi Honey",
        Qty = qty,
        UnitPrice = price,
        GstRatePercent = 5m,
        HsnCode = "0409"
    };

    [Fact]
    public void Empty_cart_is_charged_nothing()
    {
        var totals = OrderTotalsCalculator.Calculate([], Rules, "23");

        Assert.Equal(0m, totals.Subtotal);
        Assert.Equal(0m, totals.ShippingCharge);
        Assert.Equal(0m, totals.GrandTotal);
    }

    [Fact]
    public void One_jar_pays_flat_shipping()
    {
        var totals = OrderTotalsCalculator.Calculate([Jar()], Rules, "23");

        Assert.Equal(399m, totals.Subtotal);
        Assert.Equal(99m, totals.ShippingCharge);
        Assert.Equal(498m, totals.GrandTotal);
    }

    [Fact]
    public void Four_jars_clear_the_free_shipping_threshold()
    {
        var totals = OrderTotalsCalculator.Calculate([Jar(qty: 4)], Rules, "23");

        // 4 x 399 = 1596, over 1500.
        Assert.Equal(1596m, totals.Subtotal);
        Assert.Equal(0m, totals.ShippingCharge);
        Assert.Equal(1596m, totals.GrandTotal);
    }

    /* ── No rounding ─────────────────────────────────────────────────────
       The customer pays exactly the shelf price. A ₹150 jar is ₹150, not ₹159. */

    [Theory]
    [InlineData(1, 150, 150)]
    [InlineData(2, 150, 300)]
    [InlineData(2, 350, 700)]
    [InlineData(3, 250, 750)]
    public void Goods_are_charged_exactly_the_shelf_price(int qty, decimal price, decimal expected)
    {
        var totals = OrderTotalsCalculator.Calculate([Jar(qty: qty, price: price)], Rules, "23");

        Assert.Equal(expected, totals.Subtotal);
    }

    [Fact]
    public void The_lines_sum_to_the_subtotal()
    {
        var lines = new List<PricedLineInput>
        {
            Jar(qty: 1, price: 150m),
            Jar(qty: 1, price: 350m) with { Sku = "acacia", ProductId = 2 }
        };

        var totals = OrderTotalsCalculator.Calculate(lines, Rules, "23");

        Assert.Equal(500m, totals.Subtotal);
        Assert.Equal(totals.Subtotal, totals.Lines.Sum(l => l.LineTotal));
        Assert.Equal(totals.GrandTotal, totals.TaxableValue + totals.TotalTaxAmount);
    }

    [Fact]
    public void Shipping_is_added_after_the_goods()
    {
        var totals = OrderTotalsCalculator.Calculate([Jar(qty: 2)], Rules, "23");

        // 798 goods + 99 shipping = 897.
        Assert.Equal(798m, totals.Subtotal);
        Assert.Equal(99m, totals.ShippingCharge);
        Assert.Equal(897m, totals.GrandTotal);
    }

    [Fact]
    public void Shipping_is_free_exactly_at_the_threshold()
    {
        // The storefront uses >=, so an order landing on 1500 ships free.
        var totals = OrderTotalsCalculator.Calculate([Jar(price: 1500m)], Rules, "23");

        Assert.Equal(0m, totals.ShippingCharge);
    }

    [Fact]
    public void A_null_threshold_means_shipping_is_never_free()
    {
        var noFreeShipping = Rules with { FreeShippingAbove = null };
        var totals = OrderTotalsCalculator.Calculate([Jar(price: 5000m)], noFreeShipping, "23");

        Assert.Equal(99m, totals.ShippingCharge);
    }

    [Fact]
    public void Shipping_carries_gst_as_a_composite_supply()
    {
        // 399 goods + 99 shipping, both at 5%. Shipping is not tax-free.
        var totals = OrderTotalsCalculator.Calculate([Jar()], Rules, "23");

        var goodsOnly = GstCalculator.FromInclusive(399m, 5m, false);
        Assert.True(totals.TotalTaxAmount > goodsOnly.TotalTax);
        Assert.Equal(totals.GrandTotal, totals.TaxableValue + totals.TotalTaxAmount);
    }

    [Fact]
    public void Shipping_to_another_state_switches_to_igst()
    {
        var totals = OrderTotalsCalculator.Calculate([Jar()], Rules, "27");

        Assert.True(totals.IsInterState);
        Assert.True(totals.IgstAmount > 0m);
        Assert.Equal(0m, totals.CgstAmount);
        Assert.Equal(0m, totals.SgstAmount);
    }

    [Fact]
    public void Discount_is_apportioned_across_lines_without_losing_a_paisa()
    {
        var lines = new List<PricedLineInput>
        {
            Jar(qty: 1, price: 799m),
            Jar(qty: 1, price: 749m) with { Sku = "acacia", ProductId = 2 },
            Jar(qty: 1, price: 619m) with { Sku = "barseem", ProductId = 3 }
        };

        // 2167 less 100 does not divide evenly by line, so the remainder has to
        // land somewhere rather than being rounded away.
        var totals = OrderTotalsCalculator.Calculate(lines, Rules, "23", discountAmount: 100m);

        Assert.Equal(100m, totals.Lines.Sum(l => l.LineDiscount));
        Assert.Equal(100m, totals.DiscountAmount);
        Assert.Equal(2067m, totals.GrandTotal);   // free shipping: still above 1500
    }

    [Fact]
    public void Gst_is_computed_after_the_discount_not_before()
    {
        var withoutDiscount = OrderTotalsCalculator.Calculate([Jar(qty: 2)], Rules, "23");
        var withDiscount = OrderTotalsCalculator.Calculate([Jar(qty: 2)], Rules, "23", discountAmount: 200m);

        // Charging less must mean collecting less tax, or the books do not balance.
        Assert.True(withDiscount.TotalTaxAmount < withoutDiscount.TotalTaxAmount);
        Assert.Equal(withDiscount.GrandTotal, withDiscount.TaxableValue + withDiscount.TotalTaxAmount);
    }

    [Fact]
    public void A_discount_cannot_exceed_the_goods_and_always_leaves_the_minimum_charge()
    {
        var totals = OrderTotalsCalculator.Calculate([Jar()], Rules, "23", discountAmount: 5000m);

        // Clamped to the goods, then trimmed by the minimum charge: a discount
        // never becomes a payout, and never takes the bill to nothing.
        Assert.Equal(398m, totals.DiscountAmount);

        // Shipping is NOT waived by the discount on its own. It used to fall away
        // here only because the goods hit exactly zero; now a rupee remains, and
        // delivery is still owed. Waiving it is the coupon's call, made in
        // CouponRules and passed in as forceFreeShipping — see the next test.
        Assert.Equal(99m, totals.ShippingCharge);
        Assert.Equal(100m, totals.GrandTotal);
    }

    [Fact]
    public void The_minimum_charge_keeps_a_full_value_coupon_payable()
    {
        // A rupee is what makes this a payment rather than a gift with no record:
        // it reaches the gateway, gets a reference, and can be refunded.
        // How a full-value coupon actually arrives: everything off the goods, and
        // delivery waived by the coupon itself.
        var totals = OrderTotalsCalculator.Calculate(
            [Jar(qty: 4)], Rules, "23", discountAmount: 9999m, forceFreeShipping: true);

        Assert.Equal(1m, totals.GrandTotal);
        Assert.True(totals.GrandTotalInPaise >= 100L, "Razorpay will not accept less than 100 paise.");

        // And the tax still reconciles against what is actually charged.
        Assert.Equal(totals.GrandTotal, totals.TaxableValue + totals.TotalTaxAmount);
    }

    [Fact]
    public void Razorpay_amount_is_converted_to_whole_paise()
    {
        var totals = OrderTotalsCalculator.Calculate([Jar()], Rules, "23");

        // 399 goods + 99 shipping
        Assert.Equal(49800L, totals.GrandTotalInPaise);
    }
}
