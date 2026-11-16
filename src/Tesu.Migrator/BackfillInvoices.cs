using System.Data.Common;
using Dapper;
using Microsoft.Data.SqlClient;
using Tesu.Domain.Common;
using Tesu.Infrastructure.Data;

namespace Tesu.Migrator;

/// <summary>
/// Raises tax invoices for orders that were paid before invoicing existed.
///
/// From now on every payment raises its own invoice. But fifty orders were taken
/// before that code was written, and each of them is a supply that legally needs a
/// numbered bill. This issues them once, in the order the payments actually came
/// in, so the series reads in the same sequence the money did.
///
/// A command rather than a migration, for the same reason coupons are: it touches
/// business records, not schema, and running it is a decision someone makes rather
/// than something a deploy does on its own. It is also idempotent — the unique
/// constraint on Invoices.OrderId means a second run issues nothing.
/// </summary>
public static class BackfillInvoices
{
    public static async Task<int> RunAsync(string connectionString, bool dryRun)
    {
        var sequences = new NumberSequenceRepository();

        await using var conn = new SqlConnection(connectionString);
        await conn.OpenAsync();

        var settings = (await conn.QueryAsync<(string Key, string Value)>(
                "SELECT [Key], [Value] FROM dbo.Settings;"))
            .ToDictionary(r => r.Key, r => r.Value, StringComparer.OrdinalIgnoreCase);

        /*
            Paid, and not yet invoiced.

            PaidAt is the test rather than Status, because an order that has since
            been delivered, returned or refunded was still a supply and still needs
            its invoice. A refund is answered with a credit note later, never by
            leaving the original bill unissued.
        */
        const string Pending = """
            SELECT o.OrderId, o.OrderNumber, o.PaidAt, o.CustomerName,
                   o.ShipAddressLine, o.ShipCity, o.ShipPincode,
                   o.PlaceOfSupplyCode, o.BuyerGstin,
                   o.TaxableValue, o.CgstAmount, o.SgstAmount, o.IgstAmount,
                   o.TotalTaxAmount, o.GrandTotal
            FROM   dbo.Orders o
            LEFT   JOIN dbo.Invoices i ON i.OrderId = o.OrderId
            WHERE  o.PaidAt IS NOT NULL
              AND  i.InvoiceId IS NULL
            ORDER  BY o.PaidAt, o.OrderId;
            """;

        var pending = (await conn.QueryAsync<PendingOrder>(Pending)).ToList();

        if (pending.Count == 0)
        {
            Console.WriteLine("Every paid order already has an invoice. Nothing to do.");
            return 0;
        }

        Console.WriteLine($"{pending.Count} paid order(s) without an invoice.");

        if (dryRun)
        {
            foreach (var o in pending)
            {
                Console.WriteLine($"  would invoice {o.OrderNumber}  paid {o.PaidAt:yyyy-MM-dd}  ₹{o.GrandTotal:0.00}");
            }

            Console.WriteLine("\nDry run — nothing was written. Re-run without --dry-run to issue.");
            return 0;
        }

        var issued = 0;

        foreach (var order in pending)
        {
            // One transaction per invoice: the number and the row it belongs to are
            // written together, so an interruption halfway through the batch cannot
            // leave an allocated number with no invoice behind it.
            await using var tx = await conn.BeginTransactionAsync();

            var financialYear = FinancialYear.ForUtc(order.PaidAt);

            // The API's own allocator, not a copy of it. Number format and the
            // create-the-year-on-first-use behaviour then cannot drift between the
            // backfill and every invoice raised after it.
            var number = await sequences.AllocateAsync("Invoice", financialYear, conn, (DbTransaction)tx);

            await conn.ExecuteAsync(
                """
                INSERT INTO dbo.Invoices
                    (OrderId, InvoiceNumber, FinancialYear, InvoiceDate,
                     SellerLegalName, SellerGstin, SellerAddress, SellerStateCode,
                     BuyerName, BuyerAddress, BuyerGstin, PlaceOfSupplyCode,
                     TaxableValue, CgstAmount, SgstAmount, IgstAmount, TotalTaxAmount, GrandTotal)
                VALUES
                    (@OrderId, @InvoiceNumber, @FinancialYear, @InvoiceDate,
                     @SellerLegalName, @SellerGstin, @SellerAddress, @SellerStateCode,
                     @BuyerName, @BuyerAddress, @BuyerGstin, @PlaceOfSupplyCode,
                     @TaxableValue, @CgstAmount, @SgstAmount, @IgstAmount, @TotalTaxAmount, @GrandTotal);
                """,
                new
                {
                    order.OrderId,
                    InvoiceNumber = number,
                    FinancialYear = financialYear,
                    InvoiceDate = order.PaidAt.Date,
                    SellerLegalName = settings.GetValueOrDefault("gst.seller_legal_name", "Nectabee Farms LLP"),
                    SellerGstin = settings.GetValueOrDefault("gst.seller_gstin"),
                    SellerAddress = settings.GetValueOrDefault("gst.seller_address", ""),
                    SellerStateCode = settings.GetValueOrDefault("gst.seller_state_code", "08"),
                    BuyerName = order.CustomerName,
                    BuyerAddress = string.Join(", ", new[]
                        {
                            order.ShipAddressLine, order.ShipCity, order.ShipPincode
                        }.Where(p => !string.IsNullOrWhiteSpace(p))),
                    order.BuyerGstin,
                    order.PlaceOfSupplyCode,
                    order.TaxableValue,
                    order.CgstAmount,
                    order.SgstAmount,
                    order.IgstAmount,
                    order.TotalTaxAmount,
                    order.GrandTotal
                },
                tx);

            await tx.CommitAsync();
            issued++;

            Console.WriteLine($"  {number}  <-  {order.OrderNumber}");
        }

        Console.WriteLine($"\nIssued {issued} invoice(s).");
        return 0;
    }

    private sealed record PendingOrder(
        long OrderId, string OrderNumber, DateTime PaidAt, string CustomerName,
        string ShipAddressLine, string ShipCity, string ShipPincode,
        string PlaceOfSupplyCode, string? BuyerGstin,
        decimal TaxableValue, decimal CgstAmount, decimal SgstAmount, decimal IgstAmount,
        decimal TotalTaxAmount, decimal GrandTotal);
}
