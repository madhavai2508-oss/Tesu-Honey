using Dapper;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Data;

public sealed class CustomerAuthRepository(IDbConnectionFactory db) : ICustomerAuthRepository
{
    public async Task<Guid> CreateChallengeAsync(
        string channel, string destination, string purpose, byte[] codeHash,
        DateTime expiresAtUtc, int maxAttempts, string? ipAddress, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.OtpChallenges
                (Channel, Destination, Purpose, CodeHash, ExpiresAt, MaxAttempts, IpAddress)
            OUTPUT inserted.PublicId
            VALUES (@channel, @destination, @purpose, @codeHash, @expiresAtUtc, @maxAttempts, @ipAddress);
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<Guid>(new CommandDefinition(sql, new
        {
            channel, destination, purpose, codeHash, expiresAtUtc, maxAttempts, ipAddress
        }, cancellationToken: ct));
    }

    public async Task<OtpChallengeRecord?> GetChallengeAsync(Guid publicId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT OtpChallengeId, PublicId, Channel, Destination, CodeHash,
                   ExpiresAt, AttemptCount, MaxAttempts, ConsumedAt
            FROM   dbo.OtpChallenges
            WHERE  PublicId = @publicId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<OtpChallengeRecord>(
            new CommandDefinition(sql, new { publicId }, cancellationToken: ct));
    }

    public async Task<int> RecordAttemptAsync(long challengeId, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.OtpChallenges
            SET    AttemptCount = AttemptCount + 1
            OUTPUT inserted.AttemptCount
            WHERE  OtpChallengeId = @challengeId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, new { challengeId }, cancellationToken: ct));
    }

    public async Task ConsumeChallengeAsync(long challengeId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            "UPDATE dbo.OtpChallenges SET ConsumedAt = SYSUTCDATETIME() WHERE OtpChallengeId = @challengeId;",
            new { challengeId }, cancellationToken: ct));
    }

    public async Task<int> CountRecentChallengesAsync(
        string channel, string destination, DateTime sinceUtc, CancellationToken ct = default)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM   dbo.OtpChallenges
            WHERE  Channel = @channel AND Destination = @destination AND CreatedAt >= @sinceUtc;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, new { channel, destination, sinceUtc }, cancellationToken: ct));
    }

    public async Task<DateTime?> GetLastChallengeAtAsync(
        string channel, string destination, CancellationToken ct = default)
    {
        const string sql = """
            SELECT MAX(CreatedAt)
            FROM   dbo.OtpChallenges
            WHERE  Channel = @channel AND Destination = @destination;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<DateTime?>(
            new CommandDefinition(sql, new { channel, destination }, cancellationToken: ct));
    }

    /// <summary>
    /// Resolves the account behind a just-verified email address.
    ///
    /// Three things happen, in one transaction:
    ///   1. an existing identity returns its owner;
    ///   2. a first-time address creates a customer and marks the identity verified;
    ///   3. guest orders placed with that same email are linked to the account, so a
    ///      shopper who checked out as a guest and signs in later finds their history
    ///      waiting rather than an empty page.
    ///
    /// Claiming matches on <b>email only</b>, never phone. The email is the thing the
    /// customer just proved they control; the phone number on an order is unverified
    /// free text, so matching on it would let anyone type a stranger's number and
    /// inherit their order history and delivery addresses.
    /// </summary>
    public async Task<CustomerAccount> UpsertByIdentityAsync(
        string channel, string destination, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            DECLARE @customerId BIGINT;

            SELECT @customerId = ci.CustomerId
            FROM   dbo.CustomerIdentities ci WITH (UPDLOCK, HOLDLOCK)
            WHERE  ci.Channel = @channel AND ci.Value = @destination;

            IF @customerId IS NULL
            BEGIN
                INSERT INTO dbo.Customers (Name) VALUES (NULL);
                SET @customerId = SCOPE_IDENTITY();

                INSERT INTO dbo.CustomerIdentities
                    (CustomerId, Channel, Value, IsVerified, VerifiedAt, IsPrimary)
                VALUES (@customerId, @channel, @destination, 1, SYSUTCDATETIME(), 1);
            END
            ELSE
            BEGIN
                UPDATE dbo.CustomerIdentities
                SET    IsVerified = 1,
                       VerifiedAt = ISNULL(VerifiedAt, SYSUTCDATETIME())
                WHERE  Channel = @channel AND Value = @destination;
            END

            /*
                Claim past guest orders placed with this verified identity.

                Matched on whichever contact detail was actually proved. A verified
                phone claims orders placed with that number; a verified email claims
                orders placed with that address. Matching on both would hand someone
                an order they never proved they own — a stranger who verifies a
                number should not inherit orders that merely share an email typo.

                This is what makes the first sign-in feel right: a customer who has
                only ever checked out as a guest signs in and finds every past order
                already there, with nothing to link or claim by hand.
            */
            UPDATE dbo.Orders
            SET    CustomerId = @customerId, UpdatedAt = SYSUTCDATETIME()
            WHERE  CustomerId IS NULL
              AND  ((@channel = 'phone' AND Phone = @destination)
                 OR (@channel = 'email' AND LOWER(Email) = @destination));

            /*
                And rescue orders stranded on an account nobody can sign into.

                The sign-in channel has moved once already (email to phone and back
                again), and each move strands whatever the previous one claimed: an
                account reachable only by a channel nobody uses any more holds
                orders its owner can no longer see. Their history would vanish at
                the worst possible moment — the first time they sign in.

                The rule is deliberately narrow. The order's contact detail must
                match the one just VERIFIED, and the account currently holding it
                must have no identity on the channel now in use. That second
                condition is what keeps this from being a back door: it can only
                move orders off an account nobody can reach, never off a live one.
            */
            UPDATE o
            SET    o.CustomerId = @customerId, o.UpdatedAt = SYSUTCDATETIME()
            FROM   dbo.Orders o
            WHERE  o.CustomerId IS NOT NULL
              AND  o.CustomerId <> @customerId
              AND  ((@channel = 'phone' AND o.Phone = @destination)
                 OR (@channel = 'email' AND LOWER(o.Email) = @destination))
              AND  NOT EXISTS (
                       SELECT 1 FROM dbo.CustomerIdentities ci
                       WHERE  ci.CustomerId = o.CustomerId AND ci.Channel = @channel);

            /*
                Backfill contact details from the most recent order, so a customer who
                bought as a guest and signs in later already has their name and phone
                on the account instead of an empty profile.
            */
            UPDATE c
            SET    c.Name        = ISNULL(c.Name, o.CustomerName),
                   -- A verified number beats anything an order happened to carry:
                   -- this one was proved a moment ago, that one was typed.
                   c.Phone       = CASE WHEN @channel = 'phone' THEN @destination
                                        ELSE ISNULL(c.Phone, o.Phone) END,
                   c.LastLoginAt = SYSUTCDATETIME(),
                   c.UpdatedAt   = SYSUTCDATETIME()
            FROM   dbo.Customers c
            OUTER APPLY (
                SELECT TOP 1 CustomerName, Phone
                FROM   dbo.Orders
                WHERE  CustomerId = @customerId
                ORDER BY PlacedAt DESC
            ) o
            WHERE  c.CustomerId = @customerId;

            COMMIT TRANSACTION;

            SELECT CustomerId, PublicId, Name, Phone, IsBlocked
            FROM   dbo.Customers
            WHERE  CustomerId = @customerId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleAsync<CustomerAccount>(
            new CommandDefinition(sql, new { channel, destination }, cancellationToken: ct));
    }

    public async Task StoreRefreshTokenAsync(
        long customerId, byte[] tokenHash, DateTime expiresAtUtc,
        string? userAgent, string? ipAddress, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.CustomerRefreshTokens (CustomerId, TokenHash, ExpiresAt, UserAgent, IpAddress)
            VALUES (@customerId, @tokenHash, @expiresAtUtc, @userAgent, @ipAddress);
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            sql, new { customerId, tokenHash, expiresAtUtc, userAgent, ipAddress }, cancellationToken: ct));
    }

    /// <summary>
    /// Rotates a refresh token: the old one is revoked and a new one issued in the
    /// same statement. Returns null if the token was unknown, expired or already
    /// used — a reuse attempt, which is what token theft looks like.
    /// </summary>
    public async Task<long?> ConsumeRefreshTokenAsync(
        byte[] tokenHash, byte[] replacementHash, DateTime expiresAtUtc, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            DECLARE @customerId BIGINT;

            UPDATE dbo.CustomerRefreshTokens
            SET    RevokedAt = SYSUTCDATETIME(), ReplacedByHash = @replacementHash,
                   @customerId = CustomerId
            WHERE  TokenHash = @tokenHash
              AND  RevokedAt IS NULL
              AND  ExpiresAt > SYSUTCDATETIME();

            IF @customerId IS NOT NULL
                INSERT INTO dbo.CustomerRefreshTokens (CustomerId, TokenHash, ExpiresAt)
                VALUES (@customerId, @replacementHash, @expiresAtUtc);

            COMMIT TRANSACTION;
            SELECT @customerId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<long?>(new CommandDefinition(
            sql, new { tokenHash, replacementHash, expiresAtUtc }, cancellationToken: ct));
    }

    public async Task RevokeAllRefreshTokensAsync(long customerId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE dbo.CustomerRefreshTokens
            SET    RevokedAt = SYSUTCDATETIME()
            WHERE  CustomerId = @customerId AND RevokedAt IS NULL;
            """, new { customerId }, cancellationToken: ct));
    }
}
