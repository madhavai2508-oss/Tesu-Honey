using System.Data.Common;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed class OutboxRepository(IDbConnectionFactory db) : IOutboxRepository
{
    private const string InsertSql = """
        INSERT INTO dbo.OutboxMessages
            (Channel, Recipient, TemplateKey, PayloadJson, Subject, RelatedEntityType, RelatedEntityId)
        VALUES
            (@Channel, @Recipient, @TemplateKey, @PayloadJson, @Subject, @RelatedEntityType, @RelatedEntityId);
        """;

    /// <summary>
    /// Queues inside the caller's transaction, so the message and the thing it
    /// announces commit together or not at all.
    /// </summary>
    public Task EnqueueAsync(
        OutboxMessage message, DbConnection conn, DbTransaction tx, CancellationToken ct = default) =>
        conn.ExecuteAsync(new CommandDefinition(InsertSql, message, transaction: tx, cancellationToken: ct));

    public async Task EnqueueAsync(OutboxMessage message, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(InsertSql, message, cancellationToken: ct));
    }

    /// <summary>How long a claimed message stays off the queue while it is being sent.</summary>
    private const int LeaseMinutes = 5;

    /*
        Claiming is one statement, and it is a LEASE rather than a status flag.

        One statement, because the obvious version — SELECT the pending rows, then
        UPDATE them — has a gap in which a second worker reads the same rows and the
        customer gets two copies. UPDATE…OUTPUT marks and hands over the row under
        one lock, so only one worker can win it. READPAST lets the other skip busy
        rows instead of queueing behind them.

        A lease, because a status of 'Sending' has no way back. If the process dies
        between the claim and the send — a deploy, a restart, a crash — that row
        stays 'Sending' forever and the email is never sent and never retried, with
        nothing to indicate anything is wrong. Pushing NextAttemptAt forward instead
        means a lost claim simply expires and the message is picked up again.

        The trade is at-least-once rather than exactly-once: a crash after the mail
        server accepted the message but before it was marked Sent will send it
        twice. For an order confirmation that is a duplicate email; for a sign-in
        code it is the same code again. Both are better than silence.
    */
    private const string ClaimSql = """
        UPDATE TOP (@batchSize) m
           SET AttemptCount = m.AttemptCount + 1,
               NextAttemptAt = DATEADD(minute, @leaseMinutes, SYSUTCDATETIME())
        OUTPUT inserted.OutboxMessageId, inserted.Channel, inserted.Recipient,
               inserted.TemplateKey, inserted.PayloadJson, inserted.Subject,
               inserted.AttemptCount, inserted.MaxAttempts
          FROM dbo.OutboxMessages AS m WITH (READPAST, UPDLOCK, ROWLOCK)
         WHERE m.Status = 'Pending'
           AND m.AttemptCount < m.MaxAttempts
           AND (m.NextAttemptAt IS NULL OR m.NextAttemptAt <= SYSUTCDATETIME());
        """;

    public async Task<IReadOnlyList<QueuedMessage>> ClaimDueAsync(
        int batchSize, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);

        var rows = await conn.QueryAsync<QueuedMessage>(
            new CommandDefinition(ClaimSql, new { batchSize, leaseMinutes = LeaseMinutes },
                cancellationToken: ct));

        return [.. rows];
    }

    public async Task MarkSentAsync(long messageId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            """
            UPDATE dbo.OutboxMessages
               SET Status = 'Sent', SentAt = SYSUTCDATETIME(), LastError = NULL
             WHERE OutboxMessageId = @messageId;
            """,
            new { messageId }, cancellationToken: ct));
    }

    public async Task MarkFailedAsync(
        long messageId, string error, DateTime nextAttemptUtc, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);

        // Back to Pending while tries remain, parked as Failed once they run out.
        // A message that will never be retried should look different from one that
        // is merely waiting, or nobody will ever notice the address is wrong.
        await conn.ExecuteAsync(new CommandDefinition(
            """
            UPDATE dbo.OutboxMessages
               SET Status = CASE WHEN AttemptCount >= MaxAttempts THEN 'Failed' ELSE 'Pending' END,
                   LastError = @error,
                   NextAttemptAt = @nextAttemptUtc
             WHERE OutboxMessageId = @messageId;
            """,
            new { messageId, error, nextAttemptUtc }, cancellationToken: ct));
    }
}
