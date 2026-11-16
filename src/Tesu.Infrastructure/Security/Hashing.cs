using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace Tesu.Infrastructure.Security;

public sealed class SecurityOptions
{
    public const string SectionName = "Security";

    /// <summary>
    /// Server-side secret mixed into OTP hashes. Because a 6-digit code has only a
    /// million possibilities, a plain SHA-256 of it could be reversed by brute force
    /// in milliseconds if the table ever leaked. Keyed hashing makes the stored value
    /// useless without this pepper, which lives outside the database.
    /// </summary>
    public string OtpPepper { get; set; } = string.Empty;

    public string JwtSigningKey { get; set; } = string.Empty;
    public string JwtIssuer { get; set; } = "tesu-api";
    public string JwtAudience { get; set; } = "tesu";
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 30;

    /// <summary>Failed admin logins before the account locks.</summary>
    public int AdminMaxFailedLogins { get; set; } = 5;
    public int AdminLockoutMinutes { get; set; } = 15;
}

/// <summary>
/// Password hashing for admin accounts.
///
/// ASP.NET Core Identity's stores are EF-based and therefore out of scope here, but
/// its hasher is a standalone class with no persistence attached: PBKDF2-HMAC-SHA512,
/// 100k iterations, 128-bit random salt per user, with built-in support for
/// re-hashing when the format is upgraded. Reusing it is strictly better than
/// hand-rolling one.
/// </summary>
public sealed class AdminPasswordHasher
{
    private readonly PasswordHasher<string> _hasher = new();

    public string Hash(string password) => _hasher.HashPassword(string.Empty, password);

    public PasswordVerificationResult Verify(string hash, string password) =>
        _hasher.VerifyHashedPassword(string.Empty, hash, password);
}

/// <summary>
/// Hashes OTP codes and refresh tokens before they touch the database.
/// </summary>
public sealed class TokenHasher(IOptions<SecurityOptions> options)
{
    private readonly byte[] _pepper = Encoding.UTF8.GetBytes(
        options.Value.OtpPepper is { Length: > 0 } p
            ? p
            : throw new InvalidOperationException(
                "Security:OtpPepper is not configured. Generate a long random value and store it " +
                "in AWS Secrets Manager — never in source control."));

    /// <summary>
    /// Keyed hash of a one-time code, bound to the destination it was issued for so a
    /// code minted for one phone number cannot be replayed against another.
    /// </summary>
    public byte[] HashOtp(string channel, string destination, string code) =>
        HMACSHA256.HashData(_pepper, Encoding.UTF8.GetBytes($"{channel}:{destination}:{code}"));

    /// <summary>
    /// Refresh tokens are already 256 bits of cryptographic randomness, so an
    /// unkeyed SHA-256 is enough — there is no small search space to protect against.
    /// </summary>
    public byte[] HashToken(string token) => SHA256.HashData(Encoding.UTF8.GetBytes(token));

    public static string NewRefreshToken() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    /// <summary>
    /// A numeric code of <paramref name="length"/> digits, drawn from the
    /// cryptographic RNG rather than Random, and allowed to have leading zeros so
    /// every value in the range is equally likely.
    /// </summary>
    public static string NewNumericCode(int length)
    {
        var digits = new char[length];
        for (var i = 0; i < length; i++)
        {
            digits[i] = (char)('0' + RandomNumberGenerator.GetInt32(10));
        }

        return new string(digits);
    }
}
