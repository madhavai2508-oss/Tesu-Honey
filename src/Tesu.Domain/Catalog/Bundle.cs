using Tesu.Domain.Pricing;

namespace Tesu.Domain.Catalog;

public enum BundlePricingMode
{
    /// <summary>Current storefront behaviour: the box costs what its jars cost.</summary>
    SumOfParts = 0,

    /// <summary>A fixed price regardless of member prices, for combo offers.</summary>
    Fixed = 1
}

/// <summary>
/// A gift box. <see cref="BundleKey"/> is the sorted-slug key the storefront already
/// builds in lib/gifting.ts ("acacia-tulsi"), so picking Tulsi then Acacia and
/// picking Acacia then Tulsi resolve to the same bundle.
/// </summary>
public sealed class Bundle
{
    public int BundleId { get; init; }
    public required string BundleKey { get; init; }
    public required string Name { get; init; }
    public string? ImageUrl { get; init; }

    public BundlePricingMode PricingMode { get; init; }
    public decimal? FixedPrice { get; init; }
    public decimal DiscountPercent { get; init; }

    public bool IsActive { get; init; }
    public IReadOnlyList<BundleItem> Items { get; init; } = [];

    /// <summary>
    /// Builds the canonical key for a set of slugs: lowercased, sorted, hyphen-joined.
    /// Must stay byte-identical to comboKey() in the storefront or the two will
    /// disagree about which bundle a customer selected.
    /// </summary>
    public static string BuildKey(IEnumerable<string> slugs) =>
        string.Join('-', slugs.Select(s => s.Trim().ToLowerInvariant())
                              .Where(s => s.Length > 0)
                              .Order(StringComparer.Ordinal));

    /// <summary>
    /// What one box costs.
    /// </summary>
    /// <remarks>
    /// This lives on the bundle itself because two callers need the same answer:
    /// the catalogue, which prints the price on the gift picker, and the cart,
    /// which charges it. They used to work it out separately, and had already
    /// drifted — the catalogue ignored <see cref="DiscountPercent"/> entirely, so a
    /// discounted box would have advertised one price and billed another.
    /// </remarks>
    public decimal UnitPrice()
    {
        // A fixed price is a figure someone typed in deliberately. It is returned
        // exactly as entered — no discount, no rounding, nothing overruling them.
        if (PricingMode == BundlePricingMode.Fixed && FixedPrice is { } fixedPrice)
        {
            return fixedPrice;
        }

        var sum = Items.Sum(i => i.UnitPrice * i.Qty);
        if (DiscountPercent > 0m)
        {
            sum -= sum * DiscountPercent / 100m;
        }

        return GstCalculator.Round(sum);
    }

}

public sealed class BundleItem
{
    public int ProductId { get; init; }
    public required string Slug { get; init; }
    public required string Name { get; init; }
    public required string ShortName { get; init; }
    public int Qty { get; init; }
    public decimal UnitPrice { get; init; }
    public decimal GstRatePercent { get; init; }
    public string? HsnCode { get; init; }
    public int Available { get; init; }
    public bool AllowBackorder { get; init; }
}
