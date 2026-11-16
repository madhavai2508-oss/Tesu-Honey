using Tesu.Domain.Orders;
using Tesu.Domain.Pricing;

namespace Tesu.Application.Contracts;

/// <summary>Delivery details captured at checkout. Validated before it gets here.</summary>
public sealed record CustomerDetails
{
    public required string Name { get; init; }
    public required string Email { get; init; }
    public required string Phone { get; init; }
    public required string AddressLine { get; init; }
    public required string City { get; init; }
    public required string Pincode { get; init; }

    /// <summary>
    /// The buyer's own GSTIN, if they gave one. Only a business needs it — it goes
    /// on the invoice so they can claim input credit — and it is optional at
    /// checkout, so almost every order leaves it null.
    /// </summary>
    public string? Gstin { get; init; }

    /// <summary>
    /// GST state code for place of supply. The storefront's checkout form has no
    /// state field today, so this is resolved from the pincode where possible and
    /// otherwise falls back to the seller's own state.
    /// </summary>
    public required string StateCode { get; init; }
}

public sealed record NewOrder
{
    public required string OrderNumber { get; init; }
    public long? CustomerId { get; init; }
    public required CustomerDetails Customer { get; init; }
    public required OrderTotals Totals { get; init; }
    public int? CouponId { get; init; }
    public string? CouponCode { get; init; }
    public string? BuyerGstin { get; init; }

    /// <summary>"prepaid" or "cod".</summary>
    public string PaymentMethod { get; init; } = "prepaid";
}

/// <summary>The two ids a freshly written order has: ours, and the customer's.</summary>
public sealed record CreatedOrder(long OrderId, Guid PublicId);

public sealed record NewPayment
{
    public long OrderId { get; init; }
    public required string ProviderOrderId { get; init; }
    public long AmountInPaise { get; init; }
    public string Currency { get; init; } = "INR";
    public string Provider { get; init; } = "Razorpay";
}

public sealed record PaymentRecord
{
    public long PaymentId { get; init; }
    public long OrderId { get; init; }
    public required string ProviderOrderId { get; init; }
    public string? ProviderPaymentId { get; init; }
    public required string Status { get; init; }
    public long AmountInPaise { get; init; }
}

public sealed record OrderSummary
{
    public long OrderId { get; init; }
    public Guid PublicId { get; init; }
    public required string OrderNumber { get; init; }
    public required string Status { get; init; }
    public required string CustomerName { get; init; }
    public required string Email { get; init; }
    public required string Phone { get; init; }
    public required string ShipCity { get; init; }
    public decimal GrandTotal { get; init; }
    public int ItemCount { get; init; }
    public DateTime PlacedAt { get; init; }
    public DateTime? PaidAt { get; init; }
}

public sealed record OrderSearchQuery
{
    public string? Search { get; init; }          // matches order number, email, phone, name
    public OrderStatus? Status { get; init; }

    /// <summary>
    /// Scopes the results to one customer. Set for the "my orders" endpoint — without
    /// it that query would return the whole store's order book.
    /// </summary>
    public long? CustomerId { get; init; }
    public DateTime? FromUtc { get; init; }
    public DateTime? ToUtc { get; init; }

    /// <summary>
    /// Which column to order by. Free text on purpose — the repository maps it
    /// against a fixed allow-list and falls back to the newest first, so an
    /// unknown or hostile value can only ever produce the default ordering.
    /// </summary>
    public string? SortBy { get; init; }

    public bool SortDescending { get; init; } = true;

    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 25;
}

public sealed record OutboxMessage
{
    public required string Channel { get; init; }        // email | sms | whatsapp
    public required string Recipient { get; init; }
    public required string TemplateKey { get; init; }
    public required string PayloadJson { get; init; }
    public string? Subject { get; init; }
    public string? RelatedEntityType { get; init; }
    public string? RelatedEntityId { get; init; }
}

/// <summary>
/// A queued message as the sender receives it — the stored row plus the two fields
/// only the queue knows: which row to mark, and how many tries it has had.
/// </summary>
public sealed record QueuedMessage
{
    public long OutboxMessageId { get; init; }
    public required string Channel { get; init; }
    public required string Recipient { get; init; }
    public required string TemplateKey { get; init; }
    public required string PayloadJson { get; init; }
    public string? Subject { get; init; }
    public int AttemptCount { get; init; }
    public int MaxAttempts { get; init; }
}

/// <summary>What the API hands back so the storefront can open Razorpay checkout.</summary>
public sealed record CheckoutSession
{
    public required string OrderNumber { get; init; }

    /// <summary>
    /// True when this order is cash on delivery. There is no gateway to open —
    /// the storefront goes straight to the confirmation page.
    /// </summary>
    public bool IsCashOnDelivery { get; init; }

    public Guid OrderPublicId { get; init; }
    public required string RazorpayOrderId { get; init; }
    public required string RazorpayKeyId { get; init; }
    public long AmountInPaise { get; init; }
    public required string Currency { get; init; }
    public required CartView Cart { get; init; }

    /// <summary>
    /// True when this order was let through without payment, for testing. The
    /// storefront reads it to skip the gateway and go straight to confirmation;
    /// it is false for every real customer.
    /// </summary>
    public bool PaymentBypassed { get; init; }
}
