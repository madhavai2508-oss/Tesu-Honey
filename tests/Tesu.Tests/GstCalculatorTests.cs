using Tesu.Domain.Pricing;

namespace Tesu.Tests;

public class GstCalculatorTests
{
    [Fact]
    public void Extracts_tax_from_an_inclusive_price()
    {
        // A jar is 800 on the shelf. GST is inside that, not added to it:
        // 800 / 1.05 = 761.90 taxable, leaving 38.10 of tax.
        var result = GstCalculator.FromInclusive(800m, 5m, isInterState: false);

        Assert.Equal(761.90m, result.TaxableValue);
        Assert.Equal(38.10m, result.TotalTax);
        Assert.Equal(800m, result.TaxableValue + result.TotalTax);
    }

    [Fact]
    public void Intra_state_splits_into_equal_cgst_and_sgst()
    {
        var result = GstCalculator.FromInclusive(800m, 5m, isInterState: false);

        Assert.Equal(19.05m, result.CgstAmount);
        Assert.Equal(19.05m, result.SgstAmount);
        Assert.Equal(0m, result.IgstAmount);
    }

    [Fact]
    public void Inter_state_puts_the_whole_tax_under_igst()
    {
        var result = GstCalculator.FromInclusive(800m, 5m, isInterState: true);

        Assert.Equal(38.10m, result.IgstAmount);
        Assert.Equal(0m, result.CgstAmount);
        Assert.Equal(0m, result.SgstAmount);
    }

    [Fact]
    public void Odd_paise_still_reconcile_exactly()
    {
        // A two-jar gift box: 1600 inclusive leaves 76.19 of tax, which does not
        // halve cleanly. Rounding each half independently would give 38.10 + 38.10 =
        // 76.20 and put the invoice a paisa over what was charged.
        var result = GstCalculator.FromInclusive(1600m, 5m, isInterState: false);

        Assert.Equal(1523.81m, result.TaxableValue);
        Assert.Equal(76.19m, result.TotalTax);
        Assert.Equal(76.19m, result.CgstAmount + result.SgstAmount);
        Assert.Equal(1600m, result.TaxableValue + result.TotalTax);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(37)]
    [InlineData(99)]
    [InlineData(250)]
    [InlineData(800)]
    [InlineData(1600)]
    [InlineData(2399)]
    [InlineData(12345)]
    public void Taxable_plus_tax_always_equals_the_price_charged(decimal amount)
    {
        // The invariant that matters: whatever we report to the tax office must add
        // back up to what the customer actually paid, for every amount.
        var intra = GstCalculator.FromInclusive(amount, 5m, isInterState: false);
        var inter = GstCalculator.FromInclusive(amount, 5m, isInterState: true);

        Assert.Equal(amount, intra.TaxableValue + intra.TotalTax);
        Assert.Equal(amount, inter.TaxableValue + inter.TotalTax);
        Assert.Equal(intra.CgstAmount + intra.SgstAmount, intra.TotalTax);
    }

    [Fact]
    public void Nil_rated_goods_carry_no_tax()
    {
        var result = GstCalculator.FromInclusive(500m, 0m, isInterState: false);

        Assert.Equal(500m, result.TaxableValue);
        Assert.Equal(0m, result.TotalTax);
    }

    [Theory]
    [InlineData("23", "23", false)]   // Indore to Indore — same state
    [InlineData("23", "27", true)]    // Madhya Pradesh to Maharashtra
    [InlineData("23", "07", true)]    // Madhya Pradesh to Delhi
    public void Place_of_supply_decides_the_tax_regime(string seller, string shipTo, bool expected) =>
        Assert.Equal(expected, GstCalculator.IsInterState(seller, shipTo));
}
