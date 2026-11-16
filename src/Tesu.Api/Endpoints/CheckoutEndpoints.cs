using System.Text.RegularExpressions;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Application.Services;
using Tesu.Domain.Common;

namespace Tesu.Api.Endpoints;

public sealed record CheckoutRequest(
    List<CartLineInput> Lines,
    string Name,
    string Email,
    string Phone,
    string Address,
    string City,
    string Pincode,
    string? StateCode,
    /// <summary>A promo code. Rejected codes stop the checkout with the reason why.</summary>
    string? CouponCode = null,
    /// <summary>The buyer's own GSTIN, for a business order. Optional.</summary>
    string? Gstin = null,
    /// <summary>"prepaid" (default) or "cod".</summary>
    string? PaymentMethod = null);

public sealed record VerifyPaymentRequest(
    string RazorpayOrderId,
    string RazorpayPaymentId,
    string RazorpaySignature);

public static partial class CheckoutEndpoints
{
    [GeneratedRegex(@"^\d{6}$")]
    private static partial Regex Pincode();

    /// <summary>
    /// The shape of a GSTIN: two-digit state code, the holder's PAN, an entity
    /// number, a fixed 'Z', and a check character.
    ///
    /// Shape only — this cannot tell whether the number is registered, and it is
    /// not meant to. It catches the typo that would otherwise be printed on a tax
    /// invoice and quietly cost the buyer their input credit.
    /// </summary>
    [GeneratedRegex(@"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")]
    private static partial Regex Gstin();

    public static void MapCheckoutEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/checkout").WithTags("Checkout").RequireRateLimiting("checkout");

        group.MapPost("/", async (
            CheckoutRequest request,
            CheckoutService checkout,
            HttpContext http,
            CancellationToken ct) =>
        {
            var (customer, errors) = Validate(request);
            if (errors.Count > 0)
            {
                return Results.ValidationProblem(errors);
            }

            try
            {
                var session = await checkout.StartAsync(
                    request.Lines ?? [], customer!, customerId: null, request.CouponCode,
                    request.PaymentMethod ?? "prepaid", ct);

                return Results.Ok(new
                {
                    orderNumber = session.OrderNumber,
                    // The order's own id, as opposed to the gateway's. The
                    // confirmation page needs it to fetch the bill, and it is safe
                    // to hand over: unguessable, and it identifies one order.
                    orderPublicId = session.OrderPublicId,
                    orderId = session.RazorpayOrderId,
                    keyId = session.RazorpayKeyId,
                    amount = session.AmountInPaise,
                    currency = session.Currency,
                    // Set only for an allow-listed test order: the storefront then
                    // skips the gateway, because there is nothing to pay.
                    paymentBypassed = session.PaymentBypassed,
                    // Cash on delivery has no gateway step at all.
                    cashOnDelivery = session.IsCashOnDelivery,
                    totals = new
                    {
                        subtotal = session.Cart.Subtotal,
                        shipping = session.Cart.ShippingCharge,
                        discount = session.Cart.DiscountAmount,
                        couponCode = session.Cart.CouponCode,
                        total = session.Cart.Total,
                        lines = session.Cart.Lines
                    }
                });
            }
            catch (CheckoutError ex)
            {
                // Expected, user-actionable problems: empty cart, sold out, store closed.
                return Results.Problem(ex.Message, statusCode: StatusCodes.Status400BadRequest);
            }
        })
        .WithSummary("Prices the cart, records the order, reserves stock and opens a Razorpay order.");

        /*
            The browser's post-payment callback.

            Verifying the signature is what stops anyone POSTing a fabricated success
            and walking away with free honey. Note that this is no longer the only way
            an order gets confirmed — the webhook does the same job independently, so
            a customer who closes the tab here still ends up with a confirmed order.
        */
        group.MapPost("/verify", async (
            VerifyPaymentRequest request,
            IPaymentGateway gateway,
            PaymentConfirmationService confirmation,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.RazorpayOrderId) ||
                string.IsNullOrWhiteSpace(request.RazorpayPaymentId) ||
                string.IsNullOrWhiteSpace(request.RazorpaySignature))
            {
                return Results.Problem("Missing payment fields.", statusCode: StatusCodes.Status400BadRequest);
            }

            if (!gateway.VerifyPaymentSignature(
                    request.RazorpayOrderId, request.RazorpayPaymentId, request.RazorpaySignature))
            {
                return Results.Problem("Signature invalid.", statusCode: StatusCodes.Status400BadRequest);
            }

            var result = await confirmation.ConfirmAsync(
                request.RazorpayOrderId, request.RazorpayPaymentId,
                method: null, payloadJson: null, source: "browser", ct);

            return result.Success
                ? Results.Ok(new
                {
                    ok = true,
                    orderNumber = result.Order?.OrderNumber,
                    orderId = result.Order?.PublicId
                })
                : Results.Problem(result.Error ?? "Could not confirm the payment.",
                    statusCode: StatusCodes.Status400BadRequest);
        })
        .WithSummary("Verifies the Razorpay signature and confirms the order.");

        /*
            Order lookup for the confirmation page. Keyed on the unguessable PublicId
            rather than the sequential order number, so nobody can walk the range and
            read other people's addresses.
        */
        /*
            The customer's own copy of the tax invoice.

            Public, like the order lookup below it, and protected the same way: the
            PublicId is a random GUID that cannot be walked. Nothing here is more
            sensitive than what that endpoint already returns — it is the same
            order, laid out as a bill.

            Deliberately not behind sign-in. The most common moment anyone wants
            this is the minute after paying, before they have ever signed in, and a
            bill you cannot get to is not much of a bill.
        */
        app.MapGet("/api/orders/{publicId:guid}/invoice", async (
            Guid publicId, InvoiceService invoices, CancellationToken ct) =>
        {
            var view = await invoices.GetForPrintByPublicIdAsync(publicId, ct);

            return view is null
                ? Results.NotFound(new { error = "No invoice for this order yet." })
                : Results.Ok(view);
        })
        .WithSummary("The tax invoice for an order, by its public id.");

        app.MapGet("/api/orders/{publicId:guid}", async (
            Guid publicId, IOrderRepository orders, CancellationToken ct) =>
        {
            var order = await orders.GetByPublicIdAsync(publicId, ct);
            if (order is null) return Results.NotFound();

            return Results.Ok(new
            {
                orderNumber = order.OrderNumber,
                status = order.Status.ToString(),
                placedAt = order.PlacedAt,
                total = order.GrandTotal,
                subtotal = order.ItemsSubtotal,
                shipping = order.ShippingCharge,
                tax = new
                {
                    taxableValue = order.TaxableValue,
                    cgst = order.CgstAmount,
                    sgst = order.SgstAmount,
                    igst = order.IgstAmount,
                    total = order.TotalTaxAmount
                },
                lines = order.Lines.Select(l => new
                {
                    name = l.ProductName,
                    qty = l.Qty,
                    unitPrice = l.UnitPrice,
                    lineTotal = l.LineTotal,
                    imageUrl = l.ImageUrl
                }),
                shipTo = new
                {
                    name = order.CustomerName,
                    city = order.ShipCity,
                    pincode = order.ShipPincode
                }
            });
        })
        .WithTags("Orders")
        .WithSummary("Public order lookup for the confirmation page.");
    }

    /// <summary>
    /// Re-validates everything the checkout form checks client-side. The storefront
    /// validates too, but that can be bypassed, so these rules are enforced again here.
    /// </summary>
    private static (CustomerDetails? Customer, Dictionary<string, string[]> Errors) Validate(CheckoutRequest r)
    {
        var errors = new Dictionary<string, string[]>();

        var name = r.Name?.Trim() ?? string.Empty;
        if (name.Length < 2) errors["name"] = ["Please enter your full name."];

        var email = ContactNormalizer.NormalizeEmail(r.Email);
        if (email is null) errors["email"] = ["Please enter a valid email address."];

        var phone = ContactNormalizer.NormalizePhone(r.Phone);
        if (phone is null) errors["phone"] = ["Enter a 10-digit mobile number."];

        var address = r.Address?.Trim() ?? string.Empty;
        if (address.Length < 8) errors["address"] = ["Please enter your full address."];

        var city = r.City?.Trim() ?? string.Empty;
        if (city.Length < 2) errors["city"] = ["Please enter your city."];

        var pincode = r.Pincode?.Trim() ?? string.Empty;
        if (!Pincode().IsMatch(pincode)) errors["pincode"] = ["Enter a 6-digit PIN code."];

        /*
            GSTIN is optional, but a wrong one is worse than none.

            Left blank it is simply a consumer sale. Filled in, it is printed on the
            invoice and is what the buyer's accountant claims credit against — so a
            malformed one is rejected here rather than carried onto a tax document.
        */
        var gstin = r.Gstin?.Trim().ToUpperInvariant();
        if (string.IsNullOrEmpty(gstin))
        {
            gstin = null;
        }
        else if (!Gstin().IsMatch(gstin))
        {
            errors["gstin"] = ["That does not look like a valid 15-character GSTIN."];
        }

        // Place of supply decides CGST+SGST versus IGST, so it has to be right. Take
        // what the form sent; fall back to the PIN-derived guess only if it is absent.
        var stateCode = r.StateCode?.Trim() ?? PincodeStateResolver.Resolve(pincode);
        if (string.IsNullOrWhiteSpace(stateCode))
        {
            errors["stateCode"] = ["Please select your state."];
        }

        return errors.Count > 0
            ? (null, errors)
            : (new CustomerDetails
            {
                Name = name,
                Email = email!,
                Phone = phone!,
                AddressLine = address,
                City = city,
                Pincode = pincode,
                Gstin = gstin,
                StateCode = stateCode!
            }, errors);
    }
}
