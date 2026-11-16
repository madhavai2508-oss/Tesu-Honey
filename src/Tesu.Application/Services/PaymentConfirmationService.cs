using System.Text.Json;
using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Orders;

namespace Tesu.Application.Services;

/// <summary>
/// Confirms a paid order.
///
/// Two independent paths call in here:
///
///   1. the browser, right after Razorpay's checkout widget succeeds;
///   2. Razorpay's server-to-server webhook.
///
/// They race, and either may arrive first — or, if the customer closes the tab,
/// only the second ever arrives at all. That is the bug this design exists to fix:
/// today the storefront listens to the browser only, so a closed tab means the order
/// is recorded nowhere but inside Razorpay.
///
/// Idempotency is settled in the database, not in application logic:
/// MarkCapturedAsync flips the payment row from Created to Captured in a single
/// conditional UPDATE, and only the caller whose UPDATE actually changed a row goes
/// on to commit stock and queue the confirmation email. The loser is a no-op.
/// </summary>
public sealed class PaymentConfirmationService(
    IOrderRepository orders,
    IPaymentRepository payments,
    IInventoryRepository inventory,
    IOutboxRepository outbox,
    InvoiceService invoices,
    ILogger<PaymentConfirmationService> log)
{
    public async Task<ConfirmationResult> ConfirmAsync(
        string providerOrderId,
        string providerPaymentId,
        string? method,
        string? payloadJson,
        string source,
        CancellationToken ct = default)
    {
        var payment = await payments.GetByProviderOrderIdAsync(providerOrderId, ct);
        if (payment is null)
        {
            log.LogWarning("Payment confirmation for unknown gateway order {ProviderOrderId} from {Source}",
                providerOrderId, source);
            return new ConfirmationResult(false, null, "Unknown order.");
        }

        var order = await orders.GetByIdAsync(payment.OrderId, ct);
        if (order is null)
        {
            return new ConfirmationResult(false, null, "Order not found.");
        }

        var captured = await payments.MarkCapturedAsync(providerOrderId, providerPaymentId, method, payloadJson, ct);

        if (!captured)
        {
            // Already confirmed by the other path. Report success — the customer is
            // paid up either way — but do no further work.
            log.LogInformation(
                "Order {OrderNumber} was already confirmed; {Source} callback ignored", order.OrderNumber, source);
            return new ConfirmationResult(true, order, null);
        }

        var moved = await orders.TransitionStatusAsync(
            order.OrderId, OrderStatus.PendingPayment, OrderStatus.Paid, $"payment:{source}", "Payment captured", ct);

        if (!moved)
        {
            log.LogWarning("Order {OrderNumber} could not move from {Status} to Paid", order.OrderNumber, order.Status);
        }

        // Turn the reservation into a real stock decrement.
        await inventory.CommitReservationAsync(order.OrderId, ct);

        /*
            Raise the tax invoice here, in the same breath as the payment.

            This is the only moment that gives a gapless series: checkout allocates
            an order number whether or not the customer ever pays, but an invoice
            number must not be spent on an abandoned basket. Only the caller that
            actually captured the payment reaches this line, so the number is
            allocated exactly once even when the browser and the webhook race.
        */
        await invoices.EnsureForOrderAsync(order.OrderId, ct);

        await outbox.EnqueueAsync(new OutboxMessage
        {
            Channel = "email",
            Recipient = order.Email,
            TemplateKey = "order.confirmed",
            Subject = $"Your Dihat order {order.OrderNumber}",
            PayloadJson = JsonSerializer.Serialize(new
            {
                orderNumber = order.OrderNumber,
                name = order.CustomerName,
                total = order.GrandTotal,
                placedAt = order.PlacedAt
            }),
            RelatedEntityType = "Order",
            RelatedEntityId = order.OrderId.ToString()
        }, ct);

        log.LogInformation("Order {OrderNumber} confirmed via {Source} (payment {PaymentId})",
            order.OrderNumber, source, providerPaymentId);

        return new ConfirmationResult(true, order, null);
    }

    /// <summary>
    /// Accepts a cash-on-delivery order. No money has moved.
    ///
    /// It cannot go through <see cref="ConfirmAsync"/>, which starts from a payment
    /// row — there is none, and there should not be: dbo.Payments records money
    /// that has actually changed hands. What happens here is everything else a
    /// confirmed order gets. The status moves to Confirmed rather than Paid, the
    /// stock reservation becomes a real decrement because these jars are going out
    /// regardless, and the customer gets the same message.
    ///
    /// The money is collected later, by <see cref="CollectCashAsync"/>, when the
    /// order is marked delivered.
    /// </summary>
    public async Task<ConfirmationResult> ConfirmCashOnDeliveryAsync(
        long orderId, CancellationToken ct = default)
    {
        var order = await orders.GetByIdAsync(orderId, ct);
        if (order is null)
        {
            return new ConfirmationResult(false, null, "Order not found.");
        }

        var moved = await orders.TransitionStatusAsync(
            order.OrderId, OrderStatus.PendingPayment, OrderStatus.Confirmed,
            "system", "Cash on delivery — to be collected on delivery", ct);

        if (!moved)
        {
            log.LogWarning("COD order {OrderNumber} could not move from {Status} to Confirmed",
                order.OrderNumber, order.Status);
        }

        await inventory.CommitReservationAsync(order.OrderId, ct);

        // The bill goes with the parcel, so it is raised now rather than at the
        // door — the supply is what dates a tax invoice, not the settlement.
        await invoices.EnsureForOrderAsync(order.OrderId, ct);

        /*
            Email, like every other confirmation.

            This queued an SMS while sign-in was on that channel, and it would have
            sat in the queue failing: nothing sends SMS until DLT registration
            clears. A confirmation nobody receives is worse than none — the order
            looks confirmed to us and silent to the customer.
        */
        await outbox.EnqueueAsync(new OutboxMessage
        {
            Channel = "email",
            Recipient = order.Email,
            TemplateKey = "order.confirmed",
            Subject = $"Your Dihat order {order.OrderNumber}",
            PayloadJson = JsonSerializer.Serialize(new
            {
                orderNumber = order.OrderNumber,
                name = order.CustomerName,
                total = order.GrandTotal,
                placedAt = order.PlacedAt
            }),
            RelatedEntityType = "Order",
            RelatedEntityId = order.OrderId.ToString()
        }, ct);

        return new ConfirmationResult(true, order, null);
    }

    /// <summary>
    /// Records the cash a courier collected at the door.
    ///
    /// This is the moment a COD order finally has a payment: PaidAt is stamped and
    /// a real row goes into dbo.Payments, so refunds, invoices and every takings
    /// report see it exactly as they see a card payment. Until this runs the order
    /// reads "COD due", which is the truth.
    ///
    /// Idempotent: an order that already has a PaidAt is left alone, so marking a
    /// delivery twice cannot bank the same money twice.
    /// </summary>
    public async Task CollectCashAsync(long orderId, string? actor, CancellationToken ct = default)
    {
        var order = await orders.GetByIdAsync(orderId, ct);

        if (order is null || !order.IsCashOnDelivery || order.PaidAt is not null) return;

        await payments.RecordCashAsync(
            orderId,
            (long)Math.Round(order.GrandTotal * 100m, MidpointRounding.AwayFromZero),
            actor,
            ct);

        await orders.StampPaidAsync(orderId, ct);

        log.LogInformation("Cash of {Amount} collected for COD order {OrderNumber}",
            order.GrandTotal, order.OrderNumber);
    }

    public async Task FailAsync(
        string providerOrderId,
        string? reason,
        string? payloadJson,
        CancellationToken ct = default)
    {
        await payments.MarkFailedAsync(providerOrderId, reason, payloadJson, ct);

        var payment = await payments.GetByProviderOrderIdAsync(providerOrderId, ct);
        if (payment is null) return;

        var order = await orders.GetByIdAsync(payment.OrderId, ct);
        if (order is null || order.Status != OrderStatus.PendingPayment) return;

        await orders.TransitionStatusAsync(
            order.OrderId, OrderStatus.PendingPayment, OrderStatus.PaymentFailed, "payment:webhook", reason, ct);

        // Give the jars back so the next customer can buy them.
        await inventory.ReleaseReservationAsync(order.OrderId, "Cancel", ct);
    }
}

public sealed record ConfirmationResult(bool Success, Order? Order, string? Error);
