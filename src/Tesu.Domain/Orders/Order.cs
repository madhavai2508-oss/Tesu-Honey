namespace Tesu.Domain.Orders;

public enum OrderStatus
{
    PendingPayment,
    PaymentFailed,
    Paid,

    /// <summary>
    /// Placed and accepted, money not yet collected — a cash-on-delivery order.
    ///
    /// Sits where Paid sits in the flow so fulfilment can proceed, but tells the
    /// truth about the money, which Paid would not.
    ///
    /// Stored as a string, so its position here is free to be readable rather than
    /// load-bearing.
    /// </summary>
    Confirmed,

    Processing,
    Packed,
    Shipped,
    Delivered,
    Cancelled,
    Returned,
    Refunded
}

/// <summary>
/// Which status may follow which. Centralised so an order cannot jump from
/// PendingPayment straight to Delivered because one endpoint forgot to check.
/// </summary>
public static class OrderStatusRules
{
    private static readonly Dictionary<OrderStatus, OrderStatus[]> Allowed = new()
    {
        [OrderStatus.PendingPayment] = [OrderStatus.Paid, OrderStatus.Confirmed, OrderStatus.PaymentFailed, OrderStatus.Cancelled],
        [OrderStatus.PaymentFailed]  = [OrderStatus.Paid, OrderStatus.Cancelled],
        [OrderStatus.Paid]           = [OrderStatus.Processing, OrderStatus.Cancelled, OrderStatus.Refunded],

        /*
            Confirmed is where a cash-on-delivery order waits.

            It leads exactly where Paid leads, and that is the point: once an order
            is confirmed the warehouse treats it identically, whether the money has
            arrived or is coming with the courier. What it does NOT allow is
            Refunded — there is nothing to refund until somebody has paid.
        */
        [OrderStatus.Confirmed]      = [OrderStatus.Processing, OrderStatus.Cancelled],
        [OrderStatus.Processing]     = [OrderStatus.Packed, OrderStatus.Cancelled, OrderStatus.Refunded],
        [OrderStatus.Packed]         = [OrderStatus.Shipped, OrderStatus.Cancelled, OrderStatus.Refunded],
        [OrderStatus.Shipped]        = [OrderStatus.Delivered, OrderStatus.Returned],
        [OrderStatus.Delivered]      = [OrderStatus.Returned],
        [OrderStatus.Returned]       = [OrderStatus.Refunded],
        [OrderStatus.Cancelled]      = [OrderStatus.Refunded],
        [OrderStatus.Refunded]       = []
    };

    public static bool CanTransition(OrderStatus from, OrderStatus to) =>
        from != to && Allowed.TryGetValue(from, out var next) && next.Contains(to);

    public static IReadOnlyList<OrderStatus> NextStatuses(OrderStatus from) =>
        Allowed.TryGetValue(from, out var next) ? next : [];
}

public sealed class Order
{
    public long OrderId { get; init; }
    public Guid PublicId { get; init; }
    public required string OrderNumber { get; init; }
    public long? CustomerId { get; init; }
    public OrderStatus Status { get; set; }

    public required string CustomerName { get; init; }
    public required string Email { get; init; }
    public required string Phone { get; init; }

    public required string ShipAddressLine { get; init; }
    public required string ShipCity { get; init; }
    public required string ShipStateCode { get; init; }
    public required string ShipPincode { get; init; }

    public decimal ItemsSubtotal { get; init; }
    public decimal ShippingCharge { get; init; }
    public decimal DiscountAmount { get; init; }
    public decimal GrandTotal { get; init; }

    public required string PlaceOfSupplyCode { get; init; }
    public bool IsInterState { get; init; }
    public decimal TaxableValue { get; init; }
    public decimal CgstAmount { get; init; }
    public decimal SgstAmount { get; init; }
    public decimal IgstAmount { get; init; }
    public decimal TotalTaxAmount { get; init; }

    public string? CouponCode { get; init; }

    /// <summary>
    /// How the money arrives: "prepaid" through the gateway, or "cod" from the
    /// customer at the door. Not a status — an order can be Delivered either way,
    /// and without this there is no telling afterwards which was which.
    /// </summary>
    public string PaymentMethod { get; init; } = "prepaid";

    /// <summary>True when the courier is collecting the money.</summary>
    public bool IsCashOnDelivery =>
        string.Equals(PaymentMethod, "cod", StringComparison.OrdinalIgnoreCase);

    /// <summary>
    /// The buyer's GSTIN, on a business order. Null for an ordinary customer, which
    /// is most of them — it is asked for, never required.
    /// </summary>
    public string? BuyerGstin { get; init; }

    public DateTime PlacedAt { get; init; }
    public DateTime? PaidAt { get; init; }
    public DateTime? CancelledAt { get; init; }
    /// <summary>Why it was cancelled or refunded. Set from the admin desk.</summary>
    public string? CancelReason { get; init; }
    public string? AdminNotes { get; init; }

    public IReadOnlyList<OrderLine> Lines { get; set; } = [];
}

public sealed class OrderLine
{
    public long OrderLineId { get; init; }
    public int? ProductId { get; init; }
    public int? BundleId { get; init; }
    public required string LineType { get; init; }
    public string? Sku { get; init; }
    public required string ProductName { get; init; }
    public string? Size { get; init; }
    public string? ImageUrl { get; init; }
    public string? BundleContentsJson { get; init; }

    public int Qty { get; init; }
    public decimal UnitPrice { get; init; }
    public decimal LineTotal { get; init; }
    public decimal LineDiscount { get; init; }

    public string? HsnCode { get; init; }
    public decimal GstRatePercent { get; init; }
    public decimal TaxableValue { get; init; }
    public decimal CgstAmount { get; init; }
    public decimal SgstAmount { get; init; }
    public decimal IgstAmount { get; init; }
}
