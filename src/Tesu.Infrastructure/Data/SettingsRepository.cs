using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Domain.Pricing;

namespace Tesu.Infrastructure.Data;

public sealed class SettingsRepository(IDbConnectionFactory db) : ISettingsRepository
{
    public async Task<IReadOnlyDictionary<string, string>> GetAllAsync(CancellationToken ct = default)
    {
        const string sql = "SELECT [Key], [Value] FROM dbo.Settings;";

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<(string Key, string Value)>(
            new CommandDefinition(sql, cancellationToken: ct));

        return rows.ToDictionary(r => r.Key, r => r.Value, StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>
    /// Loads the rules that used to be constants in the storefront's site.ts.
    /// Anything missing or unparseable falls back to the value the site shipped with,
    /// so a bad settings row degrades to current behaviour instead of breaking checkout.
    /// </summary>
    public async Task<PricingRules> GetPricingRulesAsync(CancellationToken ct = default)
    {
        var settings = await GetAllAsync(ct);

        return new PricingRules(
            ShippingFlatRate: Decimal(settings, "shipping.flat_rate", 99m),
            FreeShippingAbove: NullableDecimal(settings, "shipping.free_above", 1500m),
            MaxQtyPerProduct: Int(settings, "cart.max_qty_per_product", 10),
            MaxQtyPerBundle: Int(settings, "cart.max_qty_per_bundle", 10),
            ShippingGstRatePercent: Decimal(settings, "gst.shipping_rate_percent", 5m),
            SellerStateCode: settings.GetValueOrDefault("gst.seller_state_code", "23"),
            ShippingSlabs: Slabs(settings));
    }

    /// <summary>A malformed ladder is ignored, so shipping falls back to the flat rate.</summary>
    private static IReadOnlyList<ShippingSlab>? Slabs(IReadOnlyDictionary<string, string> s) =>
        s.TryGetValue("shipping.slabs", out var raw) && ShippingSlab.TryParse(raw, out var slabs, out _) && slabs.Count > 0
            ? slabs
            : null;

    public async Task UpsertAsync(string key, string value, string? updatedBy, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Settings
            SET [Value] = @value, UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @updatedBy
            WHERE [Key] = @key;

            IF @@ROWCOUNT = 0
                INSERT INTO dbo.Settings ([Key], [Value], UpdatedBy) VALUES (@key, @value, @updatedBy);
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(sql, new { key, value, updatedBy }, cancellationToken: ct));
    }

    private static decimal Decimal(IReadOnlyDictionary<string, string> s, string key, decimal fallback) =>
        s.TryGetValue(key, out var raw) && decimal.TryParse(raw, out var value) ? value : fallback;

    private static int Int(IReadOnlyDictionary<string, string> s, string key, int fallback) =>
        s.TryGetValue(key, out var raw) && int.TryParse(raw, out var value) ? value : fallback;

    /// <summary>An empty string means "no threshold" — shipping is never free.</summary>
    private static decimal? NullableDecimal(IReadOnlyDictionary<string, string> s, string key, decimal? fallback)
    {
        if (!s.TryGetValue(key, out var raw)) return fallback;
        if (string.IsNullOrWhiteSpace(raw)) return null;
        return decimal.TryParse(raw, out var value) ? value : fallback;
    }
}
