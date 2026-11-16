using Tesu.Application.Abstractions;
using Tesu.Domain.Catalog;
using Tesu.Domain.Pricing;

namespace Tesu.Api.Endpoints;

/// <summary>
/// Read-only catalog for the storefront. Shapes deliberately mirror the objects in
/// src/content/products.ts so the existing pages need minimal rewiring.
/// </summary>
public static class CatalogEndpoints
{
    public static void MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/catalog").WithTags("Catalog");

        group.MapGet("/products", async (
            ICatalogRepository catalog, ISettingsRepository settings, CancellationToken ct) =>
        {
            var products = await catalog.GetProductsAsync(ct: ct);
            var rules = await settings.GetPricingRulesAsync(ct);
            return Results.Ok(products.Select(p => ToDto(p, rules)));
        })
        .WithSummary("All active products, in display order.");

        group.MapGet("/products/{slug}", async (
            string slug, ICatalogRepository catalog, ISettingsRepository settings, CancellationToken ct) =>
        {
            var product = await catalog.GetProductBySlugAsync(slug, ct);
            if (product is null || !product.IsActive) return Results.NotFound();

            var rules = await settings.GetPricingRulesAsync(ct);
            return Results.Ok(ToDto(product, rules));
        })
        .WithSummary("One product by slug.");

        group.MapGet("/bundles", async (
            ICatalogRepository catalog, ISettingsRepository settings, CancellationToken ct) =>
        {
            var bundles = await catalog.GetBundlesAsync(ct: ct);
            var rules = await settings.GetPricingRulesAsync(ct);
            return Results.Ok(bundles.Select(b => ToDto(b, rules)));
        })
        .WithSummary("Gift-box combinations available to build.");

        // PIN-code lookup lives under /api/reference/pincode — see ReferenceEndpoints,
        // which also reports serviceability and returns the state name for display.
    }

    private static object ToDto(Product p, PricingRules rules) => new
    {
        slug = p.Slug,
        name = p.Name,
        shortName = p.ShortName,
        price = p.UnitPrice,
        compareAtPrice = p.CompareAtPrice,
        shortDescription = p.ShortDescription,
        description = p.Description,
        size = p.Size,
        inStock = p.InStock,
        // Only surfaced when it is low enough to matter, which drives the
        // storefront's "Only N available" line. The threshold is per product and
        // admin-editable — see Product.StockLeftToShow.
        stockLeft = p.StockLeftToShow,
        /*
            The most this customer may add in one order: the admin's per-order cap,
            further limited by what is actually on the shelf. Sent so the quantity
            stepper stops at the real number instead of hardcoding one — and so the
            cap stays admin-editable without a frontend deploy.
        */
        maxPurchaseQty = p.AllowBackorder
            ? rules.MaxQtyPerProduct
            : Math.Max(Math.Min(rules.MaxQtyPerProduct, p.Available), 0),
        images = new
        {
            box = p.Images.FirstOrDefault(i => i.Role == "box")?.Url,
            bottle = p.Images.FirstOrDefault(i => i.Role == "bottle")?.Url
        }
    };

    private static object ToDto(Bundle b, PricingRules rules) => new
    {
        key = b.BundleKey,
        name = b.Name,
        imageUrl = b.ImageUrl,
        // One rule, shared with the cart — see Bundle.UnitPrice().
        price = b.UnitPrice(),
        slugs = b.Items.Select(i => i.Slug),
        contents = b.Items.Select(i => new { slug = i.Slug, name = i.Name, shortName = i.ShortName, qty = i.Qty }),
        inStock = b.Items.All(i => i.AllowBackorder || i.Available > 0),
        // A box is limited by its scarcest jar.
        maxPurchaseQty = b.Items.Count == 0
            ? 0
            : Math.Max(Math.Min(
                rules.MaxQtyPerBundle,
                b.Items.Min(i => i.AllowBackorder ? int.MaxValue : i.Available / Math.Max(i.Qty, 1))), 0)
    };
}
