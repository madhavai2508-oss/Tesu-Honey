using Dapper;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Data;

public sealed class AdminAuthRepository(IDbConnectionFactory db) : IAdminAuthRepository
{
    private const string SelectColumns = """
        SELECT AdminUserId, PublicId, Email, Name, PasswordHash, Role, IsActive,
               FailedLoginCount, LockedUntil, MustChangePassword
        FROM   dbo.AdminUsers
        """;

    public async Task<AdminAccount?> FindByEmailAsync(string email, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<AdminAccount>(new CommandDefinition(
            $"{SelectColumns} WHERE Email = @email;",
            new { email = email.Trim().ToLowerInvariant() }, cancellationToken: ct));
    }

    public async Task<AdminAccount?> FindByIdAsync(int adminUserId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<AdminAccount>(new CommandDefinition(
            $"{SelectColumns} WHERE AdminUserId = @adminUserId;", new { adminUserId }, cancellationToken: ct));
    }

    public async Task RecordLoginSuccessAsync(int adminUserId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE dbo.AdminUsers
            SET    FailedLoginCount = 0, LockedUntil = NULL,
                   LastLoginAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME()
            WHERE  AdminUserId = @adminUserId;
            """, new { adminUserId }, cancellationToken: ct));
    }

    public async Task<int> RecordLoginFailureAsync(
        int adminUserId, DateTime? lockUntilUtc, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.AdminUsers
            SET    FailedLoginCount = FailedLoginCount + 1,
                   LockedUntil      = @lockUntilUtc,
                   UpdatedAt        = SYSUTCDATETIME()
            OUTPUT inserted.FailedLoginCount
            WHERE  AdminUserId = @adminUserId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, new { adminUserId, lockUntilUtc }, cancellationToken: ct));
    }

    public async Task UpdatePasswordAsync(
        int adminUserId, string passwordHash, string passwordPlain, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            UPDATE dbo.AdminUsers
            SET    PasswordHash = @passwordHash, PasswordPlain = @passwordPlain, MustChangePassword = 0,
                   FailedLoginCount = 0, LockedUntil = NULL, UpdatedAt = SYSUTCDATETIME()
            WHERE  AdminUserId = @adminUserId;
            """, new { adminUserId, passwordHash, passwordPlain }, cancellationToken: ct));
    }

    public async Task StoreRefreshTokenAsync(
        int adminUserId, byte[] tokenHash, DateTime expiresAtUtc,
        string? userAgent, string? ipAddress, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition("""
            INSERT INTO dbo.AdminRefreshTokens (AdminUserId, TokenHash, ExpiresAt, UserAgent, IpAddress)
            VALUES (@adminUserId, @tokenHash, @expiresAtUtc, @userAgent, @ipAddress);
            """, new { adminUserId, tokenHash, expiresAtUtc, userAgent, ipAddress }, cancellationToken: ct));
    }

    public async Task<int?> ConsumeRefreshTokenAsync(
        byte[] tokenHash, byte[] replacementHash, DateTime expiresAtUtc, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            DECLARE @adminUserId INT;

            UPDATE dbo.AdminRefreshTokens
            SET    RevokedAt = SYSUTCDATETIME(), ReplacedByHash = @replacementHash,
                   @adminUserId = AdminUserId
            WHERE  TokenHash = @tokenHash
              AND  RevokedAt IS NULL
              AND  ExpiresAt > SYSUTCDATETIME();

            IF @adminUserId IS NOT NULL
                INSERT INTO dbo.AdminRefreshTokens (AdminUserId, TokenHash, ExpiresAt)
                VALUES (@adminUserId, @replacementHash, @expiresAtUtc);

            COMMIT TRANSACTION;
            SELECT @adminUserId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int?>(new CommandDefinition(
            sql, new { tokenHash, replacementHash, expiresAtUtc }, cancellationToken: ct));
    }

    public async Task<int> CreateAsync(
        string email, string name, string passwordHash, string role,
        bool mustChangePassword, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.AdminUsers (Email, Name, PasswordHash, Role, MustChangePassword)
            OUTPUT inserted.AdminUserId
            VALUES (@email, @name, @passwordHash, @role, @mustChangePassword);
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            email = email.Trim().ToLowerInvariant(),
            name,
            passwordHash,
            role,
            mustChangePassword
        }, cancellationToken: ct));
    }

    public async Task<bool> AnyExistsAsync(CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        var count = await conn.ExecuteScalarAsync<int>(
            new CommandDefinition("SELECT COUNT(*) FROM dbo.AdminUsers;", cancellationToken: ct));
        return count > 0;
    }

    public async Task WriteAuditAsync(
        int? adminUserId, string actorEmail, string action, string entityType,
        string? entityId, string? beforeJson, string? afterJson, string? ipAddress,
        CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.AdminAuditLog
                (AdminUserId, ActorEmail, Action, EntityType, EntityId, BeforeJson, AfterJson, IpAddress)
            VALUES
                (@adminUserId, @actorEmail, @action, @entityType, @entityId, @beforeJson, @afterJson, @ipAddress);
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(sql, new
        {
            adminUserId, actorEmail, action, entityType, entityId, beforeJson, afterJson, ipAddress
        }, cancellationToken: ct));
    }
}
