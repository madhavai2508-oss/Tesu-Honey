namespace Tesu.Infrastructure.Data;

/// <summary>
/// What counts as a coupon having been used, written once so the cart, the checkout,
/// the offers list and the admin screen cannot disagree.
///
/// A redemption row is written when checkout starts, before anyone has paid. Counting
/// the rows alone therefore burned the code for a customer whose payment failed or who
/// closed the payment window: they came back and were told they had already used it.
/// So a redemption counts only once its order has really been placed, and stops
/// counting if that order is cancelled.
/// </summary>
internal static class CouponUsageSql
{
    /// <summary>
    /// Redemptions (r) with their orders (o).
    ///
    /// The hints are there for correctness under load, not speed. Checkout holds a lock
    /// on its new order while it talks to the payment gateway; a plan that scanned
    /// dbo.Orders would wait on every other shopper's open checkout, and inside the claim
    /// that wait could become a deadlock. Seeking by id touches only this coupon's orders.
    /// </summary>
    public const string RedemptionsWithOrders =
        "dbo.CouponRedemptions r INNER LOOP JOIN dbo.Orders o WITH (FORCESEEK) ON o.OrderId = r.OrderId";

    /// <summary>
    /// The order was placed and still stands. Judged on Status, not CancelledAt: an order
    /// cancelled by mistake and put back keeps its CancelledAt but is a real order again.
    /// A cancelled order that was then refunded is still a cancelled one.
    /// </summary>
    public const string IsUsed =
        "o.Status NOT IN ('PendingPayment', 'PaymentFailed', 'Cancelled') " +
        "AND NOT (o.Status = 'Refunded' AND o.CancelledAt IS NOT NULL)";

    /// <summary>How many standing orders used the coupon in the outer row <c>c</c>.</summary>
    public const string UsedCount =
        $"(SELECT COUNT(*) FROM {RedemptionsWithOrders} WHERE r.CouponId = c.CouponId AND {IsUsed})";
}
