using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed class AnalyticsRepository(IDbConnectionFactory db) : IAnalyticsRepository
{
    public async Task RecordAsync(
        int? productId, int? bundleId, string eventType, Guid sessionId,
        int? qty, long? orderId, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.ProductEvents (ProductId, BundleId, EventType, SessionId, Qty, OrderId)
            VALUES (@productId, @bundleId, @eventType, @sessionId, @qty, @orderId);
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { productId, bundleId, eventType, sessionId, qty, orderId }, cancellationToken: ct));
    }

    /// <summary>
    /// Product report — Shopify ke product analytics jaisa.
    ///
    /// Do alag cheezein ginte hain aur dono zaroori hain:
    ///   COUNT(*)                  kitni BAAR hua
    ///   COUNT(DISTINCT SessionId) kitne ALAG logon ne kiya
    ///
    /// "Kitne logon ne cart mein daala" ka jawab doosra wala hai. Pehla wala
    /// ek hi bande ke baar-baar add karne se badh jaata hai, isliye akela wo
    /// bharosemand nahi.
    ///
    /// Bikri OrderLines se aati hai, events se nahi — paisa hamesha order se
    /// gina jaata hai, kyunki wahi sach hai. Sirf paid orders ginte hain.
    /// </summary>
    public async Task<IReadOnlyList<ProductPerformanceRow>> GetProductPerformanceAsync(
        DateTime fromUtc, DateTime toUtc, CancellationToken ct = default)
    {
        const string sql = """
            WITH Events AS (
                SELECT  ProductId,
                        SUM(CASE WHEN EventType = 'view' THEN 1 ELSE 0 END)         AS Views,
                        COUNT(DISTINCT CASE WHEN EventType = 'view' THEN SessionId END)
                                                                                    AS UniqueViewers,
                        SUM(CASE WHEN EventType = 'add_to_cart' THEN 1 ELSE 0 END)  AS AddToCarts,
                        COUNT(DISTINCT CASE WHEN EventType = 'add_to_cart' THEN SessionId END)
                                                                                    AS UniqueAdders
                FROM    dbo.ProductEvents
                WHERE   ProductId IS NOT NULL
                  AND   CreatedAt >= @fromUtc AND CreatedAt < @toUtc
                GROUP BY ProductId
            ),
            Sales AS (
                SELECT  l.ProductId,
                        SUM(l.Qty)                        AS UnitsSold,
                        SUM(l.LineTotal - l.LineDiscount) AS Revenue
                FROM    dbo.OrderLines l
                JOIN    dbo.Orders o ON o.OrderId = l.OrderId
                WHERE   l.ProductId IS NOT NULL
                  AND   o.PlacedAt >= @fromUtc AND o.PlacedAt < @toUtc
                  -- Sirf wo orders jinka paisa aa gaya
                  AND   o.Status IN ('Paid', 'Processing', 'Packed', 'Shipped', 'Delivered')
                GROUP BY l.ProductId
            )
            SELECT  p.ProductId,
                    CAST(NULL AS INT)        AS BundleId,
                    p.Slug                   AS Sku,
                    p.Name,
                    ISNULL(e.Views, 0)         AS Views,
                    ISNULL(e.UniqueViewers, 0) AS UniqueViewers,
                    ISNULL(e.AddToCarts, 0)    AS AddToCarts,
                    ISNULL(e.UniqueAdders, 0)  AS UniqueAdders,
                    ISNULL(s.UnitsSold, 0)     AS UnitsSold,
                    ISNULL(s.Revenue, 0)       AS Revenue
            FROM    dbo.Products p
            LEFT JOIN Events e ON e.ProductId = p.ProductId
            LEFT JOIN Sales  s ON s.ProductId = p.ProductId
            ORDER BY ISNULL(s.Revenue, 0) DESC, ISNULL(e.UniqueViewers, 0) DESC, p.Name;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<ProductPerformanceRow>(
            new CommandDefinition(sql, new { fromUtc, toUtc }, cancellationToken: ct));

        return [.. rows];
    }

    /// <summary>
    /// Purane events hatao. Batches mein, taaki ek badi DELETE lambe samay tak
    /// table lock karke live traffic na rok de.
    /// </summary>
    public async Task<int> PurgeOlderThanAsync(DateTime cutoffUtc, CancellationToken ct = default)
    {
        const string sql = """
            DECLARE @deleted INT = 0, @batch INT = 1;

            WHILE @batch > 0
            BEGIN
                DELETE TOP (5000) FROM dbo.ProductEvents WHERE CreatedAt < @cutoffUtc;
                SET @batch = @@ROWCOUNT;
                SET @deleted = @deleted + @batch;
            END

            SELECT @deleted;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, new { cutoffUtc }, cancellationToken: ct));
    }
}
