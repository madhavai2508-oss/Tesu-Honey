using System.Text.Json;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Domain.Catalog;

namespace Tesu.Infrastructure.Data;

public sealed class CatalogRepository(IDbConnectionFactory db) : ICatalogRepository
{
    public async Task<IReadOnlyList<Product>> GetProductsAsync(
        bool includeInactive = false, CancellationToken ct = default)
    {
        // Two result sets in one round trip: products, then all their images.
        const string sql = """
            SELECT  p.ProductId, p.Slug, p.Name, p.ShortName, p.ShortDescription,
                    p.DescriptionJson, p.Size, p.UnitPrice, p.CompareAtPrice,
                    p.HsnCode, p.GstRatePercent, p.IsActive, p.SortOrder,
                    ISNULL(i.Available, 0)      AS Available,
                    ISNULL(i.AllowBackorder, 0) AS AllowBackorder,
                    -- NULL ho to LowStockThreshold, wo bhi na ho to 10
                    ISNULL(i.ShowStockCountBelow, ISNULL(i.LowStockThreshold, 10)) AS ShowStockCountBelow
            FROM    dbo.Products p
            LEFT JOIN dbo.Inventory i ON i.ProductId = p.ProductId
            WHERE   (@includeInactive = 1 OR p.IsActive = 1)
            ORDER BY p.SortOrder, p.ProductId;

            SELECT  pi.ProductId, pi.Role, pi.Url, pi.AltText, pi.SortOrder
            FROM    dbo.ProductImages pi
            JOIN    dbo.Products p ON p.ProductId = pi.ProductId
            WHERE   (@includeInactive = 1 OR p.IsActive = 1)
            ORDER BY pi.ProductId, pi.SortOrder;
            """;

        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(
            new CommandDefinition(sql, new { includeInactive }, cancellationToken: ct));

        var rows = (await grid.ReadAsync<ProductRow>()).ToList();
        var images = (await grid.ReadAsync<ImageRow>()).ToList();

        var byProduct = images
            .GroupBy(i => i.ProductId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<ProductImage>)g
                .Select(i => new ProductImage
                {
                    Role = i.Role,
                    Url = i.Url,
                    AltText = i.AltText,
                    SortOrder = i.SortOrder
                })
                .ToList());

        return [.. rows.Select(r => Map(r, byProduct.GetValueOrDefault(r.ProductId, [])))];
    }

    public async Task<Product?> GetProductBySlugAsync(string slug, CancellationToken ct = default)
    {
        const string sql = """
            SELECT  p.ProductId, p.Slug, p.Name, p.ShortName, p.ShortDescription,
                    p.DescriptionJson, p.Size, p.UnitPrice, p.CompareAtPrice,
                    p.HsnCode, p.GstRatePercent, p.IsActive, p.SortOrder,
                    ISNULL(i.Available, 0)      AS Available,
                    ISNULL(i.AllowBackorder, 0) AS AllowBackorder,
                    -- NULL ho to LowStockThreshold, wo bhi na ho to 10
                    ISNULL(i.ShowStockCountBelow, ISNULL(i.LowStockThreshold, 10)) AS ShowStockCountBelow
            FROM    dbo.Products p
            LEFT JOIN dbo.Inventory i ON i.ProductId = p.ProductId
            WHERE   p.Slug = @slug;

            SELECT  pi.ProductId, pi.Role, pi.Url, pi.AltText, pi.SortOrder
            FROM    dbo.ProductImages pi
            JOIN    dbo.Products p ON p.ProductId = pi.ProductId
            WHERE   p.Slug = @slug
            ORDER BY pi.SortOrder;
            """;

        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(
            new CommandDefinition(sql, new { slug }, cancellationToken: ct));

        var row = await grid.ReadSingleOrDefaultAsync<ProductRow>();
        if (row is null) return null;

        var images = (await grid.ReadAsync<ImageRow>())
            .Select(i => new ProductImage
            {
                Role = i.Role,
                Url = i.Url,
                AltText = i.AltText,
                SortOrder = i.SortOrder
            })
            .ToList();

        return Map(row, images);
    }

    public async Task<IReadOnlyList<Bundle>> GetBundlesAsync(
        bool includeInactive = false, CancellationToken ct = default)
    {
        const string sql = """
            SELECT  b.BundleId, b.BundleKey, b.Name, b.ImageUrl, b.PricingMode,
                    b.FixedPrice, b.DiscountPercent, b.IsActive
            FROM    dbo.Bundles b
            WHERE   (@includeInactive = 1 OR b.IsActive = 1)
            ORDER BY b.BundleKey;

            SELECT  bi.BundleId, bi.ProductId, bi.Qty,
                    p.Slug, p.Name, p.ShortName, p.UnitPrice, p.GstRatePercent, p.HsnCode,
                    ISNULL(i.Available, 0)      AS Available,
                    ISNULL(i.AllowBackorder, 0) AS AllowBackorder
            FROM    dbo.BundleItems bi
            JOIN    dbo.Bundles b  ON b.BundleId = bi.BundleId
            JOIN    dbo.Products p ON p.ProductId = bi.ProductId
            LEFT JOIN dbo.Inventory i ON i.ProductId = bi.ProductId
            WHERE   (@includeInactive = 1 OR b.IsActive = 1)
            ORDER BY bi.BundleId, p.Slug;
            """;

        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(
            new CommandDefinition(sql, new { includeInactive }, cancellationToken: ct));

        var bundles = (await grid.ReadAsync<BundleRow>()).ToList();
        var items = (await grid.ReadAsync<BundleItemRow>()).ToList();

        var byBundle = items
            .GroupBy(i => i.BundleId)
            .ToDictionary(g => g.Key, g => (IReadOnlyList<BundleItem>)g.Select(MapItem).ToList());

        return [.. bundles.Select(b => Map(b, byBundle.GetValueOrDefault(b.BundleId, [])))];
    }

    public async Task<Bundle?> GetBundleByKeyAsync(string bundleKey, CancellationToken ct = default)
    {
        var all = await GetBundlesAsync(includeInactive: false, ct);
        return all.FirstOrDefault(b => string.Equals(b.BundleKey, bundleKey, StringComparison.OrdinalIgnoreCase));
    }

    private static Product Map(ProductRow r, IReadOnlyList<ProductImage> images) => new()
    {
        ProductId = r.ProductId,
        Slug = r.Slug,
        Name = r.Name,
        ShortName = r.ShortName,
        ShortDescription = r.ShortDescription,
        Description = ParseParagraphs(r.DescriptionJson),
        Size = r.Size,
        UnitPrice = r.UnitPrice,
        CompareAtPrice = r.CompareAtPrice,
        HsnCode = r.HsnCode,
        GstRatePercent = r.GstRatePercent,
        IsActive = r.IsActive,
        SortOrder = r.SortOrder,
        Available = r.Available,
        AllowBackorder = r.AllowBackorder,
        ShowStockCountBelow = r.ShowStockCountBelow,
        Images = images
    };

    private static Bundle Map(BundleRow r, IReadOnlyList<BundleItem> items) => new()
    {
        BundleId = r.BundleId,
        BundleKey = r.BundleKey,
        Name = r.Name,
        ImageUrl = r.ImageUrl,
        PricingMode = string.Equals(r.PricingMode, "Fixed", StringComparison.OrdinalIgnoreCase)
            ? BundlePricingMode.Fixed
            : BundlePricingMode.SumOfParts,
        FixedPrice = r.FixedPrice,
        DiscountPercent = r.DiscountPercent,
        IsActive = r.IsActive,
        Items = items
    };

    private static BundleItem MapItem(BundleItemRow r) => new()
    {
        ProductId = r.ProductId,
        Slug = r.Slug,
        Name = r.Name,
        ShortName = r.ShortName,
        Qty = r.Qty,
        UnitPrice = r.UnitPrice,
        GstRatePercent = r.GstRatePercent,
        HsnCode = r.HsnCode,
        Available = r.Available,
        AllowBackorder = r.AllowBackorder
    };

    /// <summary>
    /// Description paragraphs are stored as a JSON array. Bad JSON degrades to an
    /// empty list rather than taking the whole shop page down.
    /// </summary>
    private static IReadOnlyList<string> ParseParagraphs(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];

        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    // Row shapes match the SELECT lists above exactly — Dapper maps by name.
    private sealed record ProductRow(
        int ProductId, string Slug, string Name, string ShortName, string? ShortDescription,
        string? DescriptionJson, string? Size, decimal UnitPrice, decimal? CompareAtPrice,
        string HsnCode, decimal GstRatePercent, bool IsActive, int SortOrder,
        int Available, bool AllowBackorder, int ShowStockCountBelow);

    private sealed record ImageRow(int ProductId, string Role, string Url, string? AltText, int SortOrder);

    private sealed record BundleRow(
        int BundleId, string BundleKey, string Name, string? ImageUrl, string PricingMode,
        decimal? FixedPrice, decimal DiscountPercent, bool IsActive);

    private sealed record BundleItemRow(
        int BundleId, int ProductId, int Qty, string Slug, string Name, string ShortName,
        decimal UnitPrice, decimal GstRatePercent, string? HsnCode, int Available, bool AllowBackorder);
}
