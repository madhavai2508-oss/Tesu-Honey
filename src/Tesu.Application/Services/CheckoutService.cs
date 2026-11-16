using System.Data;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Common;
using Tesu.Domain.Orders;
using Tesu.Domain.Pricing;

namespace Tesu.Application.Services;

public sealed class CheckoutError(string message) : Exception(message);

/// <summary>
/// Starts a checkout: prices the cart, writes the order, reserves the stock and
/// opens a payment with the gateway.
///
/// The important departure from the current storefront is that the order exists in
/// our database <i>before</i> the customer is sent to Razorpay. Today the only
/// record of an in-flight order is the gateway's own `notes` field, so a shopper who
/// closes the tab mid-payment leaves nothing behind to reconcile — and a cart with
/// more than a handful of lines silently overflows the 256-character notes limit.
/// </summary>
public sealed class CheckoutService(
    IDbConnectionFactory db,
    CartPricingService pricing,
    IOrderRepository orders,
    IPaymentRepository payments,
    INumberSequenceRepository sequences,
    IInventoryRepository inventory,
    IPaymentGateway gateway,
    ISettingsRepository settings,
    ICouponRepository couponStore,
    PaymentConfirmationService confirmation,
    TestCheckoutOptions testCheckout,
    TimeProvider clock,
    ILogger<CheckoutService> log)
{
    public Task<CheckoutSession> StartAsync(
        IReadOnlyList<CartLineInput> lines,
        CustomerDetails customer,
        long? customerId,
        CancellationToken ct = default) =>
        StartAsync(lines, customer, customerId, null, ct);

    public Task<CheckoutSession> StartAsync(
        IReadOnlyList<CartLineInput> lines,
        CustomerDetails customer,
        long? customerId,
        string? couponCode,
        CancellationToken ct = default) =>
        StartAsync(lines, customer, customerId, couponCode, "prepaid", ct);

    public async Task<CheckoutSession> StartAsync(
        IReadOnlyList<CartLineInput> lines,
        CustomerDetails customer,
        long? customerId,
        string? couponCode,
        string paymentMethod,
        CancellationToken ct = default)
    {
        var isCod = string.Equals(paymentMethod, "cod", StringComparison.OrdinalIgnoreCase);

        var config = await settings.GetAllAsync(ct);
        if (config.TryGetValue("store.is_open", out var isOpen) &&
            !string.Equals(isOpen, "true", StringComparison.OrdinalIgnoreCase))
        {
            throw new CheckoutError("The store is not accepting orders right now.");
        }

        // Priced with the coupon, by the same service the cart page calls — the
        // two must never reach different answers about what a code is worth.
        var resolved = await pricing.ResolveAsync(
            lines, customer.StateCode, couponCode, customer.Email, customerId, ct);

        if (!string.IsNullOrWhiteSpace(couponCode) && resolved.Coupon.Rejection is not null)
        {
            throw new CheckoutError(resolved.Coupon.Rejection);
        }

        if (resolved.Lines.Count == 0)
        {
            throw new CheckoutError("Your cart is empty.");
        }

        if (resolved.Totals.NeedsQuotation)
        {
            // Shipping for a bulk order is quoted by hand, so there is no price to charge.
            throw new CheckoutError(
                $"Orders of more than {resolved.Rules.ShippingSlabs![^1].UpToJars} jars are quoted individually. " +
                "Please message us on WhatsApp and we will send a quotation.");
        }

        if (resolved.Totals.GrandTotal <= 0m)
        {
            /* Guards the storefront's "price not set yet" state, where a product
               sits at 0 and would otherwise be checked out for free.

               A coupon can no longer land here: the totals calculator always
               leaves its minimum charge on the order, so even a hundred-percent
               code arrives with a rupee still on it. */
            throw new CheckoutError("Product prices have not been set yet.");
        }

        /*
            The test door.

            Open only while there is no real gateway AND the shopper's address is
            on the configured allow-list, so the fulfilment side can be exercised
            before the keys arrive. It shuts on its own the moment real keys exist.

            Every other order — coupon or not — goes through the gateway, because
            every other order now has at least a rupee to collect.
        */
        var bypassPayment = !gateway.IsConfigured && testCheckout.Allows(customer.Email);

        /*
            Cash on delivery, and the two rules that come with it.

            Both are checked here, not in the browser, because both are about money.
            A cap enforced only in JavaScript is not a cap — and an expensive COD
            order is the costliest thing a small store can accept: refused at the
            door, both legs of the freight are ours and the stock comes back handled.
        */
        if (isCod)
        {
            if (!string.Equals(config.GetValueOrDefault("cod.enabled", "true"), "true",
                    StringComparison.OrdinalIgnoreCase))
            {
                throw new CheckoutError("Cash on delivery is not available right now.");
            }

            if (decimal.TryParse(config.GetValueOrDefault("cod.max_order_value", "5000"), out var cap)
                && cap > 0m && resolved.Totals.GrandTotal > cap)
            {
                throw new CheckoutError(
                    $"Cash on delivery is available on orders up to {cap:0}. " +
                    "Please pay online for this one.");
            }
        }

        // A COD order never reaches the gateway, so a missing gateway cannot stop it.
        if (!gateway.IsConfigured && !bypassPayment && !isCod)
        {
            throw new CheckoutError("Payments are not configured yet.");
        }

        var nowUtc = clock.GetUtcNow().UtcDateTime;
        var financialYear = FinancialYear.ForUtc(nowUtc);

        await using var conn = await db.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

        try
        {
            var orderNumber = await sequences.AllocateAsync("Order", financialYear, conn, tx, ct);

            var created = await orders.CreateAsync(new NewOrder
            {
                OrderNumber = orderNumber,
                CustomerId = customerId,
                Customer = customer,
                Totals = resolved.Totals,

                /*
                    Which code produced the discount, on the order itself.

                    The columns have been there since the first migration but nothing
                    filled them, so an order showed a discount with no way to tell
                    what granted it. The redemption row below answers "who spent this
                    coupon"; this answers the question asked far more often — "why is
                    this order ₹8,788 cheaper" — and it is what the invoice prints.
                */
                CouponId = resolved.Coupon.Applied ? resolved.Coupon.Coupon!.CouponId : null,
                CouponCode = resolved.Coupon.Applied ? resolved.Coupon.Coupon!.Code : null,
                BuyerGstin = customer.Gstin,
                PaymentMethod = isCod ? "cod" : "prepaid"
            }, conn, tx, ct);

            var orderId = created.OrderId;

            await orders.AppendStatusHistoryAsync(
                orderId, null, OrderStatus.PendingPayment, "system", "Checkout started", conn, tx, ct);

            // Hold the stock. Anything the reservation cannot satisfy aborts the whole
            // checkout rather than letting the customer pay for jars we do not have.
            var reservationItems = ExpandToProductQuantities(resolved.Lines);
            var unavailable = await inventory.TryReserveAsync(reservationItems, orderId, conn, tx, ct);
            if (unavailable.Count > 0)
            {
                throw new CheckoutError(
                    $"Sorry — {string.Join(", ", unavailable)} just went out of stock. Please review your cart.");
            }

            // A test order skips the gateway but still gets a payment row, so the
            // rest of the system — confirmation, admin, invoices — sees the same
            // shape it always does. The provider name is what marks it out.
            var providerOrderId = bypassPayment || isCod ? $"{(isCod ? "cod" : "test")}_{orderNumber}" : null;

            var gatewayOrder = bypassPayment || isCod
                ? new GatewayOrder(providerOrderId!, resolved.Totals.GrandTotalInPaise,
                    config.GetValueOrDefault("store.currency", "INR"))
                : await gateway.CreateOrderAsync(
                resolved.Totals.GrandTotalInPaise,
                config.GetValueOrDefault("store.currency", "INR"),
                receipt: orderNumber,
                notes: new Dictionary<string, string>
                {
                    // Only identifiers go into notes now. The full order lives in our
                    // own tables, so there is nothing here to truncate.
                    ["order_number"] = orderNumber,
                    ["order_id"] = orderId.ToString()
                },
                ct);

            /*
                No payment row for a COD order — not yet.

                dbo.Payments records money that has moved. On COD nothing has: the
                row is written at delivery, when the courier actually hands it over.
                Creating one now would put an amount in the ledger that nobody has
                collected, and every report reading Payments would believe it.
            */
            if (!isCod)
            {
                await payments.CreateAsync(new NewPayment
                {
                    OrderId = orderId,
                    ProviderOrderId = gatewayOrder.Id,
                    AmountInPaise = gatewayOrder.AmountInPaise,
                    Currency = gatewayOrder.Currency
                }, conn, tx, ct);
            }

            if (resolved.Coupon.Applied)
            {
                // Inside the transaction on purpose: a code must not be spent by an
                // order that then rolls back for want of stock.
                await couponStore.RecordRedemptionAsync(
                    resolved.Coupon.Coupon!.CouponId,
                    orderId,
                    customerId,
                    customer.Email,
                    resolved.Totals.DiscountAmount,
                    conn, tx, ct);
            }

            await tx.CommitAsync(ct);

            if (isCod)
            {
                /*
                    Confirmed, not Paid. The warehouse can start; the money has not
                    arrived. Everything else a paid order gets happens here too —
                    the stock reservation becomes a real decrement, because these
                    jars are going out whether or not the cash is in hand yet.
                */
                await confirmation.ConfirmCashOnDeliveryAsync(orderId, ct);

                log.LogInformation("Order {OrderNumber} placed as cash on delivery ({Amount})",
                    orderNumber, resolved.Totals.GrandTotal);
            }
            else if (bypassPayment)
            {
                /*
                    Confirm it through exactly the path a real payment takes, so a
                    test order behaves like a real one everywhere downstream: stock
                    committed, status moved to Paid, confirmation queued. Anything
                    less would be testing a flow that does not exist.
                */
                await confirmation.ConfirmAsync(
                    gatewayOrder.Id,
                    providerPaymentId: $"test_pay_{orderNumber}",
                    method: "test-bypass",
                    payloadJson: null,
                    source: "TestBypass",
                    ct);

                log.LogWarning(
                    "Order {OrderNumber} was placed WITHOUT PAYMENT for {Email} — test allow-list",
                    orderNumber, customer.Email);
            }

            log.LogInformation(
                "Checkout started for order {OrderNumber} ({AmountPaise} paise, gateway order {GatewayOrderId})",
                orderNumber, gatewayOrder.AmountInPaise, gatewayOrder.Id);

            var view = resolved.View with { CartToken = Guid.Empty };

            return new CheckoutSession
            {
                OrderNumber = orderNumber,
                // The customer's own id for this order. It was Guid.Empty here until
                // the bill download needed it — which is how the gap showed up.
                OrderPublicId = created.PublicId,
                RazorpayOrderId = gatewayOrder.Id,
                RazorpayKeyId = gateway.PublicKeyId,
                AmountInPaise = gatewayOrder.AmountInPaise,
                Currency = gatewayOrder.Currency,
                Cart = view,
                PaymentBypassed = bypassPayment,
                IsCashOnDelivery = isCod
            };
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }
    }

    /// <summary>
    /// Flattens cart lines to per-product quantities. A gift box reserves the jars
    /// inside it, not some notional "box" — that is the only way stock stays honest
    /// when the same jar is sold both on its own and inside a bundle.
    /// </summary>
    private static List<(int ProductId, int Qty)> ExpandToProductQuantities(IReadOnlyList<PricedLineInput> lines)
    {
        var totals = new Dictionary<int, int>();

        foreach (var line in lines)
        {
            if (line.Kind == LineKind.Product && line.ProductId is { } productId)
            {
                totals[productId] = totals.GetValueOrDefault(productId) + line.Qty;
                continue;
            }

            if (line.BundleContentsJson is not { Length: > 0 } json) continue;

            using var doc = JsonDocument.Parse(json);
            foreach (var item in doc.RootElement.EnumerateArray())
            {
                if (!item.TryGetProperty("productId", out var idProp)) continue;
                var id = idProp.GetInt32();
                var qty = item.TryGetProperty("qty", out var q) ? q.GetInt32() : 1;
                totals[id] = totals.GetValueOrDefault(id) + qty * line.Qty;
            }
        }

        return [.. totals.Select(kv => (kv.Key, kv.Value))];
    }
}
