using Tesu.Domain.Content;
using Xunit;

namespace Tesu.Tests;

public class BlogRulesTests
{
    [Theory]
    [InlineData("Why Mustard Honey?", "why-mustard-honey")]
    [InlineData("  Spring -- Harvest 2026!  ", "spring-harvest-2026")]
    [InlineData("!!!", "")]
    public void Slug_is_lower_case_words_joined_by_dashes(string title, string slug) =>
        Assert.Equal(slug, BlogRules.Slugify(title));

    [Theory]
    [InlineData("https://cdn.example.com/a.png", true)]
    [InlineData("/images/blog/a.png", true)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("data:text/html;base64,AAAA", false)]
    [InlineData("//evil.example/a.png", false)]
    [InlineData("", false)]
    public void Only_https_http_or_site_paths_are_safe_urls(string url, bool ok) =>
        Assert.Equal(ok, BlogRules.IsSafeUrl(url));

    [Fact]
    public void Validate_flags_empty_title_and_body_and_a_bad_cover() =>
        Assert.Equal(["body", "coverImageUrl", "title"],
            BlogRules.Validate("  ", null, "", "javascript:x").Keys.Order().ToArray());

    [Fact]
    public void Picture_type_comes_from_the_first_bytes_not_the_name()
    {
        Assert.Equal("image/jpeg", BlogRules.ImageContentType([0xFF, 0xD8, 0xFF, 0xE0, 0, 0]));
        Assert.Equal("image/png", BlogRules.ImageContentType([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0]));
        Assert.Equal("image/gif", BlogRules.ImageContentType("GIF89a...."u8));
        Assert.Equal("image/webp", BlogRules.ImageContentType("RIFF\0\0\0\0WEBPVP8 "u8));
        Assert.Null(BlogRules.ImageContentType("<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>"u8));
        Assert.Null(BlogRules.ImageContentType("<?php echo 1; ?>"u8));
        Assert.Null(BlogRules.ImageContentType([]));
    }

    [Fact]
    public void Post_date_may_be_in_the_past_but_not_the_future()
    {
        Assert.Empty(BlogRules.Validate("Hello", null, "Body", null, DateTime.UtcNow.AddYears(-1)));
        Assert.Equal(["publishedAt"], BlogRules.Validate("Hello", null, "Body", null, DateTime.UtcNow.AddDays(30)).Keys);
    }

    [Fact]
    public void Search_fields_are_optional_but_have_length_limits()
    {
        Assert.Empty(BlogRules.Validate("Hello", null, "Body", null, null, "A title", "A description", "honey, tulsi", "A jar of honey"));
        Assert.Equal(["coverImageAlt", "keywords", "seoDescription", "seoTitle"],
            BlogRules.Validate("Hello", null, "Body", null, null,
                new string('t', 161), new string('d', 321), new string('k', 301), new string('a', 201)).Keys.Order().ToArray());
    }

    [Fact]
    public void Validate_accepts_a_good_post_with_no_cover() =>
        Assert.Empty(BlogRules.Validate("Hello", null, "Body text", null));
}
