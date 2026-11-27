using System.Data.Common;
using Dapper;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Data;

public sealed class InventoryRepository(IDbConnectionFactory db) : IInventoryRepository
{
    /// <summary>
    /// Reserves stock for one product, all-or-nothing.
    ///
    /// The WHERE clause carries the availability test, so the check and the update
    /// are the same atomic statement. Testing availability with a separate SELECT
    /// first would leave a window in which two shoppers both see the last jar and
    /// both reserve it. @@ROWCOUNT tells us which way it went.
    /// </summary>
    private const string ReserveSql = """
        UPDATE dbo.Inventory
        SET    Reserved  = Reserved + @qty,
               UpdatedAt = SYSUTCDATETIME()
        WHERE  ProductId = @productId
          AND (AllowBackorder = 1 OR OnHand - Reserved >= @qty);

        SELECT @@ROWCOUNT;
        """;

    public async Task<IReadOnlyList<string>> TryReserveAsync(
        IReadOnlyList<(int ProductId, int Qty)> items,
        long? orderId,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default)
    {
        var failed = new List<string>();

        // Reserve in a stable order. Two checkouts touching the same pair of products
        // in opposite orders can deadlock; sorting by id gives every transaction the
        // same lock ordering.
        foreach (var (productId, qty) in items.OrderBy(i => i.ProductId))
        {
            if (qty <= 0) continue;

            var affected = await conn.ExecuteScalarAsync<int>(
                new CommandDefinition(ReserveSql, new { productId, qty }, transaction: tx, cancellationToken: ct));

            if (affected == 0)
            {
                var name = await conn.ExecuteScalarAsync<string?>(
                    new CommandDefinition(
                        "SELECT Name FROM dbo.Products WHERE ProductId = @productId;",
                        new { productId }, transaction: tx, cancellationToken: ct));

                failed.Add(name ?? $"product {productId}");
                continue;
            }

            await conn.ExecuteAsync(new CommandDefinition("""
                INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, OrderId, CreatedBy)
                VALUES (@productId, @qty, 'Reserve', @orderId, 'system');
                """,
                new { productId, qty, orderId }, transaction: tx, cancellationToken: ct));
        }

        return failed;
    }

    /// <summary>
    /// Payment captured: the held stock becomes a sale. Reserved goes down because
    /// the hold is over, OnHand goes down because the jars are leaving the building.
    /// </summary>
    public async Task CommitReservationAsync(long orderId, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            -- Net reservation still outstanding for this order.
            DECLARE @held TABLE (ProductId INT PRIMARY KEY, Qty INT NOT NULL);

            INSERT INTO @held (ProductId, Qty)
            SELECT ProductId, SUM(CASE WHEN Reason = 'Reserve' THEN QtyDelta ELSE -QtyDelta END)
            FROM   dbo.InventoryMovements
            WHERE  OrderId = @orderId AND Reason IN ('Reserve', 'ReleaseReservation')
            GROUP BY ProductId
            HAVING SUM(CASE WHEN Reason = 'Reserve' THEN QtyDelta ELSE -QtyDelta END) > 0;

            UPDATE i
            SET    i.Reserved  = i.Reserved - h.Qty,
                   i.OnHand    = i.OnHand   - h.Qty,
                   i.UpdatedAt = SYSUTCDATETIME()
            FROM   dbo.Inventory i
            JOIN   @held h ON h.ProductId = i.ProductId;

            INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, OrderId, CreatedBy)
            SELECT ProductId, -Qty, 'Sale', @orderId, 'system' FROM @held;

            COMMIT TRANSACTION;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(sql, new { orderId }, cancellationToken: ct));
    }

    /// <summary>
    /// Puts an order's stock back — payment failed, checkout abandoned, or an
    /// admin cancelled or refunded before dispatch.
    ///
    /// Two different things may need undoing, and the ledger says which:
    ///   Held — reserved, not yet sold or released: Reserved goes down.
    ///   Sold — payment captured, so CommitReservation already took the jars off
    ///          OnHand, but they never left: OnHand goes back up ('Cancel').
    ///
    /// A Sale consumes the hold. The old version ignored Sale rows, so cancelling
    /// a PAID order took the same quantity off Reserved a second time — stealing
    /// other shoppers' holds, or failing CK_Inventory_Reserved with a 500 after
    /// the status had already moved — and never returned the jars to OnHand.
    /// </summary>
    public async Task ReleaseReservationAsync(long orderId, string reason, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            DECLARE @net TABLE (ProductId INT PRIMARY KEY, Held INT NOT NULL, Sold INT NOT NULL);

            -- Reserve/ReleaseReservation/Cancel rows are positive, Sale rows negative.
            INSERT INTO @net (ProductId, Held, Sold)
            SELECT ProductId,
                   SUM(CASE Reason WHEN 'Reserve' THEN QtyDelta
                                   WHEN 'ReleaseReservation' THEN -QtyDelta
                                   WHEN 'Sale' THEN QtyDelta
                                   ELSE 0 END),
                   SUM(CASE Reason WHEN 'Sale' THEN -QtyDelta
                                   WHEN 'Cancel' THEN -QtyDelta
                                   ELSE 0 END)
            FROM   dbo.InventoryMovements
            WHERE  OrderId = @orderId AND Reason IN ('Reserve', 'ReleaseReservation', 'Sale', 'Cancel')
            GROUP BY ProductId;

            UPDATE i
            SET    i.Reserved  = i.Reserved - n.Held,
                   i.UpdatedAt = SYSUTCDATETIME()
            FROM   dbo.Inventory i
            JOIN   @net n ON n.ProductId = i.ProductId
            WHERE  n.Held > 0;

            INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, OrderId, Note, CreatedBy)
            SELECT ProductId, Held, 'ReleaseReservation', @orderId, @reason, 'system' FROM @net WHERE Held > 0;

            UPDATE i
            SET    i.OnHand    = i.OnHand + n.Sold,
                   i.UpdatedAt = SYSUTCDATETIME()
            FROM   dbo.Inventory i
            JOIN   @net n ON n.ProductId = i.ProductId
            WHERE  n.Sold > 0;

            INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, OrderId, Note, CreatedBy)
            SELECT ProductId, Sold, 'Cancel', @orderId, @reason, 'system' FROM @net WHERE Sold > 0;

            COMMIT TRANSACTION;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(sql, new { orderId, reason }, cancellationToken: ct));
    }

    public async Task AdjustAsync(
        int productId, int qtyDelta, string reason, string? note, string? actor, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            UPDATE dbo.Inventory
            SET    OnHand    = OnHand + @qtyDelta,
                   UpdatedAt = SYSUTCDATETIME()
            WHERE  ProductId = @productId;

            IF @@ROWCOUNT = 0
                INSERT INTO dbo.Inventory (ProductId, OnHand) VALUES (@productId, @qtyDelta);

            INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, Note, CreatedBy)
            VALUES (@productId, @qtyDelta, @reason, @note, @actor);

            COMMIT TRANSACTION;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { productId, qtyDelta, reason, note, actor = actor ?? "system" }, cancellationToken: ct));
    }
}
