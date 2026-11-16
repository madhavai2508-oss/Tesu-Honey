namespace Tesu.Domain.Pricing;

/// <summary>
/// The GST split for one amount.
/// </summary>
/// <param name="InclusiveAmount">What the customer pays, tax included.</param>
/// <param name="TaxableValue">The pre-tax value that goes on the invoice.</param>
public readonly record struct GstBreakup(
    decimal InclusiveAmount,
    decimal TaxableValue,
    decimal CgstAmount,
    decimal SgstAmount,
    decimal IgstAmount)
{
    public decimal TotalTax => CgstAmount + SgstAmount + IgstAmount;

    public static GstBreakup Zero => new(0m, 0m, 0m, 0m, 0m);

    public static GstBreakup operator +(GstBreakup a, GstBreakup b) => new(
        a.InclusiveAmount + b.InclusiveAmount,
        a.TaxableValue + b.TaxableValue,
        a.CgstAmount + b.CgstAmount,
        a.SgstAmount + b.SgstAmount,
        a.IgstAmount + b.IgstAmount);
}

/// <summary>
/// Back-calculates GST out of a tax-inclusive price.
///
/// Tesu quotes tax-inclusive prices — a jar is ₹800 on the shelf and ₹800 at
/// checkout — so tax is extracted from that number, never added on top:
///
///     taxable = inclusive / (1 + rate/100)
///     tax     = inclusive - taxable
///
/// Which heads the tax lands under depends on place of supply. Seller is in Madhya
/// Pradesh: shipping within MP is intra-state (CGST + SGST, half each), anywhere
/// else is inter-state (IGST, full amount).
/// </summary>
public static class GstCalculator
{
    /// <summary>
    /// Rupee amounts round to 2 decimals, half away from zero — the convention used
    /// for Indian tax invoices. Banker's rounding (.NET's default) would round
    /// 19.045 down to 19.04 and put the invoice a paisa out.
    /// </summary>
    public static decimal Round(decimal value) => Math.Round(value, 2, MidpointRounding.AwayFromZero);

    public static GstBreakup FromInclusive(decimal inclusiveAmount, decimal ratePercent, bool isInterState)
    {
        if (inclusiveAmount <= 0m || ratePercent <= 0m)
        {
            // Nil-rated or zero-value line: it still has a taxable value, just no tax.
            return new GstBreakup(inclusiveAmount, Round(inclusiveAmount), 0m, 0m, 0m);
        }

        var taxable = Round(inclusiveAmount / (1m + ratePercent / 100m));

        // Derive tax by subtraction rather than computing it independently, so
        // taxable + tax always reconciles exactly to what the customer was charged.
        var tax = Round(inclusiveAmount - taxable);

        if (isInterState)
        {
            return new GstBreakup(inclusiveAmount, taxable, 0m, 0m, tax);
        }

        // Split the tax in half. The second half is the remainder, not another
        // rounded division — otherwise an odd paisa makes CGST + SGST miss the total.
        var cgst = Round(tax / 2m);
        var sgst = Round(tax - cgst);

        return new GstBreakup(inclusiveAmount, taxable, cgst, sgst, 0m);
    }

    /// <summary>
    /// True when the supply crosses a state border, which switches the order from
    /// CGST + SGST to IGST.
    /// </summary>
    public static bool IsInterState(string sellerStateCode, string placeOfSupplyCode) =>
        !string.Equals(sellerStateCode?.Trim(), placeOfSupplyCode?.Trim(), StringComparison.OrdinalIgnoreCase);
}
