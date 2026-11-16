namespace Tesu.Application.Contracts;

/// <summary>Naya product banane ke liye. Slug URL mein jaata hai.</summary>
public sealed record CreateProductRequest
{
    public required string Slug { get; init; }
    public required string Name { get; init; }
    public required string ShortName { get; init; }
    public string? ShortDescription { get; init; }
    public IReadOnlyList<string> Description { get; init; } = [];
    public string? Size { get; init; }
    public decimal UnitPrice { get; init; }
    public decimal? CompareAtPrice { get; init; }
    public string HsnCode { get; init; } = "0409";
    public decimal GstRatePercent { get; init; } = 5m;
    public bool IsActive { get; init; } = true;
    public int SortOrder { get; init; }
    public string? SeoTitle { get; init; }
    public string? SeoDescription { get; init; }

    /// <summary>Opening stock. Chhod do to 0 — matlab "Sold out" jab tak bharo na.</summary>
    public int OpeningStock { get; init; }
}

/// <summary>
/// Product update. Har field optional — jo bheja gaya sirf wahi badalta hai,
/// taaki do admin ek saath alag-alag field edit karein to ek doosre ka kaam
/// na mitayein.
/// </summary>
public sealed record UpdateProductRequest
{
    public string? Name { get; init; }
    public string? ShortName { get; init; }
    public string? ShortDescription { get; init; }
    public IReadOnlyList<string>? Description { get; init; }
    public string? Size { get; init; }
    public decimal? UnitPrice { get; init; }
    public decimal? CompareAtPrice { get; init; }
    public string? HsnCode { get; init; }
    public decimal? GstRatePercent { get; init; }
    public bool? IsActive { get; init; }
    public int? SortOrder { get; init; }
    public string? SeoTitle { get; init; }
    public string? SeoDescription { get; init; }
}

/// <summary>Stock ko seedha set karna (adjust nahi) — stock count ke baad.</summary>
public sealed record SetInventoryRequest
{
    /// <summary>Ginti ke baad ka asli number. Null = mat chhedo.</summary>
    public int? OnHand { get; init; }
    public int? LowStockThreshold { get; init; }
    /// <summary>Isse neeche hone par site pe "Only N available" dikhega.</summary>
    public int? ShowStockCountBelow { get; init; }
    /// <summary>true = stock 0 hone par bhi bikta rahe (made to order).</summary>
    public bool? AllowBackorder { get; init; }
    public string? Note { get; init; }
}

public sealed record AdminProductRow
{
    public int ProductId { get; init; }
    public required string Slug { get; init; }
    public required string Name { get; init; }
    public required string ShortName { get; init; }
    public string? Size { get; init; }
    public decimal UnitPrice { get; init; }
    public decimal? CompareAtPrice { get; init; }
    public required string HsnCode { get; init; }
    public decimal GstRatePercent { get; init; }
    public bool IsActive { get; init; }
    public int SortOrder { get; init; }

    public int OnHand { get; init; }
    public int Reserved { get; init; }
    public int Available { get; init; }
    public int LowStockThreshold { get; init; }
    public int? ShowStockCountBelow { get; init; }
    public bool AllowBackorder { get; init; }

    public string? PrimaryImageUrl { get; init; }
    public DateTime UpdatedAt { get; init; }

    /// <summary>Restock ka signal: stock threshold se neeche gir gaya.</summary>
    public bool IsLowStock => !AllowBackorder && Available <= LowStockThreshold;
    public bool IsSoldOut => !AllowBackorder && Available <= 0;
}

/// <summary>Ek product ne kaisa perform kiya — Shopify ke product report jaisa.</summary>
public sealed record ProductPerformanceRow
{
    public int? ProductId { get; init; }
    public int? BundleId { get; init; }
    public required string Sku { get; init; }
    public required string Name { get; init; }

    /// <summary>Kitni baar product page khula</summary>
    public int Views { get; init; }
    /// <summary>Kitne ALAG logon ne dekha (session ke hisaab se)</summary>
    public int UniqueViewers { get; init; }
    /// <summary>Kitni baar cart mein daala gaya</summary>
    public int AddToCarts { get; init; }
    /// <summary>Kitne ALAG logon ne cart mein daala — "kitne logon ne add kiya"</summary>
    public int UniqueAdders { get; init; }
    /// <summary>Kitne units bike</summary>
    public int UnitsSold { get; init; }
    public decimal Revenue { get; init; }

    /// <summary>Dekhne walon mein se kitno ne cart mein daala, percent mein</summary>
    public decimal ViewToCartRate =>
        UniqueViewers == 0 ? 0 : Math.Round(UniqueAdders * 100m / UniqueViewers, 1);

    /// <summary>Cart mein daalne walon mein se kitno ne khareeda</summary>
    public decimal CartToPurchaseRate =>
        AddToCarts == 0 ? 0 : Math.Round(UnitsSold * 100m / AddToCarts, 1);
}

/// <summary>Storefront se aane wala event.</summary>
public sealed record TrackEventRequest
{
    public required string EventType { get; init; }
    public string? Slug { get; init; }
    public string? BundleKey { get; init; }
    public int? Qty { get; init; }
    /// <summary>Browser ka anonymous id. Client banata hai, cookie/localStorage mein rakhta hai.</summary>
    public Guid SessionId { get; init; }
}
