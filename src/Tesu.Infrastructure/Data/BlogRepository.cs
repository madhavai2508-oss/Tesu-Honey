using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

/// <summary>Blog posts: the public list and the admin screen's reads and writes.</summary>
public sealed class BlogRepository(IDbConnectionFactory db) : IBlogRepository
{
    private const string Columns =
        "BlogPostId, Slug, Title, Excerpt, Body, CoverImageUrl, IsPublished, PublishedAt, CreatedAt, UpdatedAt, SeoTitle, SeoDescription, Keywords, CoverImageAlt, NoIndex";

    public async Task<IReadOnlyList<BlogPostSummary>> ListPublishedAsync(CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return (await conn.QueryAsync<BlogPostSummary>(new CommandDefinition(
            "SELECT Slug, Title, Excerpt, CoverImageUrl, CoverImageAlt, Keywords, NoIndex, PublishedAt, UpdatedAt FROM dbo.BlogPosts WHERE IsPublished = 1 ORDER BY PublishedAt DESC, BlogPostId DESC;",
            cancellationToken: ct))).ToList();
    }

    public async Task<BlogPostRow?> GetPublishedAsync(string slug, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<BlogPostRow>(new CommandDefinition(
            $"SELECT {Columns} FROM dbo.BlogPosts WHERE Slug = @slug AND IsPublished = 1;", new { slug }, cancellationToken: ct));
    }

    public async Task<IReadOnlyList<BlogPostRow>> ListAllAsync(CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return (await conn.QueryAsync<BlogPostRow>(new CommandDefinition(
            $"SELECT {Columns} FROM dbo.BlogPosts ORDER BY CreatedAt DESC, BlogPostId DESC;", cancellationToken: ct))).ToList();
    }

    public async Task<BlogPostRow?> GetAsync(int blogPostId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<BlogPostRow>(new CommandDefinition(
            $"SELECT {Columns} FROM dbo.BlogPosts WHERE BlogPostId = @blogPostId;", new { blogPostId }, cancellationToken: ct));
    }

    public async Task<bool> SlugExistsAsync(string slug, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM dbo.BlogPosts WHERE Slug = @slug;", new { slug }, cancellationToken: ct)) > 0;
    }

    public async Task<int> CreateAsync(string slug, SaveBlogPostRequest p, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.BlogPosts (Slug, Title, Excerpt, Body, CoverImageUrl, IsPublished, PublishedAt, SeoTitle, SeoDescription, Keywords, CoverImageAlt, NoIndex)
            OUTPUT INSERTED.BlogPostId
            VALUES (@slug, @Title, @Excerpt, @Body, @CoverImageUrl, @IsPublished,
                    CASE WHEN @PublishedAt IS NOT NULL THEN @PublishedAt WHEN @IsPublished = 1 THEN SYSUTCDATETIME() END,
                    @SeoTitle, @SeoDescription, @Keywords, @CoverImageAlt, @NoIndex);
            """;
        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, Args(p, slug), cancellationToken: ct));
    }

    public async Task<bool> UpdateAsync(int blogPostId, SaveBlogPostRequest p, CancellationToken ct = default)
    {
        // Slug is not in the SET list: a post's address never changes, so shared links keep working.
        // PublishedAt: the admin's date when one is sent; otherwise set the first time it goes live and
        // kept if it is later unpublished and republished.
        const string sql = """
            UPDATE dbo.BlogPosts
            SET    Title = @Title, Excerpt = @Excerpt, Body = @Body, CoverImageUrl = @CoverImageUrl,
                   IsPublished = @IsPublished,
                   SeoTitle = @SeoTitle, SeoDescription = @SeoDescription, Keywords = @Keywords, CoverImageAlt = @CoverImageAlt, NoIndex = @NoIndex,
                   PublishedAt = CASE WHEN @PublishedAt IS NOT NULL THEN @PublishedAt
                                      WHEN @IsPublished = 1 AND PublishedAt IS NULL THEN SYSUTCDATETIME()
                                      ELSE PublishedAt END,
                   UpdatedAt = SYSUTCDATETIME()
            WHERE  BlogPostId = @blogPostId;
            """;
        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteAsync(new CommandDefinition(sql, Args(p, null, blogPostId), cancellationToken: ct)) > 0;
    }

    public async Task<bool> DeleteAsync(int blogPostId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteAsync(new CommandDefinition(
            "DELETE FROM dbo.BlogPosts WHERE BlogPostId = @blogPostId;", new { blogPostId }, cancellationToken: ct)) > 0;
    }

    private static object Args(SaveBlogPostRequest p, string? slug, int blogPostId = 0) => new
    {
        slug, blogPostId,
        Title = p.Title.Trim(),
        Excerpt = string.IsNullOrWhiteSpace(p.Excerpt) ? null : p.Excerpt.Trim(),
        Body = p.Body.Trim(),
        CoverImageUrl = string.IsNullOrWhiteSpace(p.CoverImageUrl) ? null : p.CoverImageUrl.Trim(),
        p.IsPublished,
        p.PublishedAt,
        SeoTitle = Clean(p.SeoTitle),
        SeoDescription = Clean(p.SeoDescription),
        Keywords = Clean(p.Keywords),
        CoverImageAlt = Clean(p.CoverImageAlt),
        p.NoIndex
    };

    /// <summary>Trimmed, and null when empty, so "use the default" is one state and not two.</summary>
    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
