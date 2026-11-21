using System.Text;
using System.Text.RegularExpressions;

namespace Tesu.Domain.Content;

/// <summary>Slug and field rules for blog posts. One place, so the admin screen and the API cannot disagree.</summary>
public static partial class BlogRules
{
    public const int MaxTitle = 160, MaxExcerpt = 320, MaxSlug = 120, MaxUrl = 500, MaxSeoTitle = 160, MaxSeoDescription = 320, MaxKeywords = 300, MaxAlt = 200;

    public const int MaxImageBytes = 5 * 1024 * 1024;

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NotSlugChars();

    /// <summary>
    /// The picture type, read from the file's first bytes (never its name), or null when it is not a
    /// JPEG, PNG, GIF or WebP. SVG is left out on purpose: it can carry a script.
    /// </summary>
    public static string? ImageContentType(ReadOnlySpan<byte> d) =>
        d.Length >= 3 && d[0] == 0xFF && d[1] == 0xD8 && d[2] == 0xFF ? "image/jpeg"
        : d.Length >= 8 && d[..8].SequenceEqual<byte>([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) ? "image/png"
        : d.Length >= 6 && (d[..6].SequenceEqual("GIF87a"u8) || d[..6].SequenceEqual("GIF89a"u8)) ? "image/gif"
        : d.Length >= 12 && d[..4].SequenceEqual("RIFF"u8) && d[8..12].SequenceEqual("WEBP"u8) ? "image/webp"
        : null;

    /// <summary>"Why Mustard Honey?" becomes "why-mustard-honey". Empty when nothing usable is left.</summary>
    public static string Slugify(string? text)
    {
        var s = NotSlugChars().Replace((text ?? "").Trim().ToLowerInvariant(), "-").Trim('-');
        return s.Length > MaxSlug ? s[..MaxSlug].Trim('-') : s;
    }

    /// <summary>An https/http link, or an address on this site ("/images/..."). Nothing else: no javascript:, data: or //host.</summary>
    public static bool IsSafeUrl(string? url) =>
        !string.IsNullOrWhiteSpace(url) && url.Length <= MaxUrl &&
        ((url.StartsWith('/') && !url.StartsWith("//")) ||
         (Uri.TryCreate(url, UriKind.Absolute, out var u) && (u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeHttp)));

    public static Dictionary<string, string[]> Validate(
        string? title, string? excerpt, string? body, string? coverImageUrl, DateTime? publishedAt = null,
        string? seoTitle = null, string? seoDescription = null, string? keywords = null, string? coverImageAlt = null)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(title)) e["title"] = ["Enter a title."];
        else if (title.Trim().Length > MaxTitle) e["title"] = [$"Keep the title under {MaxTitle} characters."];
        else if (Slugify(title).Length == 0) e["title"] = ["The title needs at least one letter or number."];
        if (excerpt is { } x && x.Trim().Length > MaxExcerpt) e["excerpt"] = [$"Keep the summary under {MaxExcerpt} characters."];
        if (string.IsNullOrWhiteSpace(body)) e["body"] = ["Write the post."];
        if (!string.IsNullOrWhiteSpace(coverImageUrl) && !IsSafeUrl(coverImageUrl.Trim()))
            e["coverImageUrl"] = ["The picture must be an https link or a /path on the site."];
        if (seoTitle?.Trim().Length > MaxSeoTitle) e["seoTitle"] = [$"Keep the search title under {MaxSeoTitle} characters."];
        if (seoDescription?.Trim().Length > MaxSeoDescription) e["seoDescription"] = [$"Keep the search description under {MaxSeoDescription} characters."];
        if (keywords?.Trim().Length > MaxKeywords) e["keywords"] = [$"Keep the keywords under {MaxKeywords} characters."];
        if (coverImageAlt?.Trim().Length > MaxAlt) e["coverImageAlt"] = [$"Keep the picture description under {MaxAlt} characters."];
        // A day of slack so a date picked today is never "the future" in a timezone ahead of UTC.
        if (publishedAt is { } d && (d.Kind == DateTimeKind.Local ? d.ToUniversalTime() : d) > DateTime.UtcNow.AddDays(1))
            e["publishedAt"] = ["The date cannot be in the future."];
        return e;
    }
}
