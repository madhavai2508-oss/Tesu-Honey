namespace Tesu.Domain.Catalog;

/// <summary>
/// A honey. Prices are GST-inclusive rupees — the number shown on the storefront.
/// </summary>
public sealed class Product
{
    public int ProductId { get; init; }
    public required string Slug { get; init; }
    public required string Name { get; init; }
    public required string ShortName { get; init; }
    public string? ShortDescription { get; init; }

    /// <summary>Paragraphs shown on the product page. Stored as a JSON array.</summary>
    public IReadOnlyList<string> Description { get; init; } = [];

    public string? Size { get; init; }
    public decimal UnitPrice { get; init; }
    public decimal? CompareAtPrice { get; init; }

    public string HsnCode { get; init; } = "0409";
    public decimal GstRatePercent { get; init; } = 5m;

    public bool IsActive { get; init; }
    public int SortOrder { get; init; }

    public IReadOnlyList<ProductImage> Images { get; init; } = [];

    /// <summary>Units a customer can buy right now: on hand minus reserved.</summary>
    public int Available { get; init; }
    public bool AllowBackorder { get; init; }

    /// <summary>
    /// Below this, the storefront shows "Only N available". Set per product from
    /// admin — an expensive jar might create urgency at 3, a cheap one at 20.
    /// Was a hardcoded 10 in the API before.
    /// </summary>
    public int ShowStockCountBelow { get; init; } = 10;

    /// <summary>
    /// The count to display, or null to say nothing. Backorder products never
    /// show a count — the number is meaningless when you can always order more.
    /// </summary>
    public int? StockLeftToShow =>
        !AllowBackorder && Available > 0 && Available <= ShowStockCountBelow ? Available : null;

    /// <summary>
    /// Mirrors the storefront's <c>inStock</c> flag. Backorder-enabled products stay
    /// buyable at zero stock; everything else goes to "Sold out".
    /// </summary>
    public bool InStock => AllowBackorder || Available > 0;
}

public sealed class ProductImage
{
    public required string Role { get; init; }   // box | bottle | gallery
    public required string Url { get; init; }
    public string? AltText { get; init; }
    public int SortOrder { get; init; }
}
