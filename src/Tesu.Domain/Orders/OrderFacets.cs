namespace Tesu.Domain.Orders;

/// <summary>
/// An order carries one status, but a person reading a list is asking two
/// different questions about it: <em>has the money arrived?</em> and <em>has the
/// parcel gone?</em>
///
/// A single column cannot answer both. "Processing" says nothing about payment,
/// "Refunded" says nothing about whether the goods ever left, and a list that
/// mixes the two makes the reader work out which kind of word they are looking
/// at before they can act on it.
///
/// So the stored status stays exactly as it is — one value, one transition graph,
/// one source of truth — and these two views are derived from it for display.
/// Nothing here is persisted; changing a label changes no data.
/// </summary>
public static class OrderFacets
{
    /// <summary>Where the money is.</summary>
    public static string PaymentOf(OrderStatus status, DateTime? paidAt) => status switch
    {
        OrderStatus.PendingPayment => "Pending",
        OrderStatus.PaymentFailed => "Failed",
        OrderStatus.Refunded => "Refunded",

        // A cancellation can happen either side of payment. `paidAt` is what
        // settles it: money that arrived and was not refunded is still money held.
        OrderStatus.Cancelled => paidAt is null ? "Pending" : "Paid",

        /*
            Everything past Confirmed is judged on `paidAt`, not on the status.

            A cash-on-delivery order can be Packed, Shipped, even Delivered with the
            money still uncollected, and reading those as "Paid" would put cash in
            the day's takings that nobody has counted yet. PaidAt is stamped the
            moment it is actually collected, so it is the honest test.
        */
        _ => paidAt is null ? "COD due" : "Paid"
    };

    /// <summary>Where the goods are.</summary>
    public static string FulfilmentOf(OrderStatus status) => status switch
    {
        // Nothing to fulfil until the payment lands, so these read as blank
        // rather than as "unfulfilled" — there is no work waiting on anyone.
        OrderStatus.PendingPayment => "Awaiting payment",
        OrderStatus.PaymentFailed => "Awaiting payment",

        // Confirmed and Paid mean the same thing to the warehouse: a job waiting.
        OrderStatus.Paid => "Unfulfilled",
        OrderStatus.Confirmed => "Unfulfilled",
        OrderStatus.Processing => "Processing",
        OrderStatus.Packed => "Packed",
        OrderStatus.Shipped => "Shipped",
        OrderStatus.Delivered => "Delivered",
        OrderStatus.Cancelled => "Cancelled",
        OrderStatus.Returned => "Returned",

        // A refund says where the money went, not where the parcel did. Without
        // the history there is no honest answer, so it does not invent one.
        OrderStatus.Refunded => "Closed",

        _ => status.ToString()
    };
}
