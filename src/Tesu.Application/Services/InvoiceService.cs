using Microsoft.Extensions.Logging;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Common;
using Tesu.Domain.Orders;

namespace Tesu.Application.Services;

/// <summary>
/// Issues tax invoices, and assembles the one that gets printed.
///
/// The number is allocated when payment is captured, not when checkout starts.
/// That is the whole reason the series stays gapless: abandoned checkouts and
/// failed payments are common, and every one of them would leave a hole in a
/// series numbered any earlier. Under GST a hole has to be explained.
///
/// Issuing is idempotent by construction. dbo.Invoices allows one row per order,
/// so the second caller's INSERT is refused by the database and simply returns
/// what already exists — no lock, no check-then-act window between the browser
/// callback and Razorpay's webhook, which arrive in either order.
/// </summary>
public sealed class InvoiceService(
    IInvoiceRepository invoices,
    IOrderRepository orders,
    INumberSequenceRepository sequences,
    ISettingsRepository settings,
    IDbConnectionFactory db,
    TimeProvider clock,
    ILogger<InvoiceService> log)
{
    /// <summary>
    /// Makes sure this order has an invoice, and returns it.
    ///
    /// Safe to call repeatedly and from either payment path. Refuses only for
    /// orders that were never paid — there is nothing to invoice, and burning a
    /// number on one would put a gap in the series.
    /// </summary>
    public async Task<InvoiceRecord?> EnsureForOrderAsync(long orderId, CancellationToken ct = default)
    {
        var existing = await invoices.GetByOrderIdAsync(orderId, ct);
        if (existing is not null) return existing;

        var order = await orders.GetByIdAsync(orderId, ct);
        if (order is null) return null;

        /*
            Invoice at the point of supply.

            For a prepaid order that is when the payment lands. For cash on delivery
            the goods leave before the money arrives, and GST dates the invoice from
            the supply, not the settlement — so a confirmed COD order is invoiced
            straight away and the customer gets a bill to receive the parcel with.

            An order that is neither paid nor confirmed has supplied nothing, and
            invoicing it would put a hole in the series the day it is abandoned.
        */
        var supplied = order.PaidAt is not null
            || (order.IsCashOnDelivery && order.Status is not
                    (OrderStatus.PendingPayment or OrderStatus.PaymentFailed or OrderStatus.Cancelled));

        if (!supplied)
        {
            log.LogDebug("No invoice for order {OrderNumber}: nothing supplied yet", order.OrderNumber);
            return null;
        }

        var config = await settings.GetAllAsync(ct);
        var now = clock.GetUtcNow().UtcDateTime;

        /*
            The invoice is dated the day the payment came in, not today.

            A bill printed six months late still has to carry the date of supply,
            and the financial year has to be the one that date falls in — otherwise
            an old order printed in April lands in the new year's series.
        */
        // COD has no PaidAt yet, so the order date is the supply date.
        var issuedOn = order.PaidAt ?? order.PlacedAt;
        var financialYear = FinancialYear.ForUtc(issuedOn);

        await using var conn = await db.OpenAsync(ct);
        await using var tx = await conn.BeginTransactionAsync(ct);

        var number = await sequences.AllocateAsync("Invoice", financialYear, conn, tx, ct);

        var draft = new InvoiceRecord
        {
            OrderId = orderId,
            InvoiceNumber = number,
            FinancialYear = financialYear,
            InvoiceDate = issuedOn.Date,

            SellerLegalName = config.GetValueOrDefault("gst.seller_legal_name", "Nectabee Farms LLP"),
            SellerGstin = config.GetValueOrDefault("gst.seller_gstin"),
            SellerAddress = config.GetValueOrDefault("gst.seller_address", ""),
            SellerStateCode = config.GetValueOrDefault("gst.seller_state_code", "08"),

            BuyerName = order.CustomerName,
            BuyerAddress = FormatAddress(order),
            BuyerGstin = order.BuyerGstin,
            PlaceOfSupplyCode = order.PlaceOfSupplyCode,

            TaxableValue = order.TaxableValue,
            CgstAmount = order.CgstAmount,
            SgstAmount = order.SgstAmount,
            IgstAmount = order.IgstAmount,
            TotalTaxAmount = order.TotalTaxAmount,
            GrandTotal = order.GrandTotal
        };

        var created = await invoices.TryCreateAsync(draft, conn, tx, ct);

        if (created is null)
        {
            /*
                Someone else issued it between our read and our insert.

                Roll back rather than commit: the allocated number is given back to
                the sequence, because an invoice number that exists on no invoice is
                exactly the gap this whole design avoids.
            */
            await tx.RollbackAsync(ct);
            return await invoices.GetByOrderIdAsync(orderId, ct);
        }

        await tx.CommitAsync(ct);

        log.LogInformation("Invoice {InvoiceNumber} issued for order {OrderNumber}",
            number, order.OrderNumber);

        return created;
    }

    /// <summary>
    /// The same bill, found by the order's public id — which is the only identifier
    /// a customer ever has. The internal order id never leaves the server.
    /// </summary>
    public async Task<InvoiceView?> GetForPrintByPublicIdAsync(
        Guid publicId, CancellationToken ct = default)
    {
        var order = await orders.GetByPublicIdAsync(publicId, ct);
        return order is null ? null : await GetForPrintAsync(order.OrderId, ct);
    }

    /// <summary>
    /// The printable bill. Null when the order has no invoice — which is the honest
    /// answer for an unpaid or cancelled order, rather than printing a document that
    /// looks like a tax invoice but is not one.
    /// </summary>
    public async Task<InvoiceView?> GetForPrintAsync(long orderId, CancellationToken ct = default)
    {
        await EnsureForOrderAsync(orderId, ct);

        var data = await invoices.GetPrintDataAsync(orderId, ct);
        if (data is null) return null;

        var config = await settings.GetAllAsync(ct);

        /*
            Round off: what the customer paid, less what the printed parts add up to.

            Goods are priced GST-inclusive, so taxable value and tax are both
            extracted and both rounded to the paisa; shipping is added on top the
            same way. The pieces can therefore miss the charged amount by a paisa or
            two, and the invoice says so on its own line rather than pretending.
        */
        var parts = data.Invoice.TaxableValue + data.Invoice.TotalTaxAmount;
        var roundOff = decimal.Round(data.Invoice.GrandTotal - parts, 2, MidpointRounding.AwayFromZero);

        return new InvoiceView
        {
            Invoice = data.Invoice,
            Seller = new SellerContact
            {
                Fssai = config.GetValueOrDefault("gst.seller_fssai"),
                City = config.GetValueOrDefault("gst.seller_city"),
                State = config.GetValueOrDefault("gst.seller_state"),
                Pincode = config.GetValueOrDefault("gst.seller_pincode"),
                Email = config.GetValueOrDefault("store.support_email"),
                Phone = config.GetValueOrDefault("store.support_phone"),
                Website = config.GetValueOrDefault("store.website")
            },

            OrderNumber = data.OrderNumber,
            OrderPlacedAt = data.OrderPlacedAt,
            BuyerPhone = data.BuyerPhone,
            BuyerEmail = data.BuyerEmail,
            PlaceOfSupplyName = data.PlaceOfSupplyName ?? data.Invoice.PlaceOfSupplyCode,
            IsInterState = data.IsInterState,

            Lines = data.Lines,
            ItemsSubtotal = data.ItemsSubtotal,
            DiscountAmount = data.DiscountAmount,
            CouponCode = data.CouponCode,
            ShippingCharge = data.ShippingCharge,
            RoundOff = roundOff,

            // The order's own status is the truthful answer for a refunded or
            // returned order, where the payment row still says Captured.
            PaymentStatus = data.OrderStatus is nameof(OrderStatus.Refunded)
                ? "Refunded"
                : data.PaymentStatus == "Captured" ? "Paid" : data.PaymentStatus ?? "Unpaid",
            PaymentMethod = PrettyMethod(data.PaymentMethod),
            PaymentReference = data.PaymentReference
        };
    }

    /// <summary>
    /// The buyer's address as one printable block. Orders hold a single address —
    /// checkout asks for one — so the bill-to and ship-to are the same by design,
    /// not by omission.
    /// </summary>
    private static string FormatAddress(Order order) =>
        string.Join(", ", new[]
        {
            order.ShipAddressLine,
            order.ShipCity,
            order.ShipPincode
        }.Where(part => !string.IsNullOrWhiteSpace(part)));

    /// <summary>
    /// Gateway method names are for machines. "upi" on a customer's bill looks like
    /// a leaked internal value; "UPI" is what they used.
    /// </summary>
    private static string? PrettyMethod(string? method) => method switch
    {
        null or "" => null,
        "upi" => "UPI",
        "card" => "Card",
        "netbanking" => "Net banking",
        "wallet" => "Wallet",
        "emi" => "EMI",
        "test-bypass" => "Test order (no payment collected)",
        _ => method
    };
}
