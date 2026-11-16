using System.Data.Common;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed class CartRepository(IDbConnectionFactory db) : ICartRepository
{
    public async Task<CartRecord?> GetByTokenAsync(Guid cartToken, CancellationToken ct = default)
    {
        const string sql = """
            SELECT CartId, CartToken, CustomerId, CouponCode, ReservedUntil
            FROM   dbo.Carts
            WHERE  CartToken = @cartToken AND Status = 'Active';

            SELECT l.CartLineId, l.ProductId, l.BundleId, l.Qty
            FROM   dbo.CartLines l
            JOIN   dbo.Carts c ON c.CartId = l.CartId
            WHERE  c.CartToken = @cartToken
            ORDER BY l.CartLineId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(
            new CommandDefinition(sql, new { cartToken }, cancellationToken: ct));

        var cart = await grid.ReadSingleOrDefaultAsync<CartRecord>();
        if (cart is null) return null;

        var lines = (await grid.ReadAsync<CartLineRecord>()).ToList();
        return cart with { Lines = lines };
    }

    public async Task<CartRecord> CreateAsync(long? customerId, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.Carts (CustomerId)
            OUTPUT inserted.CartId, inserted.CartToken, inserted.CustomerId,
                   inserted.CouponCode, inserted.ReservedUntil
            VALUES (@customerId);
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleAsync<CartRecord>(
            new CommandDefinition(sql, new { customerId }, cancellationToken: ct));
    }

    /// <summary>
    /// Sets a line's quantity, inserting it if absent. Quantity is replaced rather
    /// than accumulated, which keeps this endpoint idempotent — a retried request
    /// cannot quietly double what the customer asked for.
    /// </summary>
    public async Task UpsertLineAsync(
        long cartId, int? productId, int? bundleId, int qty, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;

            UPDATE dbo.CartLines
            SET    Qty = @qty
            WHERE  CartId = @cartId
              AND (( @productId IS NOT NULL AND ProductId = @productId)
                OR ( @bundleId  IS NOT NULL AND BundleId  = @bundleId ));

            IF @@ROWCOUNT = 0
                INSERT INTO dbo.CartLines (CartId, ProductId, BundleId, Qty)
                VALUES (@cartId, @productId, @bundleId, @qty);

            UPDATE dbo.Carts SET UpdatedAt = SYSUTCDATETIME() WHERE CartId = @cartId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { cartId, productId, bundleId, qty }, cancellationToken: ct));
    }

    public async Task RemoveLineAsync(
        long cartId, int? productId, int? bundleId, CancellationToken ct = default)
    {
        const string sql = """
            DELETE FROM dbo.CartLines
            WHERE  CartId = @cartId
              AND (( @productId IS NOT NULL AND ProductId = @productId)
                OR ( @bundleId  IS NOT NULL AND BundleId  = @bundleId ));

            UPDATE dbo.Carts SET UpdatedAt = SYSUTCDATETIME() WHERE CartId = @cartId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { cartId, productId, bundleId }, cancellationToken: ct));
    }

    public async Task ClearAsync(long cartId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM dbo.CartLines WHERE CartId = @cartId;", new { cartId }, cancellationToken: ct));
    }

    public async Task SetCouponAsync(long cartId, string? couponCode, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Carts
            SET    CouponCode = @couponCode, UpdatedAt = SYSUTCDATETIME()
            WHERE  CartId = @cartId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { cartId, couponCode = couponCode?.ToUpperInvariant() }, cancellationToken: ct));
    }

    public Task MarkCheckedOutAsync(long cartId, DbConnection conn, DbTransaction tx, CancellationToken ct = default) =>
        conn.ExecuteAsync(new CommandDefinition(
            "UPDATE dbo.Carts SET Status = 'CheckedOut', UpdatedAt = SYSUTCDATETIME() WHERE CartId = @cartId;",
            new { cartId }, transaction: tx, cancellationToken: ct));
}
