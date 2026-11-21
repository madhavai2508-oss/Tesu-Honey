namespace Tesu.Application.Contracts;

/// <summary>A post as the blog list shows it.</summary>
public sealed record BlogPostSummary(
    string Slug, string Title, string? Excerpt, string? CoverImageUrl, string? CoverImageAlt, string? Keywords,
    bool NoIndex, DateTime? PublishedAt, DateTime UpdatedAt);

/// <summary>A whole post. Admin rows also carry the draft state and dates.</summary>
public sealed record BlogPostRow(
    int BlogPostId, string Slug, string Title, string? Excerpt, string Body, string? CoverImageUrl,
    bool IsPublished, DateTime? PublishedAt, DateTime CreatedAt, DateTime UpdatedAt,
    string? SeoTitle, string? SeoDescription, string? Keywords, string? CoverImageAlt, bool NoIndex);

/// <summary>
/// What an admin sets. A full replace on update. The slug is made from the title on create and never changes after.
/// PublishedAt is the date shown on the post: null keeps the current one (or uses now the first time the post goes live).
/// The Seo* fields, Keywords, CoverImageAlt and NoIndex are the search-engine settings (see 0037_BlogSeo.sql); empty = use the defaults.
/// </summary>
public sealed record SaveBlogPostRequest(
    string Title, string? Excerpt, string Body, string? CoverImageUrl, bool IsPublished, DateTime? PublishedAt = null,
    string? SeoTitle = null, string? SeoDescription = null, string? Keywords = null, string? CoverImageAlt = null, bool NoIndex = false);
