namespace Tesu.Domain.Pricing;

public enum LineKind
{
    Product = 0,
    Bundle = 1
}

/// <summary>
/// Store rules that used to be code constants in the storefront's site.ts.
/// Loaded from dbo.Settings so they are admin-editable.
/// </summary>
/// <param name="FreeShippingAbove">Null means shipping is never free.</param>
/// <param name="ShippingSlabs">
/// Shipping by jar count, ascending. Null or empty falls back to the flat rate.
/// More jars than the last slab has no price: the order needs a quotation.
/// </param>
public sealed record PricingRules(
    decimal ShippingFlatRate,
    decimal? FreeShippingAbove,
    int MaxQtyPerProduct,
    int MaxQtyPerBundle,
    decimal ShippingGstRatePercent,
    string SellerStateCode,
    IReadOnlyList<ShippingSlab>? ShippingSlabs = null);

/// <summary>One thing being bought, already resolved against the catalog.</summary>
public sealed record PricedLineInput
{
    public required LineKind Kind { get; init; }
    public int? ProductId { get; init; }
    public int? BundleId { get; init; }
    public required string Sku { get; init; }
    public required string DisplayName { get; init; }
    public string? Size { get; init; }
    public string? ImageUrl { get; init; }
    public string? BundleContentsJson { get; init; }
    public required int Qty { get; init; }

    /// <summary>Jars in one unit: 1 for a jar, the box's jar count for a gift box.</summary>
    public int JarsPerUnit { get; init; } = 1;

    /// <summary>GST-inclusive price for one unit.</summary>
    public required decimal UnitPrice { get; init; }

    public required decimal GstRatePercent { get; init; }
    public string? HsnCode { get; init; }
}

public sealed record PricedLine
{
    public required PricedLineInput Input { get; init; }
    public required decimal LineTotal { get; init; }        // UnitPrice * Qty, GST-inclusive
    public required decimal LineDiscount { get; init; }     // this line's share of the order discount
    public required GstBreakup Gst { get; init; }           // computed on LineTotal - LineDiscount
}

public sealed record OrderTotals
{
    public required IReadOnlyList<PricedLine> Lines { get; init; }
    public required decimal Subtotal { get; init; }         // GST-inclusive, before discount
    public required decimal DiscountAmount { get; init; }
    public required decimal ShippingCharge { get; init; }
    public required decimal GrandTotal { get; init; }

    /// <summary>Jars in the order — what the shipping ladder is read against.</summary>
    public int JarCount { get; init; }

    /// <summary>
    /// More jars than the shipping ladder covers. Shipping cannot be priced, so
    /// the cart shows the order as "ask for a quotation" and checkout refuses it.
    /// </summary>
    public bool NeedsQuotation { get; init; }

    public required bool IsInterState { get; init; }
    public required string PlaceOfSupplyCode { get; init; }
    public required decimal TaxableValue { get; init; }
    public required decimal CgstAmount { get; init; }
    public required decimal SgstAmount { get; init; }
    public required decimal IgstAmount { get; init; }
    public decimal TotalTaxAmount => CgstAmount + SgstAmount + IgstAmount;

    /// <summary>Razorpay charges in paise, not rupees.</summary>
    public long GrandTotalInPaise => (long)Math.Round(GrandTotal * 100m, MidpointRounding.AwayFromZero);
}

/// <summary>
/// Works out what an order costs.
///
/// This is the port of the storefront's src/lib/order.ts and it keeps that file's
/// central rule: totals are ALWAYS computed here from catalog prices, never from
/// anything the client sent. A tampered browser can change what it asks for, but
/// not what it pays.
///
/// Added on top of the original: coupon discounts and the GST split.
/// </summary>
public static class OrderTotalsCalculator
{
    /// <summary>
    /// The least an order can be charged once anything is in the basket.
    ///
    /// A discount that took the bill to zero would leave nothing for a payment
    /// processor to process — no gateway accepts a charge of nothing, and an order
    /// that never touches one has no payment record, no reference to quote, and no
    /// route to a refund if it goes wrong.
    ///
    /// So a full-value coupon stops a rupee short. The customer pays ₹1, the
    /// payment is real, and every downstream part of the system — confirmation,
    /// invoice, refund — works exactly as it does for any other order.
    /// </summary>
    public const decimal MinimumChargeableTotal = 1m;

    /// <summary>
    /// Shipping: nothing on an empty cart, free above the threshold, then the jar
    /// count's slab — or the flat rate when no slabs are set.
    /// </summary>
    public static decimal ShippingFor(decimal amount, int jars, PricingRules rules)
    {
        if (amount <= 0m) return 0m;
        if (rules.FreeShippingAbove is { } threshold && amount >= threshold) return 0m;
        if (rules.ShippingSlabs is not { Count: > 0 } slabs) return rules.ShippingFlatRate;

        foreach (var slab in slabs)
        {
            if (jars <= slab.UpToJars) return slab.Charge;
        }

        return 0m; // past the last slab: NeedsQuotation, and checkout is refused
    }

    /// <summary>Whether this many jars is more than the shipping ladder prices.</summary>
    public static bool NeedsQuotation(int jars, PricingRules rules) =>
        rules.ShippingSlabs is { Count: > 0 } slabs && jars > slabs[^1].UpToJars;

    public static OrderTotals Calculate(
        IReadOnlyList<PricedLineInput> lines,
        PricingRules rules,
        string placeOfSupplyCode,
        decimal discountAmount = 0m,
        bool forceFreeShipping = false)
    {
        ArgumentNullException.ThrowIfNull(lines);
        ArgumentNullException.ThrowIfNull(rules);

        var isInterState = GstCalculator.IsInterState(rules.SellerStateCode, placeOfSupplyCode);

        var lineTotals = new decimal[lines.Count];
        var subtotal = 0m;
        for (var i = 0; i < lines.Count; i++)
        {
            lineTotals[i] = GstCalculator.Round(lines[i].UnitPrice * lines[i].Qty);
            subtotal += lineTotals[i];
        }

        /*
            No rounding. The goods total is exactly the sum of the shelf prices:
            a ₹150 jar is charged ₹150. (An earlier rule lifted every basket to
            the next rupee ending in 9; with prices like 150/250/350 that charged
            ₹159 for a ₹150 jar, so the price on the card was not the price paid.)
        */

        // A discount can never exceed the goods, and never turns into a payout.
        var discount = Math.Clamp(GstCalculator.Round(discountAmount), 0m, subtotal);

        /*
            And it always leaves the minimum charge behind.

            A hundred-percent coupon on ₹1,599 of honey takes ₹1,598 off, not
            ₹1,599. The rupee is what keeps this a payment rather than a gift with
            no record: it goes through the gateway, gets a reference, and can be
            refunded like anything else.
        */
        if (subtotal >= MinimumChargeableTotal && discount > subtotal - MinimumChargeableTotal)
        {
            discount = subtotal - MinimumChargeableTotal;
        }

        // Shipping is decided on what the customer actually pays for goods, so a
        // coupon that drops the order under the free-shipping threshold also drops
        // the free shipping. (No behaviour change from today — there are no coupons
        // yet — but it is the convention Indian D2C carts follow.)
        var netGoods = subtotal - discount;
        var jars = lines.Sum(l => l.Qty * l.JarsPerUnit);
        var shipping = forceFreeShipping ? 0m : ShippingFor(netGoods, jars, rules);

        var pricedLines = new List<PricedLine>(lines.Count);
        var totals = GstBreakup.Zero;

        // Apportion the discount across lines pro rata. GST has to be computed on
        // the DISCOUNTED value of each line, otherwise the tax reported to the
        // customer and the tax actually collected drift apart.
        var discountAssigned = 0m;
        for (var i = 0; i < lines.Count; i++)
        {
            var lineTotal = lineTotals[i];

            decimal lineDiscount;
            if (discount == 0m || subtotal == 0m)
            {
                lineDiscount = 0m;
            }
            else if (i == lines.Count - 1)
            {
                // Last line absorbs the rounding remainder so the parts sum exactly
                // to the discount granted.
                lineDiscount = discount - discountAssigned;
            }
            else
            {
                lineDiscount = GstCalculator.Round(discount * lineTotal / subtotal);
                discountAssigned += lineDiscount;
            }

            var net = lineTotal - lineDiscount;
            var gst = GstCalculator.FromInclusive(net, lines[i].GstRatePercent, isInterState);

            pricedLines.Add(new PricedLine
            {
                Input = lines[i],
                LineTotal = lineTotal,
                LineDiscount = lineDiscount,
                Gst = gst
            });

            totals += gst;
        }

        // Shipping is a composite supply: it carries GST at the same rate as the
        // goods it delivers, so it is taxed rather than added tax-free.
        if (shipping > 0m)
        {
            totals += GstCalculator.FromInclusive(shipping, rules.ShippingGstRatePercent, isInterState);
        }

        return new OrderTotals
        {
            Lines = pricedLines,
            Subtotal = subtotal,
            DiscountAmount = discount,
            ShippingCharge = shipping,
            GrandTotal = netGoods + shipping,
            JarCount = jars,
            NeedsQuotation = NeedsQuotation(jars, rules),
            IsInterState = isInterState,
            PlaceOfSupplyCode = placeOfSupplyCode,
            TaxableValue = GstCalculator.Round(totals.TaxableValue),
            CgstAmount = GstCalculator.Round(totals.CgstAmount),
            SgstAmount = GstCalculator.Round(totals.SgstAmount),
            IgstAmount = GstCalculator.Round(totals.IgstAmount)
        };
    }
}
