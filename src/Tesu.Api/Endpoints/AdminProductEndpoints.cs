using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Common;
using Tesu.Domain.Pricing;

namespace Tesu.Api.Endpoints;

public sealed record SetImageRequest(string Role, string Url, string? AltText);

/// <summary>
/// Product aur stock management — admin portal ka Products screen.
///
/// Har badlaav AdminAuditLog mein jaata hai (kisne, kab, pehle kya tha, ab kya
/// hai), kyunki price aur stock wo cheezein hain jinpe baad mein sawaal uthta
/// hai: "ye 800 se 900 kab hua?"
/// </summary>
public static partial class AdminProductEndpoints
{
    [GeneratedRegex("^[a-z0-9]+(-[a-z0-9]+)*$")]
    private static partial Regex SlugShape();

    public static void MapAdminProductEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin/products")
            .WithTags("Admin products")
            .RequireAuthorization("AdminManage");

        group.MapGet("/", async (
            string? search, IProductAdminRepository products, CancellationToken ct) =>
            Results.Ok(await products.ListAsync(search, ct)))
            .WithSummary("Saare products — inactive bhi — stock ke saath.");

        group.MapGet("/{productId:int}", async (
            int productId, IProductAdminRepository products, CancellationToken ct) =>
        {
            var product = await products.GetAsync(productId, ct);
            return product is null ? Results.NotFound() : Results.Ok(product);
        })
        .WithSummary("Ek product ki poori detail.");

        group.MapPost("/", async (
            CreateProductRequest request,
            ClaimsPrincipal user,
            IProductAdminRepository products,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            var errors = ValidateNew(request);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            if (await products.SlugExistsAsync(request.Slug, null, ct))
            {
                return Results.Conflict(new { error = $"'{request.Slug}' slug pehle se use ho raha hai." });
            }

            var actor = ActorOf(user);
            var productId = await products.CreateAsync(request, actor, ct);

            await WriteAudit(audit, user, http, "Product.Created", productId.ToString(),
                null, JsonSerializer.Serialize(new { request.Slug, request.Name, request.UnitPrice }), ct);

            var created = await products.GetAsync(productId, ct);
            return Results.Created($"/api/admin/products/{productId}", created);
        })
        .WithSummary("Naya product banata hai, opening stock ke saath.");

        group.MapPatch("/{productId:int}", async (
            int productId,
            UpdateProductRequest request,
            ClaimsPrincipal user,
            IProductAdminRepository products,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            var before = await products.GetAsync(productId, ct);
            if (before is null) return Results.NotFound();

            if (request.UnitPrice is < 0)
            {
                return Results.Problem("Price 0 se kam nahi ho sakta.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            if (request.GstRatePercent is < 0 or > 100)
            {
                return Results.Problem("GST rate 0 se 100 ke beech honi chahiye.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            // Jo field nahi bheja wo pehle wala hi rehta hai — offer usi jodi pe jaancho
            var offer = OfferRule.Violation(
                request.UnitPrice ?? before.UnitPrice,
                request.CompareAtPrice ?? before.CompareAtPrice);
            if (offer is not null)
            {
                return Results.Problem(offer, statusCode: StatusCodes.Status400BadRequest);
            }

            await products.UpdateAsync(productId, request, ct);
            var after = await products.GetAsync(productId, ct);

            /*
                Price badla ho to alag audit action likhte hain. Baaki edits ke
                saath mila dene se "price kab badla" dhoondhna mushkil ho jaata
                hai — aur wahi sabse zyada poocha jaata hai.
            */
            var action = request.UnitPrice is not null && request.UnitPrice != before.UnitPrice
                ? "Product.PriceChanged"
                : "Product.Updated";

            await WriteAudit(audit, user, http, action, productId.ToString(),
                JsonSerializer.Serialize(new { before.Name, before.UnitPrice, before.IsActive }),
                JsonSerializer.Serialize(new { after!.Name, after.UnitPrice, after.IsActive }), ct);

            return Results.Ok(after);
        })
        .WithSummary("Product ke sirf bheje gaye fields badalta hai.");

        /*
            Stock SET karna — "ginti ki, ab itne hain".

            Ye adjust (+/-) se alag hai. Godown mein ginti ke baad admin asli
            number likhta hai; system khud nikal leta hai ki antar kitna tha aur
            wahi ledger mein daalta hai.
        */
        group.MapPut("/{productId:int}/inventory", async (
            int productId,
            SetInventoryRequest request,
            ClaimsPrincipal user,
            IProductAdminRepository products,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            var before = await products.GetAsync(productId, ct);
            if (before is null) return Results.NotFound();

            if (request.OnHand is < 0)
            {
                return Results.Problem("Stock 0 se kam nahi ho sakta.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            /*
                Reserved se neeche stock set karne se rok rahe hain. Wo jars
                un logon ke liye rakhe hain jo abhi checkout kar rahe hain;
                unke neeche jaane ka matlab hai ki koi order pura nahi ho paayega.
            */
            if (request.OnHand is { } onHand && onHand < before.Reserved)
            {
                return Results.Problem(
                    $"{before.Reserved} units abhi checkout mein reserved hain, " +
                    $"isliye stock usse kam ({onHand}) nahi kiya jaa sakta.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            await products.SetInventoryAsync(productId, request, ActorOf(user), ct);
            var after = await products.GetAsync(productId, ct);

            await WriteAudit(audit, user, http, "Inventory.Set", productId.ToString(),
                JsonSerializer.Serialize(new { before.OnHand, before.AllowBackorder }),
                JsonSerializer.Serialize(new { after!.OnHand, after.AllowBackorder }), ct);

            return Results.Ok(after);
        })
        .WithSummary("Stock aur uski display settings set karta hai.");

        group.MapPut("/{productId:int}/image", async (
            int productId,
            SetImageRequest request,
            ClaimsPrincipal user,
            IProductAdminRepository products,
            IAdminAuthRepository audit,
            HttpContext http,
            CancellationToken ct) =>
        {
            if (request.Role is not ("box" or "bottle" or "gallery"))
            {
                return Results.Problem("Role 'box', 'bottle' ya 'gallery' hona chahiye.",
                    statusCode: StatusCodes.Status400BadRequest);
            }

            if (string.IsNullOrWhiteSpace(request.Url))
            {
                return Results.Problem("Image ka URL chahiye.", statusCode: StatusCodes.Status400BadRequest);
            }

            await products.SetImageAsync(productId, request.Role, request.Url.Trim(), request.AltText, ct);

            await WriteAudit(audit, user, http, "Product.ImageChanged", productId.ToString(),
                null, JsonSerializer.Serialize(new { request.Role, request.Url }), ct);

            return Results.Ok(new { ok = true });
        })
        .WithSummary("Product ki box ya bottle photo set karta hai.");
    }

    private static Dictionary<string, string[]> ValidateNew(CreateProductRequest r)
    {
        var errors = new Dictionary<string, string[]>();

        if (string.IsNullOrWhiteSpace(r.Slug) || !SlugShape().IsMatch(r.Slug))
        {
            // Slug URL mein jaata hai, isliye sirf lowercase, ank aur hyphen
            errors["slug"] = ["Slug sirf lowercase letters, numbers aur hyphen ka ho (jaise 'tulsi-honey')."];
        }

        if (string.IsNullOrWhiteSpace(r.Name)) errors["name"] = ["Product ka naam chahiye."];
        if (string.IsNullOrWhiteSpace(r.ShortName)) errors["shortName"] = ["Chhota naam chahiye (gift box tags ke liye)."];
        if (r.UnitPrice < 0) errors["unitPrice"] = ["Price 0 se kam nahi ho sakta."];
        if (OfferRule.Violation(r.UnitPrice, r.CompareAtPrice) is { } offer) errors["unitPrice"] = [offer];
        if (r.GstRatePercent is < 0 or > 100) errors["gstRatePercent"] = ["GST rate 0 se 100 ke beech."];
        if (r.OpeningStock < 0) errors["openingStock"] = ["Opening stock 0 se kam nahi."];

        return errors;
    }

    internal static string ActorOf(ClaimsPrincipal user) =>
        user.FindFirst(ClaimTypes.Email)?.Value ?? "admin";

    internal static async Task WriteAudit(
        IAdminAuthRepository audit, ClaimsPrincipal user, HttpContext http,
        string action, string? entityId, string? before, string? after, CancellationToken ct)
    {
        int.TryParse(user.FindFirst("aid")?.Value, out var adminId);

        await audit.WriteAuditAsync(
            adminId == 0 ? null : adminId,
            ActorOf(user),
            action,
            action.Split('.')[0],
            entityId,
            before,
            after,
            http.Connection.RemoteIpAddress?.ToString(),
            ct);
    }
}

/// <summary>
/// Product analytics — "kitne logon ne dekha, kitno ne cart mein daala,
/// kitno ne khareeda".
/// </summary>
public static class AdminAnalyticsEndpoints
{
    public static void MapAdminAnalyticsEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/admin/analytics/products", async (
            int? days,
            IAnalyticsRepository analytics,
            TimeProvider clock,
            CancellationToken ct) =>
        {
            // 1 se 365 din. Default 30 — Shopify ka bhi yahi default hai.
            var window = Math.Clamp(days ?? 30, 1, 365);
            var toUtc = clock.GetUtcNow().UtcDateTime;
            var fromUtc = toUtc.AddDays(-window);

            var rows = await analytics.GetProductPerformanceAsync(fromUtc, toUtc, ct);

            return Results.Ok(new
            {
                days = window,
                from = fromUtc,
                to = toUtc,
                products = rows,
                totals = new
                {
                    views = rows.Sum(r => r.Views),
                    addToCarts = rows.Sum(r => r.AddToCarts),
                    unitsSold = rows.Sum(r => r.UnitsSold),
                    revenue = rows.Sum(r => r.Revenue)
                }
            });
        })
        .RequireAuthorization("Admin")
        .WithTags("Admin analytics")
        .WithSummary("Product-wise views, cart adds, unique log, bikri aur conversion.");
    }
}

/// <summary>
/// Storefront se events lene wala public endpoint.
///
/// Anonymous hai — sirf ek random session id aata hai, koi naam/email/IP nahi.
/// Isliye ye bina login ke chalta hai aur phir bhi privacy ke hisaab se saaf hai.
/// </summary>
public static class TrackingEndpoints
{
    public static void MapTrackingEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/track", async (
            TrackEventRequest request,
            IAnalyticsRepository analytics,
            ICatalogRepository catalog,
            ISettingsRepository settings,
            CancellationToken ct) =>
        {
            var config = await settings.GetAllAsync(ct);
            if (config.GetValueOrDefault("analytics.enabled", "true") != "true")
            {
                // Admin ne tracking band kar di — chup-chaap 204, taaki storefront
                // ko error handle na karna pade
                return Results.NoContent();
            }

            if (request.EventType is not ("view" or "add_to_cart" or "remove_from_cart"))
            {
                // checkout_start aur purchase server khud likhta hai; client se
                // lena unhe nakli banane ki chhoot de dega
                return Results.BadRequest(new { error = "Unsupported event type." });
            }

            if (request.SessionId == Guid.Empty)
            {
                return Results.BadRequest(new { error = "sessionId chahiye." });
            }

            int? productId = null;
            int? bundleId = null;

            if (!string.IsNullOrWhiteSpace(request.Slug))
            {
                var product = await catalog.GetProductBySlugAsync(request.Slug, ct);
                if (product is null) return Results.NoContent();
                productId = product.ProductId;
            }
            else if (!string.IsNullOrWhiteSpace(request.BundleKey))
            {
                var bundle = await catalog.GetBundleByKeyAsync(request.BundleKey, ct);
                if (bundle is null) return Results.NoContent();
                bundleId = bundle.BundleId;
            }
            else
            {
                return Results.BadRequest(new { error = "slug ya bundleKey chahiye." });
            }

            await analytics.RecordAsync(
                productId, bundleId, request.EventType, request.SessionId, request.Qty, null, ct);

            return Results.NoContent();
        })
        .WithTags("Tracking")
        .WithSummary("Storefront se anonymous product event leta hai.")
        .ExcludeFromDescription();
    }
}
