using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Domain.Common;

namespace Tesu.Api.Endpoints;

public sealed record PriceCartRequest(
    List<CartLineInput> Lines,
    string? Pincode,
    string? StateCode,
    /// <summary>A promo code to try. A bad one is reported in `notices`, never fatal.</summary>
    string? CouponCode = null,
    /// <summary>Only used to check per-customer limits on a guest cart.</summary>
    string? Email = null,
    /// <summary>Only used to check a once-per-phone code. Ignored until it is a valid mobile number.</summary>
    string? Phone = null);

/// <summary>
/// Cart pricing.
///
/// The storefront keeps its localStorage cart; this endpoint is what turns that
/// client-side list into authoritative numbers. It exists so the cart page, the
/// checkout summary and the payment amount are all produced by the same code — the
/// problem the storefront's order.ts was written to solve, now on the server where
/// it cannot be edited from a browser console.
/// </summary>
public static class CartEndpoints
{
    public static void MapCartEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/cart").WithTags("Cart");

        group.MapPost("/price", async (
            PriceCartRequest request,
            CartPricingService pricing,
            CancellationToken ct) =>
        {
            // Shipping and GST both depend on where it is going. Before the customer
            // has told us, price against the seller's own state so the displayed
            // total is the intra-state case; checkout recomputes with the real one.
            var stateCode = request.StateCode
                            ?? PincodeStateResolver.Resolve(request.Pincode)
                            ?? "23";

            var resolved = await pricing.ResolveAsync(
                request.Lines ?? [], stateCode, request.CouponCode, request.Email,
                ContactNormalizer.NormalizePhone(request.Phone), null, ct);

            return Results.Ok(new
            {
                lines = resolved.View.Lines,
                subtotal = resolved.Totals.Subtotal,
                shipping = resolved.Totals.ShippingCharge,
                discount = resolved.Totals.DiscountAmount,
                total = resolved.Totals.GrandTotal,
                itemCount = resolved.View.ItemCount,
                // Jars, not lines: a 4-jar gift box counts as four. Shipping is read against this.
                jarCount = resolved.Totals.JarCount,
                needsQuotation = resolved.Totals.NeedsQuotation,
                notices = resolved.View.Notices,
                // The code actually in force. A code that was rejected is absent
                // here and explained in `notices` instead, so the storefront never
                // shows a promo as applied when it is not.
                couponCode = resolved.View.CouponCode,
                couponDescription = resolved.View.CouponDescription,
                couponRejection = resolved.View.CouponRejection,
                tax = new
                {
                    taxableValue = resolved.Totals.TaxableValue,
                    cgst = resolved.Totals.CgstAmount,
                    sgst = resolved.Totals.SgstAmount,
                    igst = resolved.Totals.IgstAmount,
                    total = resolved.Totals.TotalTaxAmount,
                    isInterState = resolved.Totals.IsInterState
                },
                rules = new
                {
                    freeShippingAbove = resolved.Rules.FreeShippingAbove,
                    shippingFlatRate = resolved.Rules.ShippingFlatRate,
                    shippingSlabs = resolved.Rules.ShippingSlabs ?? [],
                    maxQtyPerProduct = resolved.Rules.MaxQtyPerProduct,
                    maxQtyPerBundle = resolved.Rules.MaxQtyPerBundle
                }
            });
        })
        .WithSummary("Reprices a cart server-side and reports anything that changed.");
    }
}
