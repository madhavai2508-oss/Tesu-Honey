using System.Security.Claims;
using System.Text.Json;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Content;

namespace Tesu.Api.Endpoints;

/// <summary>Blog: published posts for shoppers, and the Blog screen in the admin portal.</summary>
public static class BlogEndpoints
{
    public static void MapBlogEndpoints(this IEndpointRouteBuilder app)
    {
        // ---- Public: published posts only ----
        app.MapGet("/api/blog", async (IBlogRepository blog, HttpContext http, CancellationToken ct) =>
        {
            http.Response.Headers.CacheControl = "public, max-age=60";
            return Results.Ok(await blog.ListPublishedAsync(ct));
        })
        .WithTags("Blog").WithSummary("Published posts, newest first.");

        app.MapGet("/api/blog/{slug}", async (string slug, IBlogRepository blog, HttpContext http, CancellationToken ct) =>
        {
            var post = await blog.GetPublishedAsync(slug, ct);
            if (post is null) return Results.NotFound();
            http.Response.Headers.CacheControl = "public, max-age=60";
            // Shoppers get the published view only: no id, no draft flag, no creation date. UpdatedAt is for search engines (dateModified).
            return Results.Ok(new
            {
                post.Slug, post.Title, post.Excerpt, post.Body, post.CoverImageUrl, post.CoverImageAlt, post.PublishedAt, post.UpdatedAt,
                post.SeoTitle, post.SeoDescription, post.Keywords, post.NoIndex
            });
        })
        .WithTags("Blog").WithSummary("One published post. A draft is not found.");

        // ---- Admin ----
        var admin = app.MapGroup("/api/admin/blog").WithTags("Admin blog").RequireAuthorization("AdminManage");

        // The caller sends a bearer token, not a cookie, so there is no request to forge: antiforgery is off for the upload.
        admin.MapPost("/images", async (IFormFile file, ClaimsPrincipal user, IBlogImageStore images,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            if (!images.IsConfigured)
                return Results.Problem("Picture storage is not set up yet: the S3 bucket is missing from the server settings.",
                    statusCode: StatusCodes.Status503ServiceUnavailable);
            if (file.Length == 0) return Results.Problem("The file is empty.", statusCode: StatusCodes.Status400BadRequest);
            if (file.Length > BlogRules.MaxImageBytes)
                return Results.Problem("A picture can be up to 5 MB. Make it smaller and try again.", statusCode: StatusCodes.Status400BadRequest);

            await using var stream = file.OpenReadStream();
            using var buffer = new MemoryStream((int)file.Length);
            await stream.CopyToAsync(buffer, ct);
            var data = buffer.ToArray();

            var contentType = BlogRules.ImageContentType(data);
            if (contentType is null)
                return Results.Problem("Use a JPG, PNG, WebP or GIF picture.", statusCode: StatusCodes.Status400BadRequest);

            var url = await images.SaveAsync(data, contentType, ct);
            await AdminProductEndpoints.WriteAudit(audit, user, http, "Blog.ImageUploaded", null, null, url, ct);
            return Results.Ok(new { url });
        })
        .DisableAntiforgery()
        .WithSummary("Uploads one picture (JPG, PNG, WebP or GIF, up to 5 MB) to S3. The https address it returns goes in a post's cover or body.");

        admin.MapGet("/", async (IBlogRepository blog, CancellationToken ct) => Results.Ok(await blog.ListAllAsync(ct)))
            .WithSummary("Every post, drafts included.");

        admin.MapPost("/", async (SaveBlogPostRequest r, ClaimsPrincipal user, IBlogRepository blog,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            var errors = BlogRules.Validate(r.Title, r.Excerpt, r.Body, r.CoverImageUrl, r.PublishedAt, r.SeoTitle, r.SeoDescription, r.Keywords, r.CoverImageAlt);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            // Same title twice gets -2, -3 ... instead of an error.
            var baseSlug = BlogRules.Slugify(r.Title); var slug = baseSlug;
            for (var n = 2; await blog.SlugExistsAsync(slug, ct); n++) slug = $"{baseSlug}-{n}";

            var id = await blog.CreateAsync(slug, r, ct);
            await AdminProductEndpoints.WriteAudit(audit, user, http, "Blog.Created", id.ToString(), null, JsonSerializer.Serialize(r), ct);
            return Results.Created($"/api/admin/blog/{id}", await blog.GetAsync(id, ct));
        })
        .WithSummary("Creates a post. The address is made from the title and cannot be changed later.");

        admin.MapPut("/{blogPostId:int}", async (int blogPostId, SaveBlogPostRequest r, ClaimsPrincipal user, IBlogRepository blog,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            var before = await blog.GetAsync(blogPostId, ct);
            if (before is null) return Results.NotFound();
            var errors = BlogRules.Validate(r.Title, r.Excerpt, r.Body, r.CoverImageUrl, r.PublishedAt, r.SeoTitle, r.SeoDescription, r.Keywords, r.CoverImageAlt);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            await blog.UpdateAsync(blogPostId, r, ct);
            await AdminProductEndpoints.WriteAudit(audit, user, http, "Blog.Updated", blogPostId.ToString(),
                JsonSerializer.Serialize(before with { Body = "" }), JsonSerializer.Serialize(r with { Body = "" }), ct);
            return Results.Ok(await blog.GetAsync(blogPostId, ct));
        })
        .WithSummary("Replaces a post. Switching IsPublished off takes it off the site; the address stays reserved.");

        admin.MapDelete("/{blogPostId:int}", async (int blogPostId, ClaimsPrincipal user, IBlogRepository blog,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            var before = await blog.GetAsync(blogPostId, ct);
            if (before is null) return Results.NotFound();
            await blog.DeleteAsync(blogPostId, ct);
            await AdminProductEndpoints.WriteAudit(audit, user, http, "Blog.Deleted", blogPostId.ToString(),
                JsonSerializer.Serialize(before with { Body = "" }), null, ct);
            return Results.NoContent();
        })
        .WithSummary("Deletes a post for good. To hide it, switch it off instead.");
    }
}
