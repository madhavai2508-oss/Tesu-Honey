using System.Data.Common;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed class PaymentRepository(IDbConnectionFactory db) : IPaymentRepository
{
    public async Task<long> CreateAsync(
        NewPayment payment, DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.Payments (OrderId, Provider, ProviderOrderId, Status, AmountInPaise, Currency)
            OUTPUT inserted.PaymentId
            VALUES (@OrderId, @Provider, @ProviderOrderId, 'Created', @AmountInPaise, @Currency);
            """;

        return await conn.ExecuteScalarAsync<long>(
            new CommandDefinition(sql, payment, transaction: tx, cancellationToken: ct));
    }

    public async Task<PaymentRecord?> GetByProviderOrderIdAsync(
        string providerOrderId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT PaymentId, OrderId, ProviderOrderId, ProviderPaymentId, Status, AmountInPaise
            FROM   dbo.Payments
            WHERE  ProviderOrderId = @providerOrderId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<PaymentRecord>(
            new CommandDefinition(sql, new { providerOrderId }, cancellationToken: ct));
    }

    /// <summary>
    /// Claims the confirmation. <c>Status &lt;&gt; 'Captured'</c> in the WHERE clause is
    /// the entire idempotency mechanism: the browser callback and the Razorpay webhook
    /// both run this, exactly one of them changes a row, and only that one goes on to
    /// decrement stock and send the confirmation email. Returns true for the winner.
    /// </summary>
    public async Task<bool> MarkCapturedAsync(
        string providerOrderId,
        string providerPaymentId,
        string? method,
        string? payloadJson,
        CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Payments
            SET    Status              = 'Captured',
                   ProviderPaymentId   = @providerPaymentId,
                   Method              = ISNULL(@method, Method),
                   ProviderPayloadJson = ISNULL(@payloadJson, ProviderPayloadJson),
                   CapturedAt          = SYSUTCDATETIME(),
                   UpdatedAt           = SYSUTCDATETIME()
            WHERE  ProviderOrderId = @providerOrderId
              AND  Status <> 'Captured';

            SELECT @@ROWCOUNT;
            """;

        await using var conn = await db.OpenAsync(ct);
        var affected = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            sql, new { providerOrderId, providerPaymentId, method, payloadJson }, cancellationToken: ct));

        return affected == 1;
    }

    public async Task MarkFailedAsync(
        string providerOrderId, string? reason, string? payloadJson, CancellationToken ct = default)
    {
        // A captured payment is never downgraded to failed — a late failure webhook
        // after a successful capture must not undo the confirmation.
        const string sql = """
            UPDATE dbo.Payments
            SET    Status              = 'Failed',
                   FailureReason       = @reason,
                   ProviderPayloadJson = ISNULL(@payloadJson, ProviderPayloadJson),
                   FailedAt            = SYSUTCDATETIME(),
                   UpdatedAt           = SYSUTCDATETIME()
            WHERE  ProviderOrderId = @providerOrderId
              AND  Status NOT IN ('Captured', 'Refunded', 'PartiallyRefunded');
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { providerOrderId, reason, payloadJson }, cancellationToken: ct));
    }

    public async Task RecordCashAsync(
        long orderId, long amountInPaise, string? actor, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);

        // ProviderOrderId is unique across payments, and a COD order has exactly
        // one collection, so the order number makes a natural key here.
        await conn.ExecuteAsync(new CommandDefinition(
            """
            INSERT INTO dbo.Payments
                (OrderId, Provider, ProviderOrderId, ProviderPaymentId, Status, Method,
                 AmountInPaise, Currency, CapturedAt)
            SELECT o.OrderId, 'cod', 'cod_' + o.OrderNumber, 'cod_' + o.OrderNumber,
                   'Captured', 'cash', @amountInPaise, 'INR', SYSUTCDATETIME()
            FROM   dbo.Orders o
            WHERE  o.OrderId = @orderId
              AND  NOT EXISTS (SELECT 1 FROM dbo.Payments p
                               WHERE p.OrderId = o.OrderId AND p.Status = 'Captured');
            """,
            new { orderId, amountInPaise }, cancellationToken: ct));
    }
}
