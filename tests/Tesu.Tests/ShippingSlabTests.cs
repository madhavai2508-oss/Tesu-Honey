using Tesu.Domain.Pricing;

namespace Tesu.Tests;

/// <summary>
/// Shipping by jar count: 1-2 jars 149, 3 jars 199, 4-5 jars 249, 6-7 jars 349,
/// 8-10 jars 449, more than that a quotation.
/// </summary>
public class ShippingSlabTests
{
    private const string Ladder = "2=149,3=199,5=249,7=349,10=449";

    private static PricingRules Rules(decimal? freeAbove = null) => new(
        ShippingFlatRate: 99m,
        FreeShippingAbove: freeAbove,
        MaxQtyPerProduct: 10,
        MaxQtyPerBundle: 10,
        ShippingGstRatePercent: 5m,
        SellerStateCode: "23",
        ShippingSlabs: Parse(Ladder));

    private static IReadOnlyList<ShippingSlab> Parse(string text)
    {
        Assert.True(ShippingSlab.TryParse(text, out var slabs, out var error), error);
        return slabs;
    }

    private static PricedLineInput Jars(int qty, int jarsPerUnit = 1, decimal price = 150m) => new()
    {
        Kind = jarsPerUnit == 1 ? LineKind.Product : LineKind.Bundle,
        Sku = "tulsi",
        DisplayName = "Tulsi Honey",
        Qty = qty,
        JarsPerUnit = jarsPerUnit,
        UnitPrice = price,
        GstRatePercent = 5m
    };

    [Theory]
    [InlineData(1, 149)]
    [InlineData(2, 149)]
    [InlineData(3, 199)]
    [InlineData(4, 249)]
    [InlineData(5, 249)]
    [InlineData(6, 349)]
    [InlineData(7, 349)]
    [InlineData(8, 449)]
    [InlineData(10, 449)]
    public void Shipping_follows_the_jar_count(int jars, int expected)
    {
        var totals = OrderTotalsCalculator.Calculate([Jars(jars)], Rules(), "23");

        Assert.Equal(expected, totals.ShippingCharge);
        Assert.Equal(jars, totals.JarCount);
        Assert.False(totals.NeedsQuotation);
    }

    [Fact]
    public void More_jars_than_the_ladder_needs_a_quotation()
    {
        var totals = OrderTotalsCalculator.Calculate([Jars(11)], Rules(), "23");

        Assert.True(totals.NeedsQuotation);
        Assert.Equal(0m, totals.ShippingCharge);
    }

    [Fact]
    public void Jars_are_counted_across_lines_and_inside_gift_boxes()
    {
        // 2 loose jars + 2 four-jar gift boxes = 10 jars, still priced; one more is not.
        var ten = OrderTotalsCalculator.Calculate([Jars(2), Jars(2, jarsPerUnit: 4)], Rules(), "23");
        var eleven = OrderTotalsCalculator.Calculate([Jars(3), Jars(2, jarsPerUnit: 4)], Rules(), "23");

        Assert.Equal(10, ten.JarCount);
        Assert.Equal(449m, ten.ShippingCharge);
        Assert.True(eleven.NeedsQuotation);
    }

    [Fact]
    public void Size_does_not_change_the_jar_count()
    {
        var small = OrderTotalsCalculator.Calculate([Jars(3, price: 150m)], Rules(), "23");
        var large = OrderTotalsCalculator.Calculate([Jars(3, price: 390m)], Rules(), "23");

        Assert.Equal(small.ShippingCharge, large.ShippingCharge);
    }

    [Fact]
    public void The_free_shipping_threshold_still_wins_when_it_is_set()
    {
        // 5 x 390 = 1950, over 1500
        var totals = OrderTotalsCalculator.Calculate([Jars(5, price: 390m)], Rules(freeAbove: 1500m), "23");

        Assert.Equal(0m, totals.ShippingCharge);
    }

    [Fact]
    public void Without_slabs_the_flat_rate_applies()
    {
        var flat = Rules() with { ShippingSlabs = null };
        var totals = OrderTotalsCalculator.Calculate([Jars(8)], flat, "23");

        Assert.Equal(99m, totals.ShippingCharge);
        Assert.False(totals.NeedsQuotation);
    }

    [Fact]
    public void Shipping_is_taxed_as_part_of_the_total()
    {
        // 1 x 150 + 149 shipping, both GST-inclusive at 5%
        var totals = OrderTotalsCalculator.Calculate([Jars(1)], Rules(), "23");

        Assert.Equal(299m, totals.GrandTotal);
        Assert.Equal(284.76m, totals.TaxableValue);
    }

    [Fact]
    public void Parser_reads_the_shipped_ladder()
    {
        var slabs = Parse(Ladder);

        Assert.Equal(5, slabs.Count);
        Assert.Equal(new ShippingSlab(10, 449m), slabs[^1]);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Empty_text_switches_slabs_off(string text)
    {
        Assert.Empty(Parse(text));
    }

    [Theory]
    [InlineData("2-149")]          // wrong separator
    [InlineData("two=149")]        // not a number
    [InlineData("0=149")]          // no jars
    [InlineData("2=abc")]          // no charge
    [InlineData("3=199,2=149")]    // not ascending
    [InlineData("2=149,2=199")]    // repeated
    public void Parser_rejects_a_broken_ladder(string text)
    {
        Assert.False(ShippingSlab.TryParse(text, out _, out var error));
        Assert.False(string.IsNullOrEmpty(error));
    }
}
