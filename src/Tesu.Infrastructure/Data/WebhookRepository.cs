using Dapper;
using Microsoft.Data.SqlClient;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Data;

public sealed class WebhookRepository(IDbConnectionFactory db) : IWebhookRepository
{
    /// <summary>
    /// Records an incoming webhook. Razorpay retries delivery until it gets a 2xx,
    /// so the same event arrives repeatedly; the unique index on
    /// (Provider, ProviderEventId) turns a duplicate into a caught constraint
    /// violation and this returns false, meaning "already handled, do nothing".
    /// </summary>
    public async Task<bool> TryRecordAsync(
        string provider,
        string providerEventId,
        string eventType,
        string payloadJson,
        bool signatureValid,
        CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.WebhookEvents
                (Provider, ProviderEventId, EventType, PayloadJson, SignatureValid)
            VALUES
                (@provider, @providerEventId, @eventType, @payloadJson, @signatureValid);
            """;

        try
        {
            await using var conn = await db.OpenAsync(ct);
            await conn.ExecuteAsync(new CommandDefinition(
                sql, new { provider, providerEventId, eventType, payloadJson, signatureValid },
                cancellationToken: ct));

            return true;
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            // 2601 duplicate key in a unique index, 2627 unique constraint violation.
            return false;
        }
    }

    public async Task MarkProcessedAsync(string provider, string providerEventId, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.WebhookEvents
            SET    Status = 'Processed', ProcessedAt = SYSUTCDATETIME(), AttemptCount = AttemptCount + 1
            WHERE  Provider = @provider AND ProviderEventId = @providerEventId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(sql, new { provider, providerEventId }, cancellationToken: ct));
    }

    public async Task MarkFailedAsync(
        string provider, string providerEventId, string error, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.WebhookEvents
            SET    Status = 'Failed', LastError = @error, AttemptCount = AttemptCount + 1
            WHERE  Provider = @provider AND ProviderEventId = @providerEventId;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { provider, providerEventId, error }, cancellationToken: ct));
    }
}
