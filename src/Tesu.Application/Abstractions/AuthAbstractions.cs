namespace Tesu.Application.Abstractions;

/// <summary>
/// <paramref name="Phone"/> is contact data only — collected at checkout, never used
/// to authenticate. Null until the customer has placed an order.
/// </summary>
public sealed record CustomerAccount(
    long CustomerId, Guid PublicId, string? Name, string? Phone, bool IsBlocked);

public sealed record AdminAccount(
    int AdminUserId,
    Guid PublicId,
    string Email,
    string Name,
    string PasswordHash,
    string Role,
    bool IsActive,
    int FailedLoginCount,
    DateTime? LockedUntil,
    bool MustChangePassword);

public sealed record OtpChallengeRecord(
    long OtpChallengeId,
    Guid PublicId,
    string Channel,
    string Destination,
    byte[] CodeHash,
    DateTime ExpiresAt,
    int AttemptCount,
    int MaxAttempts,
    DateTime? ConsumedAt);

public interface ICustomerAuthRepository
{
    Task<Guid> CreateChallengeAsync(
        string channel, string destination, string purpose, byte[] codeHash,
        DateTime expiresAtUtc, int maxAttempts, string? ipAddress, CancellationToken ct = default);

    Task<OtpChallengeRecord?> GetChallengeAsync(Guid publicId, CancellationToken ct = default);

    /// <summary>Increments the attempt counter. Returns the new count.</summary>
    Task<int> RecordAttemptAsync(long challengeId, CancellationToken ct = default);

    /// <summary>Burns the challenge so a code can never be replayed.</summary>
    Task ConsumeChallengeAsync(long challengeId, CancellationToken ct = default);

    /// <summary>How many codes went to this destination in the given window — the resend throttle.</summary>
    Task<int> CountRecentChallengesAsync(
        string channel, string destination, DateTime sinceUtc, CancellationToken ct = default);

    Task<DateTime?> GetLastChallengeAtAsync(string channel, string destination, CancellationToken ct = default);

    /// <summary>
    /// Finds the account owning a verified contact point, creating one if this is a
    /// first sign-in. Also claims any guest orders placed with the same contact.
    /// </summary>
    /// <summary>
    /// Resolves (or creates) the account for a just-verified email address, and
    /// claims any guest orders placed with it.
    /// </summary>
    Task<CustomerAccount> UpsertByIdentityAsync(
        string channel, string destination, CancellationToken ct = default);

    Task StoreRefreshTokenAsync(
        long customerId, byte[] tokenHash, DateTime expiresAtUtc,
        string? userAgent, string? ipAddress, CancellationToken ct = default);

    Task<long?> ConsumeRefreshTokenAsync(byte[] tokenHash, byte[] replacementHash, DateTime expiresAtUtc, CancellationToken ct = default);

    Task RevokeAllRefreshTokensAsync(long customerId, CancellationToken ct = default);
}

public interface IAdminAuthRepository
{
    Task<AdminAccount?> FindByEmailAsync(string email, CancellationToken ct = default);
    Task<AdminAccount?> FindByIdAsync(int adminUserId, CancellationToken ct = default);
    Task RecordLoginSuccessAsync(int adminUserId, CancellationToken ct = default);
    Task<int> RecordLoginFailureAsync(int adminUserId, DateTime? lockUntilUtc, CancellationToken ct = default);
    Task UpdatePasswordAsync(int adminUserId, string passwordHash, string passwordPlain, CancellationToken ct = default);

    Task StoreRefreshTokenAsync(
        int adminUserId, byte[] tokenHash, DateTime expiresAtUtc,
        string? userAgent, string? ipAddress, CancellationToken ct = default);

    Task<int?> ConsumeRefreshTokenAsync(byte[] tokenHash, byte[] replacementHash, DateTime expiresAtUtc, CancellationToken ct = default);

    Task<int> CreateAsync(
        string email, string name, string passwordHash, string role,
        bool mustChangePassword, CancellationToken ct = default);

    Task<bool> AnyExistsAsync(CancellationToken ct = default);

    Task WriteAuditAsync(
        int? adminUserId, string actorEmail, string action, string entityType,
        string? entityId, string? beforeJson, string? afterJson, string? ipAddress,
        CancellationToken ct = default);
}

/// <summary>
/// Delivers a one-time sign-in code by email. Implementations queue to the outbox
/// rather than calling a provider inline.
/// </summary>
public interface IOtpSender
{
    Task SendAsync(string emailAddress, string code, CancellationToken ct = default);
}
