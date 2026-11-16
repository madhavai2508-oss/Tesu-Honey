using Microsoft.Data.SqlClient;

namespace Tesu.Migrator;

/// <summary>
/// Wipes EVERY order and restarts numbering at 0001 — for clearing test and
/// demo trade before going live. Not a migration on purpose: a migration runs
/// on every deploy, and this must only ever run when someone asks for it.
///
///     Tesu.Migrator --reset-all-orders --Confirm=DELETE-ALL-ORDERS
///
/// REMOVED: orders (with their lines, status history, shipments and coupon
/// redemptions), payments, refunds, invoices, credit notes, Razorpay webhook
/// log, order emails, the ledger rows that reserved/sold stock for an order,
/// purchase analytics tied to an order, server carts.
///
/// RESET: order / invoice / credit-note sequences back to 1 for every year,
/// coupon redemption counts to 0, reserved stock to 0.
///
/// KEPT: products, prices, stock on hand, customers, admin users, settings,
/// gifting leads, product views and add-to-cart analytics.
///
/// One transaction: it all goes, or nothing does.
/// </summary>
public static class ResetAllOrders
{
    public const string ConfirmWord = "DELETE-ALL-ORDERS";

    public static async Task<int> RunAsync(string connectionString, string? confirm, CancellationToken ct = default)
    {
        await using var conn = new SqlConnection(connectionString);
        await conn.OpenAsync(ct);

        Console.WriteLine($"Target: {conn.DataSource} / {conn.Database}");

        var orders = await ScalarAsync(conn, null, "SELECT COUNT(*) FROM dbo.Orders;", ct);
        var invoices = await ScalarAsync(conn, null, "SELECT COUNT(*) FROM dbo.Invoices;", ct);
        var payments = await ScalarAsync(conn, null, "SELECT COUNT(*) FROM dbo.Payments;", ct);
        Console.WriteLine($"Found {orders} orders, {payments} payments, {invoices} invoices.");

        if (confirm != ConfirmWord)
        {
            Console.Error.WriteLine(
                $"Nothing deleted. This removes ALL orders permanently — re-run with --Confirm={ConfirmWord}");
            return 1;
        }

        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(ct);
        try
        {
            string[] steps =
            [
                // Children that point at orders without cascading, leaf first
                "DELETE FROM dbo.CreditNotes;",
                "DELETE FROM dbo.Refunds;",
                "DELETE FROM dbo.Invoices;",
                "DELETE FROM dbo.Payments;",
                "DELETE FROM dbo.InventoryMovements WHERE OrderId IS NOT NULL;",
                "DELETE FROM dbo.ProductEvents WHERE OrderId IS NOT NULL;",
                "DELETE FROM dbo.OutboxMessages WHERE RelatedEntityType = 'Order';",
                "DELETE FROM dbo.WebhookEvents;",

                // Lines, status history, shipments and coupon redemptions cascade
                "DELETE FROM dbo.Orders;",
                "DELETE FROM dbo.Carts;",

                // Holds belonged to the orders and carts just removed
                "UPDATE dbo.Inventory SET Reserved = 0, UpdatedAt = SYSUTCDATETIME() WHERE Reserved <> 0;",
                "UPDATE dbo.Coupons SET RedemptionCount = 0, UpdatedAt = SYSUTCDATETIME() WHERE RedemptionCount <> 0;",
                "UPDATE dbo.NumberSequences SET NextValue = 1 WHERE SequenceName IN ('Order', 'Invoice', 'CreditNote');",
            ];

            foreach (var sql in steps)
            {
                await using var cmd = new SqlCommand(sql, conn, tx);
                await cmd.ExecuteNonQueryAsync(ct);
            }

            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }

        Console.WriteLine($"Removed {orders} orders. The next order is TESU-<year>-0001, the next invoice DIH/<year>/0001.");
        return 0;
    }

    private static async Task<int> ScalarAsync(SqlConnection conn, SqlTransaction? tx, string sql, CancellationToken ct)
    {
        await using var cmd = new SqlCommand(sql, conn, tx);
        return (int)(await cmd.ExecuteScalarAsync(ct) ?? 0);
    }
}
