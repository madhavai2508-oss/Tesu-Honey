using System.Text.Json;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Catalog;
using Tesu.Domain.Pricing;

namespace Tesu.Application.Services;

/// <summary>
/// Turns raw cart lines into priced ones.
///
/// This is the server-side port of normalizeLines() and calculateTotals() from the
/// storefront's cart-types.ts / order.ts. The rule those files exist to enforce is
/// carried over intact: <b>the client tells us what it wants, never what it costs</b>.
/// Prices, stock and quantity limits are all re-read from the catalog here.
/// </summary>
public sealed class CartPricingService(
    ICatalogRepository catalog,
    ISettingsRepository settings,
    ICouponRepository? coupons = null,
    TimeProvider? clock = null)
{
    private readonly ICatalogRepository _catalog = catalog;
    private readonly ISettingsRepository _settings = settings;

    /* Optional so the pricing service can still be built without a coupon store —
       the tests do exactly that, and a cart with no code needs neither. */
    private readonly ICouponRepository? _coupons = coupons;
    private readonly TimeProvider _clock = clock ?? TimeProvider.System;

    /// <summary>Gift boxes show as one line, titled like the storefront's gifting.cartLabel.</summary>
    private const string GiftBoxLabel = "Gift Box";

    public Task<ResolvedCart> ResolveAsync(
        IReadOnlyList<CartLineInput> input,
        string placeOfSupplyCode,
        CancellationToken ct = default) =>
        ResolveAsync(input, placeOfSupplyCode, null, null, null, null, ct);

    public async Task<ResolvedCart> ResolveAsync(
        IReadOnlyList<CartLineInput> input,
        string placeOfSupplyCode,
        string? couponCode,
        string? email,
        string? phone,
        long? customerId,
        CancellationToken ct = default)
    {
        var rules = await _settings.GetPricingRulesAsync(ct);
        var products = await _catalog.GetProductsAsync(ct: ct);
        var bundles = await _catalog.GetBundlesAsync(ct: ct);

        var bySlug = products.ToDictionary(p => p.Slug, StringComparer.OrdinalIgnoreCase);
        var byKey = bundles.ToDictionary(b => b.BundleKey, StringComparer.OrdinalIgnoreCase);

        var notices = new List<string>();

        // Merge first, clamp second — exactly the order normalizeLines() uses. Two
        // lines of 6 and 6 must become one line of 10, not one of 12.
        var merged = new Dictionary<string, MergedLine>(StringComparer.Ordinal);

        foreach (var raw in input)
        {
            var qty = raw.Qty;
            if (qty < 1) continue;

            if (string.Equals(raw.Kind, "product", StringComparison.OrdinalIgnoreCase))
            {
                if (string.IsNullOrWhiteSpace(raw.Slug)) continue;

                if (!bySlug.TryGetValue(raw.Slug, out var product) || !product.IsActive)
                {
                    notices.Add($"{raw.Slug} is no longer available and was removed.");
                    continue;
                }

                if (!product.InStock)
                {
                    notices.Add($"{product.Name} is sold out and was removed.");
                    continue;
                }

                Accumulate(merged, $"p:{product.Slug}", new MergedLine(LineKind.Product, product, null, 0), qty);
                continue;
            }

            if (string.Equals(raw.Kind, "gift", StringComparison.OrdinalIgnoreCase))
            {
                var slugs = raw.Slugs?.Where(s => !string.IsNullOrWhiteSpace(s)).ToList() ?? [];
                if (slugs.Count == 0) continue;

                var key = Bundle.BuildKey(slugs);
                if (!byKey.TryGetValue(key, out var bundle) || !bundle.IsActive)
                {
                    notices.Add("That gift box combination is no longer available and was removed.");
                    continue;
                }

                // A box is only sellable if every jar inside it is.
                var soldOut = bundle.Items.FirstOrDefault(i => !i.AllowBackorder && i.Available <= 0);
                if (soldOut is not null)
                {
                    notices.Add($"The gift box with {soldOut.ShortName} is sold out and was removed.");
                    continue;
                }

                Accumulate(merged, $"g:{bundle.BundleKey}", new MergedLine(LineKind.Bundle, null, bundle, 0), qty);
            }
        }

        var priced = new List<PricedLineInput>();
        var viewLines = new List<CartViewLine>();

        foreach (var (lineId, line) in merged)
        {
            var max = line.Kind == LineKind.Product ? rules.MaxQtyPerProduct : rules.MaxQtyPerBundle;
            var qty = Math.Min(line.Qty, max);

            if (qty < line.Qty)
            {
                var name = line.Product?.Name ?? GiftBoxLabel;
                notices.Add($"You can order at most {max} of {name} in one order.");
            }

            if (line.Kind == LineKind.Product)
            {
                var p = line.Product!;

                // Never sell more than exists, unless backorder is switched on.
                if (!p.AllowBackorder && qty > p.Available)
                {
                    qty = p.Available;
                    notices.Add($"Only {p.Available} of {p.Name} left — quantity reduced.");
                }
                if (qty < 1) continue;

                priced.Add(new PricedLineInput
                {
                    Kind = LineKind.Product,
                    ProductId = p.ProductId,
                    Sku = p.Slug,
                    DisplayName = p.Name,
                    Size = p.Size,
                    ImageUrl = p.Images.FirstOrDefault(i => i.Role == "bottle")?.Url
                               ?? p.Images.FirstOrDefault()?.Url,
                    Qty = qty,
                    UnitPrice = p.UnitPrice,
                    GstRatePercent = p.GstRatePercent,
                    HsnCode = p.HsnCode
                });

                viewLines.Add(new CartViewLine
                {
                    LineId = lineId,
                    Kind = "product",
                    Slug = p.Slug,
                    Title = p.Name,
                    Subtitle = p.Size,
                    ImageUrl = p.Images.FirstOrDefault(i => i.Role == "bottle")?.Url,
                    Href = $"/shop/{p.Slug}",
                    Qty = qty,
                    MaxQty = max,
                    UnitPrice = p.UnitPrice,
                    LineTotal = GstCalculator.Round(p.UnitPrice * qty)
                });
            }
            else
            {
                var b = line.Bundle!;
                var unitPrice = b.UnitPrice();
                var slugs = b.Items.Select(i => i.Slug).ToList();
                var subtitle = string.Join(" + ", b.Items.Select(i => i.ShortName));

                // Availability of the box is capped by its scarcest jar.
                var maxByStock = b.Items.Min(i => i.AllowBackorder ? int.MaxValue : i.Available / Math.Max(i.Qty, 1));
                if (maxByStock < qty)
                {
                    qty = maxByStock;
                    notices.Add($"Only {maxByStock} of the {subtitle} gift box left — quantity reduced.");
                }
                if (qty < 1) continue;

                priced.Add(new PricedLineInput
                {
                    Kind = LineKind.Bundle,
                    BundleId = b.BundleId,
                    Sku = b.BundleKey,
                    DisplayName = $"{b.Name} ({subtitle})",
                    ImageUrl = b.ImageUrl,
                    JarsPerUnit = b.Items.Sum(i => i.Qty),
                    // productId is what CheckoutService reserves stock against, so it
                    // has to be in here — not just the display fields.
                    BundleContentsJson = JsonSerializer.Serialize(
                        b.Items.Select(i => new
                        {
                            productId = i.ProductId,
                            slug = i.Slug,
                            name = i.Name,
                            qty = i.Qty
                        })),
                    Qty = qty,
                    UnitPrice = unitPrice,
                    // A box mixes products that could in principle carry different
                    // rates. They are all honey at 5% today, so the box takes the
                    // highest rate among its members — never under-charging tax.
                    GstRatePercent = b.Items.Max(i => i.GstRatePercent),
                    HsnCode = b.Items.FirstOrDefault()?.HsnCode
                });

                viewLines.Add(new CartViewLine
                {
                    LineId = lineId,
                    Kind = "gift",
                    Slugs = slugs,
                    Title = b.Name,
                    Subtitle = subtitle,
                    ImageUrl = b.ImageUrl,
                    Qty = qty,
                    MaxQty = max,
                    UnitPrice = unitPrice,
                    LineTotal = GstCalculator.Round(unitPrice * qty)
                });
            }
        }

        /*
            The coupon is judged against the goods AFTER the catalogue has had its
            say — lines removed for being sold out, quantities clamped — because a
            minimum-order rule has to be measured on what is actually being bought,
            not on what was asked for.

            Pricing runs twice when a code is present: once to learn the goods
            total, then again with the discount, so the tax is split out of the
            reduced figure rather than the full one.
        */
        var totals = OrderTotalsCalculator.Calculate(priced, rules, placeOfSupplyCode);
        var coupon = CouponOutcome.None;

        if (!string.IsNullOrWhiteSpace(couponCode) && _coupons is not null)
        {
            var found = await _coupons.GetByCodeAsync(couponCode, ct);

            var usedAlready = found is null
                ? 0
                : await _coupons.CountRedemptionsAsync(found.CouponId, email, customerId, ct);

            // Only a first-order-only code needs the order history, so every other code costs no extra query.
            var priorOrders = found is { FirstOrderOnly: true }
                ? await _coupons.CountPriorOrdersAsync(email, customerId, ct)
                : 0;

            // Before the shopper has typed a number there is nothing to check; checkout always has one.
            var usedByThisPhone = found is { OncePerPhone: true } && !string.IsNullOrWhiteSpace(phone)
                && await _coupons.IsUsedByPhoneAsync(found.CouponId, phone, ct);

            coupon = CouponRules.Evaluate(
                found, totals.Subtotal, _clock.GetUtcNow().UtcDateTime, usedAlready, priorOrders, usedByThisPhone);

            if (coupon.Applied)
            {
                totals = OrderTotalsCalculator.Calculate(
                    priced, rules, placeOfSupplyCode,
                    discountAmount: coupon.DiscountAmount,
                    forceFreeShipping: coupon.FreeShipping);
            }
        }

        var view = new CartView
        {
            CartToken = Guid.Empty,   // filled in by the caller that owns the cart
            Lines = viewLines,
            Subtotal = totals.Subtotal,
            DiscountAmount = totals.DiscountAmount,
            ShippingCharge = totals.ShippingCharge,
            Total = totals.GrandTotal,
            ItemCount = viewLines.Sum(l => l.Qty),
            Notices = notices,
            CouponCode = coupon.Applied ? coupon.Coupon!.Code : null,
            CouponDescription = coupon.Applied ? coupon.Coupon!.Description : null,
            CouponRejection = coupon.Rejection
        };

        return new ResolvedCart(priced, totals, view, rules, coupon);
    }

    private static void Accumulate(Dictionary<string, MergedLine> map, string key, MergedLine seed, int qty)
    {
        map[key] = map.TryGetValue(key, out var existing)
            ? existing with { Qty = existing.Qty + qty }
            : seed with { Qty = qty };
    }

    private sealed record MergedLine(LineKind Kind, Product? Product, Bundle? Bundle, int Qty);
}

/// <summary>A cart resolved against the catalog: what to charge, and what to show.</summary>
public sealed record ResolvedCart(
    IReadOnlyList<PricedLineInput> Lines,
    OrderTotals Totals,
    CartView View,
    PricingRules Rules,
    /// <summary>The coupon, if one was offered — applied or rejected, with the reason.</summary>
    CouponOutcome Coupon);
