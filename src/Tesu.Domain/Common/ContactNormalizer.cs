using System.Text.RegularExpressions;

namespace Tesu.Domain.Common;

/// <summary>
/// Puts phone numbers and email addresses into one canonical form.
///
/// The unique index on CustomerIdentities only means anything if the same person
/// always normalises to the same string. "+91 98765 43210", "098765 43210" and
/// "9876543210" are one phone; without this they would be three accounts.
/// </summary>
public static partial class ContactNormalizer
{
    [GeneratedRegex(@"\D")]
    private static partial Regex NonDigits();

    [GeneratedRegex(@"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")]
    private static partial Regex EmailShape();

    /// <summary>
    /// Reduces an Indian mobile number to its 10 digits, or returns null if it is not
    /// one. Mirrors the storefront's checkout validation, which strips non-digits and
    /// an optional 91 country code before requiring exactly 10 digits.
    /// </summary>
    public static string? NormalizePhone(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;

        var digits = NonDigits().Replace(input, string.Empty);

        // Drop the country code, and the trunk '0' people prefix when dialling.
        if (digits.Length == 12 && digits.StartsWith("91", StringComparison.Ordinal)) digits = digits[2..];
        else if (digits.Length == 13 && digits.StartsWith("091", StringComparison.Ordinal)) digits = digits[3..];
        else if (digits.Length == 11 && digits.StartsWith('0')) digits = digits[1..];

        if (digits.Length != 10) return null;

        // Indian mobile numbers start 6-9. Anything else is a landline or a typo.
        return digits[0] is >= '6' and <= '9' ? digits : null;
    }

    /// <summary>Lowercased and trimmed, or null if it is not shaped like an address.</summary>
    public static string? NormalizeEmail(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return null;

        var trimmed = input.Trim().ToLowerInvariant();
        return EmailShape().IsMatch(trimmed) ? trimmed : null;
    }

    /// <summary>Normalises by channel. Returns null when the value is invalid for it.</summary>
    public static string? Normalize(string channel, string? value) => channel?.ToLowerInvariant() switch
    {
        "phone" => NormalizePhone(value),
        "email" => NormalizeEmail(value),
        _ => null
    };
}
