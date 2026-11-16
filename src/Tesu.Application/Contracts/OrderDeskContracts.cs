namespace Tesu.Application.Contracts;

/// <summary>
/// One recorded move in an order's life. Every transition is already written to
/// dbo.OrderStatusHistory when it happens; this is simply the shape it comes
/// back out in, so the admin can show a trail instead of a single word.
/// </summary>
public sealed record OrderTimelineEntry
{
    public required string ToStatus { get; init; }
    public string? FromStatus { get; init; }
    public string? Note { get; init; }
    public required string ChangedBy { get; init; }
    public DateTime CreatedAt { get; init; }
}

/// <summary>
/// What the gateway did, in the words the gateway used. Kept separate from the
/// order's own status: an order can read "Paid" while the payment row is the only
/// place that knows it was a UPI collect that took two attempts.
/// </summary>
public sealed record OrderPaymentView
{
    public required string Provider { get; init; }
    public required string Status { get; init; }
    public string? Method { get; init; }
    public required string ProviderOrderId { get; init; }
    public string? ProviderPaymentId { get; init; }
    public decimal Amount { get; init; }
    public string? FailureReason { get; init; }
    public DateTime? AuthorizedAt { get; init; }
    public DateTime? CapturedAt { get; init; }
    public DateTime? FailedAt { get; init; }
}

/// <summary>The parcel, once someone has handed it over.</summary>
public sealed record OrderShipmentView
{
    public long ShipmentId { get; init; }
    public string? CourierName { get; init; }
    public string? AwbNumber { get; init; }
    public string? TrackingUrl { get; init; }
    public required string Status { get; init; }
    public int? WeightGrams { get; init; }
    public decimal? ShippingCost { get; init; }
    public string? Notes { get; init; }
    public DateTime? ShippedAt { get; init; }
    public DateTime? DeliveredAt { get; init; }
}

/// <summary>
/// What an admin types when dispatching. Everything is optional except the
/// courier and the tracking number, because those two are the whole point.
/// </summary>
public sealed record SaveShipmentRequest
{
    public string? CourierName { get; init; }
    public string? AwbNumber { get; init; }
    public string? TrackingUrl { get; init; }
    public int? WeightGrams { get; init; }
    public decimal? ShippingCost { get; init; }
    public string? Notes { get; init; }
}
