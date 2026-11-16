using System.Data.Common;
using Dapper;
using Microsoft.Data.SqlClient;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

/// <summary>
/// Reads and writes tax invoices.
///
/// Writing one is a once-only act: dbo.Invoices has a unique constraint on OrderId,
/// so a second attempt is refused by the database rather than by a check in code
/// that two callers could pass at the same moment. <see cref="TryCreateAsync"/>
/// turns that refusal into a normal return value, because "someone else already
/// issued it" is an expected outcome here, not a fault.
/// </summary>
public sealed class InvoiceRepository(IDbConnectionFactory db) : IInvoiceRepository
{
    /// <summary>SQL Server's error number for a unique index or constraint violation.</summary>
    private const int UniqueViolation = 2601;
    private const int DuplicateKey = 2627;

    private const string SelectInvoice = """
        SELECT InvoiceId, OrderId, InvoiceNumber, FinancialYear, InvoiceDate,
               SellerLegalName, SellerGstin, SellerAddress, SellerStateCode,
               BuyerName, BuyerAddress, BuyerGstin, PlaceOfSupplyCode,
               TaxableValue, CgstAmount, SgstAmount, IgstAmount, TotalTaxAmount, GrandTotal
        FROM   dbo.Invoices
        """;

    public async Task<InvoiceRecord?> GetByOrderIdAsync(long orderId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<InvoiceRecord>(
            new CommandDefinition($"{SelectInvoice} WHERE OrderId = @orderId;",
                new { orderId }, cancellationToken: ct));
    }

    public async Task<InvoiceRecord?> TryCreateAsync(
        InvoiceRecord invoice,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default)
    {
        const string Sql = """
            INSERT INTO dbo.Invoices
                (OrderId, InvoiceNumber, FinancialYear, InvoiceDate,
                 SellerLegalName, SellerGstin, SellerAddress, SellerStateCode,
                 BuyerName, BuyerAddress, BuyerGstin, PlaceOfSupplyCode,
                 TaxableValue, CgstAmount, SgstAmount, IgstAmount, TotalTaxAmount, GrandTotal)
            OUTPUT INSERTED.InvoiceId
            VALUES
                (@OrderId, @InvoiceNumber, @FinancialYear, @InvoiceDate,
                 @SellerLegalName, @SellerGstin, @SellerAddress, @SellerStateCode,
                 @BuyerName, @BuyerAddress, @BuyerGstin, @PlaceOfSupplyCode,
                 @TaxableValue, @CgstAmount, @SgstAmount, @IgstAmount, @TotalTaxAmount, @GrandTotal);
            """;

        try
        {
            var id = await conn.ExecuteScalarAsync<long>(
                new CommandDefinition(Sql, invoice, transaction: tx, cancellationToken: ct));

            return invoice with { InvoiceId = id };
        }
        catch (SqlException e) when (e.Number is UniqueViolation or DuplicateKey)
        {
            // Another caller got there first. The order has its invoice; that is the
            // outcome we wanted, so this is not an error.
            return null;
        }
    }

    /// <summary>
    /// Everything the printed bill needs, in one round trip: the invoice, the order
    /// it belongs to, its lines, the place of supply spelled out, and how it was paid.
    /// </summary>
    public async Task<InvoicePrintData?> GetPrintDataAsync(long orderId, CancellationToken ct = default)
    {
        const string Sql = """
            SELECT i.InvoiceId, i.OrderId, i.InvoiceNumber, i.FinancialYear, i.InvoiceDate,
                   i.SellerLegalName, i.SellerGstin, i.SellerAddress, i.SellerStateCode,
                   i.BuyerName, i.BuyerAddress, i.BuyerGstin, i.PlaceOfSupplyCode,
                   i.TaxableValue, i.CgstAmount, i.SgstAmount, i.IgstAmount,
                   i.TotalTaxAmount, i.GrandTotal
            FROM   dbo.Invoices i
            WHERE  i.OrderId = @orderId;

            SELECT o.OrderNumber, o.PlacedAt, o.Phone, o.Email, o.ItemsSubtotal,
                   o.DiscountAmount, o.CouponCode, o.ShippingCharge, o.IsInterState,
                   o.Status,
                   s.Name AS PlaceOfSupplyName
            FROM   dbo.Orders o
            LEFT   JOIN dbo.States s ON s.StateCode = o.PlaceOfSupplyCode
            WHERE  o.OrderId = @orderId;

            SELECT ProductName, Size, HsnCode, Qty, UnitPrice, LineTotal, LineDiscount,
                   GstRatePercent, TaxableValue, CgstAmount, SgstAmount, IgstAmount
            FROM   dbo.OrderLines
            WHERE  OrderId = @orderId
            ORDER  BY OrderLineId;

            SELECT TOP 1 Method, ProviderPaymentId, Status
            FROM   dbo.Payments
            WHERE  OrderId = @orderId
            ORDER  BY CASE WHEN Status = 'Captured' THEN 0 ELSE 1 END, PaymentId DESC;
            """;

        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(
            new CommandDefinition(Sql, new { orderId }, cancellationToken: ct));

        var invoice = await grid.ReadSingleOrDefaultAsync<InvoiceRecord>();
        if (invoice is null) return null;

        var order = await grid.ReadSingleOrDefaultAsync<OrderRow>();
        if (order is null) return null;

        var lines = (await grid.ReadAsync<LineRow>()).ToList();
        var payment = await grid.ReadSingleOrDefaultAsync<PaymentRow>();

        return new InvoicePrintData(
            invoice,
            order.OrderNumber,
            order.PlacedAt,
            order.Phone,
            order.Email,
            order.ItemsSubtotal,
            order.DiscountAmount,
            order.CouponCode,
            order.ShippingCharge,
            order.IsInterState,
            order.Status,
            order.PlaceOfSupplyName,
            [.. lines.Select(l => new InvoiceLine
            {
                ProductName = l.ProductName,
                Size = l.Size,
                HsnCode = l.HsnCode,
                Qty = l.Qty,
                UnitPrice = l.UnitPrice,
                // Before the discount comes off — LineTotal is stored gross.
                GrossAmount = l.LineTotal,
                Discount = l.LineDiscount,
                GstRatePercent = l.GstRatePercent,
                TaxableValue = l.TaxableValue,
                TaxAmount = l.CgstAmount + l.SgstAmount + l.IgstAmount,
                // What the customer pays for this line. Not LineTotal, which is the
                // price before this line's share of the order discount came off.
                LineTotal = l.LineTotal - l.LineDiscount
            })],
            payment?.Method,
            payment?.ProviderPaymentId,
            payment?.Status);
    }

    private sealed record OrderRow(
        string OrderNumber, DateTime PlacedAt, string Phone, string? Email,
        decimal ItemsSubtotal, decimal DiscountAmount, string? CouponCode,
        decimal ShippingCharge, bool IsInterState, string Status, string? PlaceOfSupplyName);

    private sealed record LineRow(
        string ProductName, string? Size, string? HsnCode, int Qty, decimal UnitPrice,
        decimal LineTotal, decimal LineDiscount, decimal GstRatePercent,
        decimal TaxableValue, decimal CgstAmount, decimal SgstAmount, decimal IgstAmount);

    private sealed record PaymentRow(string? Method, string? ProviderPaymentId, string Status);
}
