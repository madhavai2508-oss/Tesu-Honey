using System.Security.Claims;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Orders;

namespace Tesu.Api.Endpoints;

/// <summary>
/// A customer's own orders.
///
/// Everything here is scoped by the customer id in the token, in SQL, before any
/// row is read — never filtered afterwards. The difference matters: a query that
/// reads the whole order book and then keeps the matching rows is one forgotten
/// `where` away from handing a stranger somebody else's address.
///
/// What a customer is shown is deliberately narrower than what the admin desk
/// sees. There is no internal note, no admin's name against a status change, no
/// gateway payload. Those exist for running the business, not for the person who
/// bought a jar of honey.
/// </summary>
public static class AccountEndpoints
{
    public static void MapAccountEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/me")
            .WithTags("My account")
            .RequireAuthorization("Customer");

        /*
            The list. Newest first, which is the only order anybody wants here —
            you come to this page about the parcel you are waiting for.
        */
        group.MapGet("/orders", async (
            ClaimsPrincipal user, IOrderRepository orders, CancellationToken ct) =>
        {
            if (!TryGetCustomerId(user, out var customerId)) return Results.Unauthorized();

            var result = await orders.SearchAsync(
                new OrderSearchQuery { CustomerId = customerId, PageSize = 50 }, ct);

            return Results.Ok(result.Items.Select(o => new
            {
                id = o.PublicId,
                orderNumber = o.OrderNumber,
                placedAt = o.PlacedAt,
                itemCount = o.ItemCount,
                total = o.GrandTotal,

                // The raw status is sent too, but the two facets are what the page
                // shows: "Paid" and "Out for delivery" answer different questions,
                // and squeezing both into one word loses one of them.
                status = o.Status,
                payment = OrderFacets.PaymentOf(Parse(o.Status), o.PaidAt),
                fulfilment = OrderFacets.FulfilmentOf(Parse(o.Status))
            }));
        })
        .WithSummary("The signed-in customer's orders, newest first.");

        /*
            One order, with everything needed to follow it.

            Keyed on PublicId rather than the sequential order number — but the
            ownership check is what actually protects it. The GUID only means a
            leaked link cannot be walked into the next customer's order.
        */
        group.MapGet("/orders/{publicId:guid}", async (
            Guid publicId,
            ClaimsPrincipal user,
            IOrderRepository orders,
            IOrderDeskRepository desk,
            IInvoiceRepository invoices,
            CancellationToken ct) =>
        {
            if (!TryGetCustomerId(user, out var customerId)) return Results.Unauthorized();

            var order = await orders.GetByPublicIdAsync(publicId, ct);

            /*
                Not yours reads as not found, on purpose.

                A 403 would confirm the order exists, which is a small leak but a
                real one: it turns a guess into a fact. There is nothing useful a
                customer can do with either answer, so both say the same thing.
            */
            if (order is null || order.CustomerId != customerId)
            {
                return Results.NotFound();
            }

            var shipment = await desk.GetShipmentAsync(order.OrderId, ct);
            var timeline = await desk.GetTimelineAsync(order.OrderId, ct);
            var invoice = await invoices.GetByOrderIdAsync(order.OrderId, ct);

            return Results.Ok(new
            {
                id = order.PublicId,
                orderNumber = order.OrderNumber,
                placedAt = order.PlacedAt,
                status = order.Status.ToString(),
                payment = OrderFacets.PaymentOf(order.Status, order.PaidAt),
                fulfilment = OrderFacets.FulfilmentOf(order.Status),
                cancelReason = order.CancelReason,

                lines = order.Lines.Select(l => new
                {
                    name = l.ProductName,
                    size = l.Size,
                    qty = l.Qty,
                    unitPrice = l.UnitPrice,
                    lineTotal = l.LineTotal - l.LineDiscount,
                    imageUrl = l.ImageUrl
                }),

                totals = new
                {
                    subtotal = order.ItemsSubtotal,
                    discount = order.DiscountAmount,
                    couponCode = order.CouponCode,
                    shipping = order.ShippingCharge,
                    tax = order.TotalTaxAmount,
                    total = order.GrandTotal
                },

                shipTo = new
                {
                    name = order.CustomerName,
                    address = order.ShipAddressLine,
                    city = order.ShipCity,
                    pincode = order.ShipPincode,
                    phone = order.Phone
                },

                // Null until the parcel is handed over. The page then says "not
                // dispatched yet" rather than showing an empty courier box.
                tracking = shipment is null ? null : new
                {
                    courier = shipment.CourierName,
                    awb = shipment.AwbNumber,
                    url = shipment.TrackingUrl,
                    shippedAt = shipment.ShippedAt,
                    deliveredAt = shipment.DeliveredAt
                },

                invoiceNumber = invoice?.InvoiceNumber,

                /*
                    The journey, in the customer's language.

                    Only the steps that mean something to them, and never who moved
                    it or why — "sales@dihat.in changed this to Packed" is an
                    internal record, not an update.
                */
                timeline = timeline
                    .Select(t => new
                    {
                        status = t.ToStatus,
                        label = CustomerLabel(t.ToStatus),
                        at = t.CreatedAt
                    })
                    .Where(t => t.label is not null)
            });
        })
        .WithSummary("One of the signed-in customer's orders, with tracking.");
    }

    private static bool TryGetCustomerId(ClaimsPrincipal user, out long customerId) =>
        long.TryParse(user.FindFirst("cid")?.Value, out customerId);

    private static OrderStatus Parse(string status) =>
        Enum.TryParse<OrderStatus>(status, true, out var s) ? s : OrderStatus.PendingPayment;

    /// <summary>
    /// How a status is worth announcing to the person waiting.
    ///
    /// Null means the step is real but not worth a line on their page —
    /// "PendingPayment" is the half-second before they paid, and showing it as a
    /// milestone would be noise at best and worrying at worst.
    /// </summary>
    private static string? CustomerLabel(string status) => status switch
    {
        nameof(OrderStatus.Paid) => "Order confirmed",
        nameof(OrderStatus.Processing) => "Preparing your order",
        nameof(OrderStatus.Packed) => "Packed",
        nameof(OrderStatus.Shipped) => "Dispatched",
        nameof(OrderStatus.Delivered) => "Delivered",
        nameof(OrderStatus.Cancelled) => "Cancelled",
        nameof(OrderStatus.Returned) => "Returned",
        nameof(OrderStatus.Refunded) => "Refunded",
        _ => null
    };
}
