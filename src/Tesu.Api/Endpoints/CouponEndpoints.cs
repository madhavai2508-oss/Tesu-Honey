using System.Security.Claims;
using System.Text.Json;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Pricing;

namespace Tesu.Api.Endpoints;

/// <summary>
/// Coupons: the list shoppers see at checkout, and the Coupons screen in the admin portal.
///
/// The rules themselves live in <see cref="CouponRules"/> and run in exactly one place — the cart
/// pricing service — so the cart page, the checkout and the amount charged cannot disagree. Nothing
/// here accepts a discount from the browser; a customer only ever sends a code.
/// </summary>
public static class CouponEndpoints
{
    public static void MapCouponEndpoints(this IEndpointRouteBuilder app)
    {
        // ---- Public: the codes worth offering ----
        app.MapGet("/api/coupons/available", async (
            ICouponRepository coupons, TimeProvider clock, HttpContext http, CancellationToken ct) =>
        {
            var offered = await coupons.ListOfferedAsync(clock.GetUtcNow().UtcDateTime, ct);

            // Short cache: a code that was just switched off should stop being offered within a minute.
            http.Response.Headers.CacheControl = "public, max-age=60";

            return Results.Ok(offered.Select(c => new OfferedCoupon(
                c.Code, c.Description, c.DiscountType.ToString(), c.DiscountValue,
                c.MaxDiscountAmount, c.MinOrderValue, c.FirstOrderOnly, c.EndsAt)));
        })
        .WithTags("Coupons")
        .WithSummary("Listed coupons a shopper may use. Per-customer limits are checked when a code is applied.");

        // ---- Admin ----
        var admin = app.MapGroup("/api/admin/coupons")
            .WithTags("Admin coupons")
            .RequireAuthorization("AdminManage");

        admin.MapGet("/", async (ICouponAdminRepository coupons, CancellationToken ct) =>
            Results.Ok(await coupons.ListAsync(ct)))
            .WithSummary("Every coupon, including switched-off and expired ones.");

        admin.MapPost("/", async (
            SaveCouponRequest request, ClaimsPrincipal user, ICouponAdminRepository coupons,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            var errors = Validate(request, checkCode: true);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            if (await coupons.CodeExistsAsync(request.Code, ct))
                return Results.Conflict(new { error = $"The code {request.Code.Trim().ToUpperInvariant()} already exists." });

            var id = await coupons.CreateAsync(request, ct);
            await AdminProductEndpoints.WriteAudit(audit, user, http, "Coupon.Created", id.ToString(),
                null, JsonSerializer.Serialize(request), ct);

            return Results.Created($"/api/admin/coupons/{id}", await coupons.GetAsync(id, ct));
        })
        .WithSummary("Creates a coupon. The code is stored upper-case and cannot be changed later.");

        admin.MapPut("/{couponId:int}", async (
            int couponId, SaveCouponRequest request, ClaimsPrincipal user, ICouponAdminRepository coupons,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            var before = await coupons.GetAsync(couponId, ct);
            if (before is null) return Results.NotFound();

            // Code and type are fixed: validate the rest against the type the coupon already has.
            var fixedRequest = request with { Code = before.Code, DiscountType = before.DiscountType };
            var errors = Validate(fixedRequest, checkCode: false);
            if (errors.Count > 0) return Results.ValidationProblem(errors);

            await coupons.UpdateAsync(couponId, fixedRequest, ct);
            await AdminProductEndpoints.WriteAudit(audit, user, http, "Coupon.Updated", couponId.ToString(),
                JsonSerializer.Serialize(before), JsonSerializer.Serialize(fixedRequest), ct);

            return Results.Ok(await coupons.GetAsync(couponId, ct));
        })
        .WithSummary("Replaces a coupon's settings. Send null to clear a date or a limit.");

        admin.MapDelete("/{couponId:int}", async (
            int couponId, ClaimsPrincipal user, ICouponAdminRepository coupons,
            IAdminAuthRepository audit, HttpContext http, CancellationToken ct) =>
        {
            var before = await coupons.GetAsync(couponId, ct);
            if (before is null) return Results.NotFound();

            try
            {
                await coupons.DeleteUnusedAsync(couponId, ct);
            }
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(new { error = ex.Message });
            }

            await AdminProductEndpoints.WriteAudit(audit, user, http, "Coupon.Deleted", couponId.ToString(),
                JsonSerializer.Serialize(before), null, ct);
            return Results.NoContent();
        })
        .WithSummary("Deletes a coupon that was never used. A used one must be switched off instead.");
    }

    private static Dictionary<string, string[]> Validate(SaveCouponRequest r, bool checkCode) =>
        CouponRules.ValidateDefinition(r.Code, r.DiscountType, r.DiscountValue, r.MaxDiscountAmount,
            r.MinOrderValue, r.MaxRedemptions, r.MaxPerCustomer, r.StartsAt, r.EndsAt, checkCode);
}
