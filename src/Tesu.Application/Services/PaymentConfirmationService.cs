using System.Globalization;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Common;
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
    ISettingsRepository settings,
    IReferenceRepository reference,
    ILogger<PaymentConfirmationService> log)
{
    /// <summary>The setting that lists the inboxes told about every new paid order.</summary>
    public const string OrderAlertSettingKey = "orders.alert_email";

    /// <summary>The template the shop's new-order alert is rendered with.</summary>
    public const string OrderAlertTemplateKey = "order.alert";

    /// <summary>
    /// The source CheckoutService passes for an allow-listed order placed without paying.
    /// The alert is marked [TEST] for it, so nobody packs a box that was never paid for.
    /// </summary>
    public const string TestBypassSource = "TestBypass";

    private static readonly CultureInfo IndianNumbers = CultureInfo.GetCultureInfo("en-IN");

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

        await QueueOrderAlertsAsync(order, providerPaymentId, method, source);

        log.LogInformation("Order {OrderNumber} confirmed via {Source} (payment {PaymentId})",
            order.OrderNumber, source, providerPaymentId);

        return new ConfirmationResult(true, order, null);
    }

    /// <summary>
    /// Tells the people who run the shop that an order is paid and waiting to be packed.
    ///
    /// One message per inbox in <c>orders.alert_email</c>, so a mistyped or bouncing
    /// address fails and retries on its own without holding up anyone else's copy.
    /// Only the caller that actually captured the payment reaches this, which is what
    /// keeps it to one alert per order when the browser and the webhook race.
    ///
    /// It must never cost the customer anything. Payment, stock and invoice are all
    /// settled before this runs, so a failure here is logged and swallowed rather than
    /// turned into an error on the confirmation page. For the same reason it does not
    /// use the request's cancellation token: a customer closing the tab straight after
    /// paying must not silence the alert, because the webhook that follows will find
    /// the payment already captured and do nothing.
    /// </summary>
    private async Task QueueOrderAlertsAsync(Order order, string providerPaymentId, string? method, string source)
    {
        try
        {
            var config = await settings.GetAllAsync(CancellationToken.None);
            var recipients = GiftingLeadService.ParseRecipients(config.GetValueOrDefault(OrderAlertSettingKey, ""));

            if (recipients.Count == 0) return;

            var state = await reference.GetStateAsync(order.ShipStateCode, CancellationToken.None);
            var isTest = string.Equals(source, TestBypassSource, StringComparison.Ordinal);

            var subject = $"{(isTest ? "[TEST] " : "")}New order {order.OrderNumber} · Rs {Rupees(order.GrandTotal)} · " +
                          (string.IsNullOrWhiteSpace(order.ShipCity) ? order.CustomerName : $"{order.CustomerName}, {order.ShipCity}");

            var payload = JsonSerializer.Serialize(new
            {
                orderNumber = order.OrderNumber,
                orderId = order.OrderId,
                test = isTest,
                paidAtIst = IndiaTime.ToIst(DateTime.UtcNow).ToString("d MMM yyyy, h:mm tt", CultureInfo.InvariantCulture),
                paymentId = providerPaymentId,
                method,
                name = order.CustomerName,
                email = order.Email,
                phone = order.Phone,
                address = order.ShipAddressLine,
                city = order.ShipCity,
                state = state?.Name ?? order.ShipStateCode,
                pincode = order.ShipPincode,
                buyerGstin = order.BuyerGstin,
                lines = order.Lines.Select(l => new
                {
                    name = string.IsNullOrWhiteSpace(l.Size) ? l.ProductName : $"{l.ProductName} · {l.Size}",
                    qty = l.Qty,
                    amount = l.LineTotal
                }).ToArray(),
                subtotal = order.ItemsSubtotal,
                shipping = order.ShippingCharge,
                discount = order.DiscountAmount,
                couponCode = order.CouponCode,
                total = order.GrandTotal,
                tax = order.TotalTaxAmount
            });

            foreach (var recipient in recipients)
            {
                await outbox.EnqueueAsync(new OutboxMessage
                {
                    Channel = "email",
                    Recipient = recipient,
                    TemplateKey = OrderAlertTemplateKey,
                    Subject = subject.Length <= 300 ? subject : subject[..300],
                    PayloadJson = payload,
                    RelatedEntityType = "Order",
                    RelatedEntityId = order.OrderId.ToString(CultureInfo.InvariantCulture)
                }, CancellationToken.None);
            }
        }
        catch (Exception e)
        {
            log.LogError(e, "Order {OrderNumber} is paid, but the alert to the shop could not be queued",
                order.OrderNumber);
        }
    }

    /// <summary>"1,600" or "1,00,000.50": Indian digit grouping, paise only when there are some.</summary>
    private static string Rupees(decimal amount) =>
        amount.ToString(amount == decimal.Truncate(amount) ? "#,##0" : "#,##0.00", IndianNumbers);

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
