using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Domain.Common;

namespace Tesu.Application.Services;

public sealed record OtpSettings(
    int CodeLength,
    int TtlSeconds,
    int MaxAttempts,
    int ResendCooldownSeconds,
    int MaxPerHour);

/// <summary>
/// The outcome of asking for a code.
///
/// <paramref name="Code"/> is the code itself, in plaintext. It exists so a
/// development build can show it on screen when there is no SMS provider to send
/// it — otherwise nobody can sign in on a laptop without reading the server log.
///
/// It must NEVER be written into an HTTP response outside Development. The API
/// endpoint is the only place that decides, and it checks the environment there.
/// </summary>
public sealed record OtpRequestResult(
    bool Sent, Guid? ChallengeId, string? Error, int? RetryAfterSeconds, string? Code = null);

public sealed record OtpVerifyResult(bool Success, CustomerAccount? Account, string? Error, int? AttemptsLeft);

/// <summary>
/// Passwordless login by email.
///
/// Phone was the better identity on paper — every customer gives one, and an SMS
/// is read. It is not the one in use, and the reason is worth recording: sending
/// OTP SMS in India needs TRAI/DLT registration first, which is weeks of paperwork
/// and cannot be worked around. An email costs nothing and works today.
///
/// The SMS side is built and tested; only the channel changed. Switching back is
/// this constant, the sender's channel, and one settings value — the schema has
/// allowed both since migration 0021.
///
/// Deliberate properties:
///   - codes are stored only as a keyed hash, so the table is useless to a thief;
///   - a code is single-use and dies on the first success, expiry or attempt limit;
///   - throttling is per destination, so one number cannot be flooded and a code
///     cannot be brute-forced across many challenges.
/// </summary>
public sealed class OtpAuthService(
    ICustomerAuthRepository repo,
    IOtpSender sender,
    ISettingsRepository settings,
    IOtpCodeHasher hasher,
    TimeProvider clock,
    ILogger<OtpAuthService> log)
{
    /// <summary>The only sign-in channel. Kept as a constant so the intent is greppable.</summary>
    public const string Channel = "email";

    public async Task<OtpRequestResult> RequestAsync(
        string rawEmail, string? ipAddress, CancellationToken ct = default)
    {
        const string channel = Channel;

        /*
            Normalised before anything else, and stored normalised.

            The same person types Madhav@Gmail.com and madhav@gmail.com on two
            different days. Without lowercasing they would be two accounts, each
            holding half their orders, and both would look broken to the person who
            owns them.
        */
        var destination = ContactNormalizer.NormalizeEmail(rawEmail);
        if (destination is null)
        {
            return new OtpRequestResult(false, null, "Enter a valid email address.", null);
        }

        var config = await LoadSettingsAsync(ct);
        var now = clock.GetUtcNow().UtcDateTime;

        // Resend cooldown — stops a held-down button spamming someone's inbox.
        var lastSentAt = await repo.GetLastChallengeAtAsync(channel, destination, ct);
        if (lastSentAt is { } last)
        {
            var elapsed = (now - last).TotalSeconds;
            if (elapsed < config.ResendCooldownSeconds)
            {
                var wait = (int)Math.Ceiling(config.ResendCooldownSeconds - elapsed);
                return new OtpRequestResult(false, null, $"Please wait {wait} seconds before asking for another code.", wait);
            }
        }

        // Hourly ceiling per destination.
        var recent = await repo.CountRecentChallengesAsync(channel, destination, now.AddHours(-1), ct);
        if (recent >= config.MaxPerHour)
        {
            return new OtpRequestResult(false, null, "Too many codes requested. Please try again in an hour.", 3600);
        }

        var code = hasher.NewCode(config.CodeLength);
        var codeHash = hasher.Hash(channel, destination, code);

        var challengeId = await repo.CreateChallengeAsync(
            channel, destination, "login", codeHash,
            now.AddSeconds(config.TtlSeconds), config.MaxAttempts, ipAddress, ct);

        await sender.SendAsync(destination, code, ct);

        // The code itself is never logged — logs are the one place it would survive
        // in plaintext.
        log.LogInformation("Sign-in code issued to address ending {Tail}", Tail(destination));

        return new OtpRequestResult(true, challengeId, null, config.ResendCooldownSeconds, code);
    }

    public async Task<OtpVerifyResult> VerifyAsync(
        Guid challengeId, string code, CancellationToken ct = default)
    {
        var challenge = await repo.GetChallengeAsync(challengeId, ct);
        if (challenge is null)
        {
            return new OtpVerifyResult(false, null, "That code has expired. Please request a new one.", null);
        }

        var now = clock.GetUtcNow().UtcDateTime;

        if (challenge.ConsumedAt is not null)
        {
            return new OtpVerifyResult(false, null, "That code has already been used.", null);
        }

        if (challenge.ExpiresAt <= now)
        {
            return new OtpVerifyResult(false, null, "That code has expired. Please request a new one.", null);
        }

        if (challenge.AttemptCount >= challenge.MaxAttempts)
        {
            return new OtpVerifyResult(false, null, "Too many incorrect attempts. Please request a new code.", 0);
        }

        var attempts = await repo.RecordAttemptAsync(challenge.OtpChallengeId, ct);

        var expected = hasher.Hash(challenge.Channel, challenge.Destination, code?.Trim() ?? string.Empty);
        if (!hasher.FixedTimeEquals(expected, challenge.CodeHash))
        {
            var left = Math.Max(challenge.MaxAttempts - attempts, 0);

            // Burn the challenge outright on the last failure, so an attacker cannot
            // keep an exhausted one alive and race the expiry.
            if (left == 0) await repo.ConsumeChallengeAsync(challenge.OtpChallengeId, ct);

            return new OtpVerifyResult(false, null, "That code is not right.", left);
        }

        await repo.ConsumeChallengeAsync(challenge.OtpChallengeId, ct);

        var account = await repo.UpsertByIdentityAsync(challenge.Channel, challenge.Destination, ct);

        if (account.IsBlocked)
        {
            return new OtpVerifyResult(false, null, "This account cannot sign in. Please contact us.", null);
        }

        log.LogInformation("Customer {CustomerId} signed in via {Channel}", account.CustomerId, challenge.Channel);

        return new OtpVerifyResult(true, account, null, null);
    }

    private async Task<OtpSettings> LoadSettingsAsync(CancellationToken ct)
    {
        var s = await settings.GetAllAsync(ct);

        return new OtpSettings(
            CodeLength: Int(s, "otp.code_length", 6),
            TtlSeconds: Int(s, "otp.ttl_seconds", 600),
            MaxAttempts: Int(s, "otp.max_attempts", 5),
            ResendCooldownSeconds: Int(s, "otp.resend_cooldown_seconds", 60),
            MaxPerHour: Int(s, "otp.max_per_hour", 5));

        static int Int(IReadOnlyDictionary<string, string> map, string key, int fallback) =>
            map.TryGetValue(key, out var raw) && int.TryParse(raw, out var value) ? value : fallback;
    }

    /// <summary>Last two characters only — enough to correlate logs, not enough to identify.</summary>
    private static string Tail(string destination) =>
        destination.Length <= 2 ? "**" : destination[^2..];
}

/// <summary>
/// Keeps OTP hashing behind an interface so the Application layer does not depend on
/// a crypto implementation.
/// </summary>
public interface IOtpCodeHasher
{
    string NewCode(int length);
    byte[] Hash(string channel, string destination, string code);
    bool FixedTimeEquals(byte[] a, byte[] b);
}
