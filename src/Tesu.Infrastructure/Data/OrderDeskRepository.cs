using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

/// <summary>
/// Reads and writes the parts of an order the admin actually works with.
///
/// Nothing here is new storage. History, payments and shipments have been written
/// since the first migration — by checkout, by the webhook, by every status change
/// — and none of it had a way back out to the portal. This is that way out.
/// </summary>
public sealed class OrderDeskRepository(IDbConnectionFactory db) : IOrderDeskRepository
{
    public async Task<string?> GetPreviousStatusAsync(long orderId, CancellationToken ct = default)
    {
        // The most recent row records what the order moved FROM, which is exactly
        // where a revert has to put it back.
        const string sql = """
            SELECT TOP 1 FromStatus
            FROM   dbo.OrderStatusHistory
            WHERE  OrderId = @orderId
            ORDER  BY CreatedAt DESC, OrderStatusHistoryId DESC;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<string?>(
            new CommandDefinition(sql, new { orderId }, cancellationToken: ct));
    }

    public async Task<IReadOnlyList<OrderTimelineEntry>> GetTimelineAsync(
        long orderId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT FromStatus, ToStatus, Note, ChangedBy, CreatedAt
            FROM   dbo.OrderStatusHistory
            WHERE  OrderId = @orderId
            ORDER  BY CreatedAt, OrderStatusHistoryId;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<OrderTimelineEntry>(
            new CommandDefinition(sql, new { orderId }, cancellationToken: ct));

        return rows.ToList();
    }

    public async Task<OrderPaymentView?> GetPaymentAsync(long orderId, CancellationToken ct = default)
    {
        // A retried checkout leaves more than one row; the newest is the one that counts.
        const string sql = """
            SELECT TOP 1
                   Provider, Status, Method, ProviderOrderId, ProviderPaymentId,
                   AmountInPaise / 100.0 AS Amount, FailureReason,
                   AuthorizedAt, CapturedAt, FailedAt
            FROM   dbo.Payments
            WHERE  OrderId = @orderId
            ORDER  BY PaymentId DESC;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<OrderPaymentView>(
            new CommandDefinition(sql, new { orderId }, cancellationToken: ct));
    }

    public async Task<OrderShipmentView?> GetShipmentAsync(long orderId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<OrderShipmentView>(
            new CommandDefinition(SelectShipment, new { orderId }, cancellationToken: ct));
    }

    private const string SelectShipment = """
        SELECT TOP 1
               ShipmentId, CourierName, AwbNumber, TrackingUrl, Status,
               WeightGrams, ShippingCost, Notes, ShippedAt, DeliveredAt
        FROM   dbo.Shipments
        WHERE  OrderId = @orderId
        ORDER  BY ShipmentId DESC;
        """;

    public async Task<OrderShipmentView> SaveShipmentAsync(
        long orderId, SaveShipmentRequest request, CancellationToken ct = default)
    {
        /*
            Update the existing row if there is one, insert if there is not.

            Written as one statement so two admins saving at the same moment cannot
            both find nothing and both insert. A parcel has one waybill; the table
            should not end up claiming otherwise.
        */
        const string upsert = """
            MERGE dbo.Shipments WITH (HOLDLOCK) AS target
            USING (SELECT @orderId AS OrderId) AS source
                ON target.OrderId = source.OrderId
            WHEN MATCHED THEN
                UPDATE SET CourierName  = @courierName,
                           AwbNumber    = @awbNumber,
                           TrackingUrl  = @trackingUrl,
                           WeightGrams  = @weightGrams,
                           ShippingCost = @shippingCost,
                           Notes        = @notes,
                           UpdatedAt    = SYSUTCDATETIME()
            WHEN NOT MATCHED THEN
                INSERT (OrderId, CourierName, AwbNumber, TrackingUrl, Status,
                        WeightGrams, ShippingCost, Notes)
                VALUES (@orderId, @courierName, @awbNumber, @trackingUrl, 'Pending',
                        @weightGrams, @shippingCost, @notes);
            """;

        await using var conn = await db.OpenAsync(ct);

        await conn.ExecuteAsync(new CommandDefinition(upsert, new
        {
            orderId,
            courierName = Trimmed(request.CourierName),
            awbNumber = Trimmed(request.AwbNumber),
            trackingUrl = Trimmed(request.TrackingUrl),
            weightGrams = request.WeightGrams,
            shippingCost = request.ShippingCost,
            notes = Trimmed(request.Notes)
        }, cancellationToken: ct));

        return await conn.QuerySingleAsync<OrderShipmentView>(
            new CommandDefinition(SelectShipment, new { orderId }, cancellationToken: ct));
    }

    public async Task SaveNotesAsync(long orderId, string? notes, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Orders
            SET    AdminNotes = @notes, UpdatedAt = SYSUTCDATETIME()
            WHERE  OrderId = @orderId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { orderId, notes = Trimmed(notes) }, cancellationToken: ct));
    }

    public async Task SaveCancelReasonAsync(long orderId, string? reason, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Orders
            SET    CancelReason = @reason,
                   CancelledAt  = ISNULL(CancelledAt, SYSUTCDATETIME()),
                   UpdatedAt    = SYSUTCDATETIME()
            WHERE  OrderId = @orderId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { orderId, reason = Trimmed(reason) }, cancellationToken: ct));
    }

    public async Task StampShipmentProgressAsync(
        long orderId, string orderStatus, CancellationToken ct = default)
    {
        /*
            Keeps the parcel's own status in step with the order's.

            Only two moves matter to a courier — it left, and it arrived — so only
            those two are stamped. The timestamps are set once and never overwritten,
            because "when did this ship" should not change because someone pressed a
            button twice.
        */
        var (shipmentStatus, column) = orderStatus switch
        {
            "Shipped" => ("InTransit", "ShippedAt"),
            "Delivered" => ("Delivered", "DeliveredAt"),
            _ => (null, null)
        };

        if (shipmentStatus is null) return;

        var sql = $"""
            UPDATE dbo.Shipments
            SET    Status    = @shipmentStatus,
                   {column}  = ISNULL({column}, SYSUTCDATETIME()),
                   UpdatedAt = SYSUTCDATETIME()
            WHERE  OrderId = @orderId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { orderId, shipmentStatus }, cancellationToken: ct));
    }

    /// <summary>Empty boxes come back from a form as "" — store nothing instead.</summary>
    private static string? Trimmed(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
