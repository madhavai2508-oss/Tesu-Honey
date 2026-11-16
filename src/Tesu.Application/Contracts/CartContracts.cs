using Tesu.Domain.Pricing;

namespace Tesu.Application.Contracts;

public sealed record CartRecord
{
    public long CartId { get; init; }
    public Guid CartToken { get; init; }
    public long? CustomerId { get; init; }
    public string? CouponCode { get; init; }
    public DateTime? ReservedUntil { get; init; }
    public IReadOnlyList<CartLineRecord> Lines { get; init; } = [];
}

public sealed record CartLineRecord
{
    public long CartLineId { get; init; }
    public int? ProductId { get; init; }
    public int? BundleId { get; init; }
    public int Qty { get; init; }
}

/// <summary>
/// A cart line as the client sends it. Mirrors the storefront's CartLine union in
/// src/lib/cart-types.ts: either a product slug, or the slugs inside a gift box.
/// </summary>
public sealed record CartLineInput
{
    /// <summary>"product" or "gift".</summary>
    public string Kind { get; init; } = "product";
    public string? Slug { get; init; }
    public IReadOnlyList<string>? Slugs { get; init; }
    public int Qty { get; init; } = 1;
}

/// <summary>
/// A priced cart, ready for the storefront to render. Everything here is computed
/// server-side; nothing echoes a price the client supplied.
/// </summary>
public sealed record CartView
{
    public Guid CartToken { get; init; }
    public required IReadOnlyList<CartViewLine> Lines { get; init; }
    public decimal Subtotal { get; init; }
    public decimal DiscountAmount { get; init; }
    public decimal ShippingCharge { get; init; }
    public decimal Total { get; init; }
    /// <summary>The code in force, once accepted. Null when none applies.</summary>
    public string? CouponCode { get; init; }
    public string? CouponDescription { get; init; }

    /// <summary>
    /// Why the code offered was not applied, in words the shopper can act on.
    ///
    /// Deliberately not one of <see cref="Notices"/>. Those describe changes the
    /// server made to the cart itself and the storefront keeps them on screen
    /// until the page is left — right for "Tulsi sold out and was removed", wrong
    /// for a promo code, where the customer's very next act is usually to type a
    /// different one. A rejection has to disappear the moment it stops being true.
    /// </summary>
    public string? CouponRejection { get; init; }
    public int ItemCount { get; init; }

    /// <summary>
    /// Lines dropped or trimmed while repricing — sold out, deactivated, or over the
    /// per-order limit. The storefront shows these so a cart never silently changes
    /// under the customer.
    /// </summary>
    public IReadOnlyList<string> Notices { get; init; } = [];
}

public sealed record CartViewLine
{
    public required string LineId { get; init; }     // "p:tulsi" / "g:acacia-tulsi", as the storefront expects
    public required string Kind { get; init; }        // "product" | "gift"
    public string? Slug { get; init; }
    public IReadOnlyList<string>? Slugs { get; init; }
    public required string Title { get; init; }
    public string? Subtitle { get; init; }
    public string? ImageUrl { get; init; }
    public string? Href { get; init; }
    public int Qty { get; init; }
    public int MaxQty { get; init; }
    public decimal UnitPrice { get; init; }
    public decimal LineTotal { get; init; }
}

public sealed record PagedResult<T>
{
    public required IReadOnlyList<T> Items { get; init; }
    public int Page { get; init; }
    public int PageSize { get; init; }
    public int TotalCount { get; init; }
    public int TotalPages => PageSize <= 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
}
