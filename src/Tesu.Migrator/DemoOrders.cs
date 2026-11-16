using System.Data.Common;
using System.Globalization;
using Microsoft.Data.SqlClient;
using Tesu.Domain.Common;
using Tesu.Domain.Pricing;

namespace Tesu.Migrator;

/// <summary>
/// Fills a database with believable orders, so the admin portal can be built and
/// judged against something other than an empty table.
///
/// THREE RULES, BECAUSE THIS TOUCHES A LIVE SCHEMA:
///
///   1. It only ever INSERTS. No existing row is updated or deleted, and stock is
///      deliberately left alone — a demo order that quietly ate ten jars of Tulsi
///      would be indistinguishable from a real one at stock-take.
///
///   2. Every order it writes is tagged in AdminNotes with <see cref="Marker"/>,
///      so demo data can always be told from real trade, and running the seeder
///      twice is a no-op rather than a duplicate.
///
///   3. Order numbers come from dbo.NumberSequences through the same atomic
///      UPDATE ... OUTPUT the checkout uses, so the gapless per-financial-year
///      series stays intact.
///
/// Written for a development database. Nothing stops it running elsewhere, so it
/// prints the server and database it is about to write to before it starts.
/// </summary>
internal static class DemoOrders
{
    public const string Marker = "[demo-data]";

    /// <summary>Madhya Pradesh — the seller's own state, so CGST+SGST applies there.</summary>
    private const string SellerState = "23";

    private const decimal GstRate = 5m;
    private const decimal ShippingFlat = 99m;
    private const decimal FreeShippingAbove = 1500m;

    private sealed record Item(string Sku, string Name, string? Size, decimal UnitPrice, int ProductId, int Qty);

    /// <summary>
    /// One gift box on an order. `Contents` is the snapshot of what was inside it
    /// at the time of sale, which is what the invoice and the packing list read —
    /// the bundle itself is free to change afterwards.
    /// </summary>
    private sealed record Box(
        int BundleId,
        string Key,
        string Name,
        decimal UnitPrice,
        (int ProductId, string Slug, string Name)[] Contents);

    private sealed record Recipe(
        string Status,
        int DaysAgo,
        string Customer,
        string Email,
        string Phone,
        string Address,
        string City,
        string StateCode,
        string Pincode,
        Item[] Lines,
        Box? GiftBox = null,
        string? Courier = null,
        string? Awb = null,
        string? PaymentMethod = "upi",
        string? CancelReason = null);

    public static async Task<int> SeedAsync(string connectionString, CancellationToken ct = default)
    {
        await using var conn = new SqlConnection(connectionString);
        await conn.OpenAsync(ct);

        Console.WriteLine($"Target: {conn.DataSource} / {conn.Database}");

        var existing = await CountDemoOrdersAsync(conn, ct);
        if (existing > 0)
        {
            Console.WriteLine($"{existing} demo orders are already present — nothing written.");
            Console.WriteLine("To clear them:  DELETE FROM dbo.Orders WHERE AdminNotes LIKE '%[demo-data]%';");
            return 0;
        }

        var catalogue = await LoadCatalogueAsync(conn, ct);
        if (catalogue.Count == 0)
        {
            Console.Error.WriteLine("No active products found. Apply the migrations first.");
            return 1;
        }

        // Loose jars first, then one order per gift-box combination.
        var boxes = await LoadGiftBoxesAsync(conn, ct);
        var recipes = BuildRecipes(catalogue).Concat(BuildGiftRecipes(boxes)).ToArray();

        var written = 0;
        foreach (var recipe in recipes)
        {
            await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(ct);
            try
            {
                var number = await WriteOrderAsync(conn, tx, recipe, ct);
                await tx.CommitAsync(ct);
                written++;
                Console.WriteLine($"  {number}  {recipe.Status,-14} {recipe.Customer}");
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync(ct);
                Console.Error.WriteLine($"  failed on {recipe.Customer}: {ex.Message}");
                throw;
            }
        }

        Console.WriteLine();
        Console.WriteLine($"Wrote {written} demo orders.");
        Console.WriteLine("Existing rows untouched. Stock deliberately unchanged.");
        return 0;
    }

    /// <summary>
    /// Removes the demo orders and nothing else.
    ///
    /// Every statement is filtered by the marker, so real trade cannot be caught
    /// by any of them even by accident.
    ///
    /// The children have to be taken in order. Order lines, status history and
    /// coupon redemptions carry ON DELETE CASCADE and go on their own; payments
    /// and refunds do not, by design — a payment record outliving a deleted order
    /// is exactly what you want in a system that moves money, and the schema is
    /// right to refuse. So they are removed explicitly first, refunds before
    /// payments, and the whole thing runs in one transaction: either the demo
    /// data goes completely or none of it does.
    /// </summary>
    public static async Task<int> ResetAsync(string connectionString, CancellationToken ct = default)
    {
        await using var conn = new SqlConnection(connectionString);
        await conn.OpenAsync(ct);

        Console.WriteLine($"Target: {conn.DataSource} / {conn.Database}");

        var before = await CountDemoOrdersAsync(conn, ct);
        if (before == 0)
        {
            Console.WriteLine("No demo orders here — nothing to remove.");
            return 0;
        }

        var marker = $"%{Marker}%";
        const string demoOrders = "SELECT OrderId FROM dbo.Orders WHERE AdminNotes LIKE @marker";

        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(ct);
        try
        {
            await ExecuteAsync(conn, tx,
                $"DELETE FROM dbo.Refunds WHERE OrderId IN ({demoOrders});", ct, ("@marker", marker));

            await ExecuteAsync(conn, tx,
                $"DELETE FROM dbo.Payments WHERE OrderId IN ({demoOrders});", ct, ("@marker", marker));

            // Invoices and credit notes are not written by the seeder, but a demo
            // order that has since been invoiced by hand would block the delete.
            await ExecuteAsync(conn, tx,
                $"DELETE FROM dbo.CreditNotes WHERE OrderId IN ({demoOrders});", ct, ("@marker", marker));

            await ExecuteAsync(conn, tx,
                $"DELETE FROM dbo.Invoices WHERE OrderId IN ({demoOrders});", ct, ("@marker", marker));

            await ExecuteAsync(conn, tx,
                "DELETE FROM dbo.Orders WHERE AdminNotes LIKE @marker;", ct, ("@marker", marker));

            await tx.CommitAsync(ct);
        }
        catch
        {
            await tx.RollbackAsync(ct);
            throw;
        }

        Console.WriteLine($"Removed {before} demo orders. Real orders untouched.");
        return 0;
    }

    // ── what gets written ────────────────────────────────────────────────────

    /// <summary>
    /// A fortnight of trade, chosen to exercise every screen rather than to look
    /// tidy: money waiting to be packed, parcels in transit, completed sales for
    /// the revenue figures, and the awkward ones — a failed payment, a
    /// cancellation, a return, a refund. An admin screen that only ever shows
    /// happy orders is a demo, not a tool.
    /// </summary>
    private static Recipe[] BuildRecipes(IReadOnlyList<Item> catalogue)
    {
        Item Pick(int index, int qty) => catalogue[index % catalogue.Count] with { Qty = qty };

        return
        [
            // Paid, nothing done yet: the queue an owner opens the laptop to.
            new("Paid", 0, "Ananya Iyer", "ananya.iyer@example.com", "9845012345",
                "12 Turner Road, Bandra West", "Mumbai", "27", "400050",
                [Pick(0, 2)]),

            new("Paid", 0, "Rohit Malhotra", "rohit.malhotra@example.com", "9812345670",
                "44 Sector 15A", "Noida", "09", "201301",
                [Pick(1, 1), Pick(2, 1)]),

            new("Paid", 1, "Meera Nair", "meera.nair@example.com", "9847001122",
                "8 Panampilly Nagar", "Kochi", "32", "682036",
                [Pick(3, 4)]),

            // Mid-flight: picked, packed, handed over.
            new("Processing", 1, "Vikram Deshpande", "vikram.d@example.com", "9822014455",
                "301 Sahyadri Apartments, Kothrud", "Pune", "27", "411038",
                [Pick(0, 1), Pick(1, 2)]),

            new("Packed", 2, "Sneha Kulkarni", "sneha.kulkarni@example.com", "9890033441",
                "22 Vijay Nagar", "Indore", SellerState, "452010",
                [Pick(2, 3)]),

            new("Shipped", 3, "Arjun Reddy", "arjun.reddy@example.com", "9701122334",
                "Flat 7B, Jubilee Hills Road 36", "Hyderabad", "36", "500033",
                [Pick(1, 1)], Courier: "Delhivery", Awb: "DLV3391827460"),

            new("Shipped", 4, "Fatima Sheikh", "fatima.sheikh@example.com", "9833445566",
                "19 Park Circus", "Kolkata", "19", "700017",
                [Pick(0, 1), Pick(3, 1)], Courier: "Blue Dart", Awb: "BD77120934"),

            // Completed trade — what the revenue numbers are built from.
            new("Delivered", 6, "Karthik Subramanian", "karthik.s@example.com", "9884556677",
                "5 Cathedral Road", "Chennai", "33", "600086",
                [Pick(2, 2)], Courier: "Delhivery", Awb: "DLV3391712008", PaymentMethod: "card"),

            new("Delivered", 8, "Priya Chandel", "priya.chandel@example.com", "9827011223",
                "88 New Palasia", "Indore", SellerState, "452001",
                [Pick(0, 3)], Courier: "India Post", Awb: "IP884120073", PaymentMethod: "netbanking"),

            new("Delivered", 11, "Daniel Fernandes", "d.fernandes@example.com", "9820991100",
                "6 Hill Road", "Mumbai", "27", "400050",
                [Pick(1, 1), Pick(2, 1), Pick(3, 1)], Courier: "Blue Dart", Awb: "BD77008812"),

            new("Delivered", 15, "Ritu Bansal", "ritu.bansal@example.com", "9811223344",
                "C-9 Greater Kailash II", "New Delhi", "07", "110048",
                [Pick(3, 2)], Courier: "Delhivery", Awb: "DLV3390118845"),

            // The awkward ones.
            new("PendingPayment", 0, "Sameer Qureshi", "sameer.q@example.com", "9769887766",
                "14 Chembur Colony", "Mumbai", "27", "400071",
                [Pick(0, 1)], PaymentMethod: null),

            new("PaymentFailed", 2, "Neha Joshi", "neha.joshi@example.com", "9922113344",
                "77 Baner Road", "Pune", "27", "411045",
                [Pick(2, 2)], PaymentMethod: "card"),

            new("Cancelled", 5, "Imran Khan", "imran.k@example.com", "9700112233",
                "23 Banjara Hills Road 12", "Hyderabad", "36", "500034",
                [Pick(1, 1)], CancelReason: "Customer ordered twice by mistake"),

            new("Returned", 9, "Lakshmi Menon", "lakshmi.menon@example.com", "9846778899",
                "3 Marine Drive", "Kochi", "32", "682031",
                [Pick(0, 1)], Courier: "India Post", Awb: "IP883991204"),

            new("Refunded", 12, "Gaurav Sethi", "gaurav.sethi@example.com", "9873344556",
                "41 Rajouri Garden", "New Delhi", "07", "110027",
                [Pick(3, 1)], CancelReason: "Jar arrived cracked"),
        ];
    }

    /// <summary>
    /// One order per gift-box combination — all fifteen of them.
    ///
    /// Every demo order until now was loose jars, which meant the admin had never
    /// once rendered a bundle line: no combination name, no contents snapshot, no
    /// box price. Those are exactly the lines most likely to break a
    /// packing slip or an invoice, so they belong in the sample data.
    ///
    /// Statuses and destinations are rotated across the set rather than repeated,
    /// so the boxes turn up throughout the workflow instead of piling into one
    /// filter.
    /// </summary>
    private static Recipe[] BuildGiftRecipes(IReadOnlyList<Box> boxes)
    {
        (string Status, string? Courier, string? Awb)[] states =
        [
            ("Paid", null, null),
            ("Processing", null, null),
            ("Packed", null, null),
            ("Shipped", "Delhivery", "DLV77"),
            ("Delivered", "Blue Dart", "BD55"),
        ];

        (string Name, string Email, string Phone, string Address, string City, string State, string Pin)[] buyers =
        [
            ("Aditi Rao", "aditi.rao@example.com", "9845110022", "27 Indiranagar 100ft Road", "Bengaluru", "29", "560038"),
            ("Nikhil Bhatt", "nikhil.bhatt@example.com", "9825110033", "14 CG Road", "Ahmedabad", "24", "380009"),
            ("Shreya Ghoshal", "shreya.g@example.com", "9831110044", "9 Salt Lake Sector V", "Kolkata", "19", "700091"),
            ("Manav Chopra", "manav.chopra@example.com", "9811110055", "31 Hauz Khas Village", "New Delhi", "07", "110016"),
            ("Divya Pillai", "divya.pillai@example.com", "9847110066", "12 MG Road", "Kochi", "32", "682011"),
        ];

        return boxes.Select((box, i) =>
        {
            var (status, courier, awb) = states[i % states.Length];
            var b = buyers[i % buyers.Length];
            var jars = box.Contents.Length;

            return new Recipe(
                Status: status,
                // Spread them across three weeks so the charts have something to draw.
                DaysAgo: 1 + (i * 17) % 20,
                Customer: b.Name,
                Email: b.Email,
                Phone: b.Phone,
                Address: b.Address,
                City: b.City,
                StateCode: b.State,
                Pincode: b.Pin,
                Lines: [],
                GiftBox: box,
                Courier: courier,
                Awb: awb is null ? null : $"{awb}{1000 + i}",
                PaymentMethod: i % 3 == 0 ? "card" : i % 3 == 1 ? "upi" : "netbanking");
        }).ToArray();
    }

    // ── one order ────────────────────────────────────────────────────────────

    private static async Task<string> WriteOrderAsync(
        SqlConnection conn, SqlTransaction tx, Recipe r, CancellationToken ct)
    {
        // Spread the clock a little so two orders never share a timestamp.
        var placedAt = DateTime.UtcNow.AddDays(-r.DaysAgo).AddHours(-(r.Customer.Length % 9));
        var financialYear = FinancialYear.ForUtc(placedAt);
        var orderNumber = await AllocateOrderNumberAsync(conn, tx, financialYear, ct);

        var interState = !string.Equals(r.StateCode, SellerState, StringComparison.Ordinal);

        var itemsSubtotal = GstCalculator.Round(
            r.Lines.Sum(l => l.UnitPrice * l.Qty) + (r.GiftBox?.UnitPrice ?? 0m));
        var shipping = itemsSubtotal >= FreeShippingAbove ? 0m : ShippingFlat;
        var grandTotal = GstCalculator.Round(itemsSubtotal + shipping);

        // Shipping is a composite supply, so it carries the same rate as the goods.
        var tax = GstCalculator.FromInclusive(grandTotal, GstRate, interState);

        var paidAt = r.Status is "PendingPayment" or "PaymentFailed"
            ? (object)DBNull.Value
            : placedAt.AddMinutes(3);

        var cancelledAt = r.Status is "Cancelled" or "Refunded"
            ? (object)placedAt.AddDays(1)
            : DBNull.Value;

        const string insertOrder = """
            INSERT INTO dbo.Orders
                (OrderNumber, Status, CustomerName, Email, Phone,
                 ShipAddressLine, ShipCity, ShipStateCode, ShipPincode,
                 ItemsSubtotal, ShippingCharge, DiscountAmount, GrandTotal,
                 PlaceOfSupplyCode, IsInterState, TaxableValue,
                 CgstAmount, SgstAmount, IgstAmount, TotalTaxAmount,
                 PlacedAt, PaidAt, CancelledAt, CancelReason, AdminNotes, CreatedAt, UpdatedAt)
            OUTPUT inserted.OrderId
            VALUES
                (@number, @status, @name, @email, @phone,
                 @addr, @city, @state, @pin,
                 @items, @ship, 0, @total,
                 @pos, @inter, @taxable,
                 @cgst, @sgst, @igst, @tax,
                 @placed, @paid, @cancelled, @reason, @notes, @placed, @placed);
            """;

        var orderId = Convert.ToInt64(await ScalarAsync(conn, tx, insertOrder, ct,
            ("@number", orderNumber), ("@status", r.Status), ("@name", r.Customer),
            ("@email", r.Email), ("@phone", r.Phone), ("@addr", r.Address),
            ("@city", r.City), ("@state", r.StateCode), ("@pin", r.Pincode),
            ("@items", itemsSubtotal), ("@ship", shipping), ("@total", grandTotal),
            ("@pos", r.StateCode), ("@inter", interState), ("@taxable", tax.TaxableValue),
            ("@cgst", tax.CgstAmount), ("@sgst", tax.SgstAmount), ("@igst", tax.IgstAmount),
            ("@tax", tax.TotalTax), ("@placed", placedAt), ("@paid", paidAt),
            ("@cancelled", cancelledAt),
            ("@reason", (object?)r.CancelReason ?? DBNull.Value),
            ("@notes", $"{Marker} sample order for admin development")), CultureInfo.InvariantCulture);

        foreach (var line in r.Lines)
        {
            var lineTotal = GstCalculator.Round(line.UnitPrice * line.Qty);
            var lineTax = GstCalculator.FromInclusive(lineTotal, GstRate, interState);

            await ExecuteAsync(conn, tx, """
                INSERT INTO dbo.OrderLines
                    (OrderId, ProductId, LineType, Sku, ProductName, Size, Qty,
                     UnitPrice, LineTotal, GstRatePercent, TaxableValue,
                     CgstAmount, SgstAmount, IgstAmount)
                VALUES
                    (@order, @product, 'Product', @sku, @name, @size, @qty,
                     @unit, @total, @rate, @taxable, @cgst, @sgst, @igst);
                """, ct,
                ("@order", orderId), ("@product", line.ProductId), ("@sku", line.Sku),
                ("@name", line.Name), ("@size", (object?)line.Size ?? DBNull.Value),
                ("@qty", line.Qty), ("@unit", line.UnitPrice), ("@total", lineTotal),
                ("@rate", GstRate), ("@taxable", lineTax.TaxableValue),
                ("@cgst", lineTax.CgstAmount), ("@sgst", lineTax.SgstAmount),
                ("@igst", lineTax.IgstAmount));
        }

        if (r.GiftBox is { } box)
        {
            var boxTotal = GstCalculator.Round(box.UnitPrice);
            var boxTax = GstCalculator.FromInclusive(boxTotal, GstRate, interState);

            // The contents snapshot is what a packing slip reads. Recording the
            // product ids alongside the names is what lets stock be released if the
            // order is later cancelled.
            var contents = string.Concat(
                "[",
                string.Join(",", box.Contents.Select(c =>
                    $"{{\"productId\":{c.ProductId},\"slug\":\"{c.Slug}\",\"name\":\"{c.Name}\",\"qty\":1}}")),
                "]");

            await ExecuteAsync(conn, tx, """
                INSERT INTO dbo.OrderLines
                    (OrderId, BundleId, LineType, Sku, ProductName, Qty, BundleContentsJson,
                     UnitPrice, LineTotal, GstRatePercent, TaxableValue,
                     CgstAmount, SgstAmount, IgstAmount)
                VALUES
                    (@order, @bundle, 'Bundle', @sku, @name, 1, @contents,
                     @unit, @total, @rate, @taxable, @cgst, @sgst, @igst);
                """, ct,
                ("@order", orderId), ("@bundle", box.BundleId), ("@sku", box.Key),
                ("@name", $"{box.Name} ({string.Join(" + ", box.Contents.Select(c => c.Name))})"),
                ("@contents", contents),
                ("@unit", box.UnitPrice), ("@total", boxTotal),
                ("@rate", GstRate), ("@taxable", boxTax.TaxableValue),
                ("@cgst", boxTax.CgstAmount), ("@sgst", boxTax.SgstAmount),
                ("@igst", boxTax.IgstAmount));
        }

        await WriteHistoryAsync(conn, tx, orderId, r.Status, placedAt, ct);
        await WritePaymentAsync(conn, tx, orderId, r, grandTotal, placedAt, ct);
        await WriteShipmentAsync(conn, tx, orderId, r, placedAt, ct);

        return orderNumber;
    }

    /// <summary>
    /// Writes the transitions an order in this state must have passed through, so
    /// the timeline reads as history rather than as a single jump.
    /// </summary>
    private static async Task WriteHistoryAsync(
        SqlConnection conn, SqlTransaction tx, long orderId, string status, DateTime placedAt, CancellationToken ct)
    {
        string[] path = status switch
        {
            "PendingPayment" => ["PendingPayment"],
            "PaymentFailed" => ["PendingPayment", "PaymentFailed"],
            "Paid" => ["PendingPayment", "Paid"],
            "Processing" => ["PendingPayment", "Paid", "Processing"],
            "Packed" => ["PendingPayment", "Paid", "Processing", "Packed"],
            "Shipped" => ["PendingPayment", "Paid", "Processing", "Packed", "Shipped"],
            "Delivered" => ["PendingPayment", "Paid", "Processing", "Packed", "Shipped", "Delivered"],
            "Cancelled" => ["PendingPayment", "Paid", "Cancelled"],
            "Returned" => ["PendingPayment", "Paid", "Processing", "Packed", "Shipped", "Delivered", "Returned"],
            "Refunded" => ["PendingPayment", "Paid", "Cancelled", "Refunded"],
            _ => [status]
        };

        for (var i = 0; i < path.Length; i++)
        {
            await ExecuteAsync(conn, tx, """
                INSERT INTO dbo.OrderStatusHistory (OrderId, FromStatus, ToStatus, ChangedBy, CreatedAt)
                VALUES (@order, @from, @to, @by, @at);
                """, ct,
                ("@order", orderId),
                ("@from", i == 0 ? DBNull.Value : path[i - 1]),
                ("@to", path[i]),
                ("@by", i == 0 ? "system" : "founder@dihat.in"),
                ("@at", placedAt.AddHours(i * 7)));
        }
    }

    private static async Task WritePaymentAsync(
        SqlConnection conn, SqlTransaction tx, long orderId, Recipe r,
        decimal grandTotal, DateTime placedAt, CancellationToken ct)
    {
        // No attempt was made on an order still waiting at the payment page.
        if (r.PaymentMethod is null) return;

        var captured = r.Status is not ("PendingPayment" or "PaymentFailed");
        var failed = r.Status == "PaymentFailed";

        await ExecuteAsync(conn, tx, """
            INSERT INTO dbo.Payments
                (OrderId, Provider, ProviderOrderId, ProviderPaymentId, Status, Method,
                 AmountInPaise, FailureReason, AuthorizedAt, CapturedAt, FailedAt, CreatedAt, UpdatedAt)
            VALUES
                (@order, 'Razorpay', @rzpOrder, @rzpPayment, @status, @method,
                 @paise, @failure, @auth, @captured, @failed, @created, @created);
            """, ct,
            ("@order", orderId),
            ("@rzpOrder", $"order_DEMO{orderId:D8}"),
            ("@rzpPayment", captured ? $"pay_DEMO{orderId:D8}" : DBNull.Value),
            ("@status", captured ? "Captured" : failed ? "Failed" : "Created"),
            ("@method", r.PaymentMethod),
            ("@paise", (long)(grandTotal * 100m)),
            ("@failure", failed ? "Bank declined the transaction (insufficient funds)" : DBNull.Value),
            ("@auth", captured ? placedAt.AddMinutes(2) : DBNull.Value),
            ("@captured", captured ? placedAt.AddMinutes(3) : DBNull.Value),
            ("@failed", failed ? placedAt.AddMinutes(2) : DBNull.Value),
            ("@created", placedAt));
    }

    private static async Task WriteShipmentAsync(
        SqlConnection conn, SqlTransaction tx, long orderId, Recipe r, DateTime placedAt, CancellationToken ct)
    {
        if (r.Awb is null) return;

        var shippedAt = placedAt.AddDays(1);
        var delivered = r.Status is "Delivered" or "Returned";

        await ExecuteAsync(conn, tx, """
            INSERT INTO dbo.Shipments
                (OrderId, CourierName, AwbNumber, TrackingUrl, Status,
                 ShippedAt, DeliveredAt, WeightGrams, ShippingCost, CreatedAt, UpdatedAt)
            VALUES
                (@order, @courier, @awb, @url, @status,
                 @shipped, @delivered, @weight, @cost, @created, @created);
            """, ct,
            ("@order", orderId), ("@courier", r.Courier!), ("@awb", r.Awb),
            ("@url", $"https://track.example.com/{r.Awb}"),
            ("@status", delivered ? "Delivered" : "InTransit"),
            ("@shipped", shippedAt),
            ("@delivered", delivered ? shippedAt.AddDays(2) : DBNull.Value),
            ("@weight", 450 * (r.Lines.Sum(l => l.Qty) + (r.GiftBox?.Contents.Length ?? 0))),
            ("@cost", 62m),
            ("@created", shippedAt));
    }

    // ── plumbing ─────────────────────────────────────────────────────────────

    private static async Task<int> CountDemoOrdersAsync(SqlConnection conn, CancellationToken ct)
    {
        var value = await ScalarAsync(conn, null,
            "SELECT COUNT(*) FROM dbo.Orders WHERE AdminNotes LIKE @marker;", ct,
            ("@marker", $"%{Marker}%"));
        return Convert.ToInt32(value, CultureInfo.InvariantCulture);
    }

    private static async Task<IReadOnlyList<Item>> LoadCatalogueAsync(SqlConnection conn, CancellationToken ct)
    {
        var rows = new List<Item>();

        await using var cmd = new SqlCommand(
            "SELECT ProductId, Slug, Name, Size, UnitPrice FROM dbo.Products WHERE IsActive = 1 ORDER BY SortOrder, ProductId;",
            conn);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        while (await reader.ReadAsync(ct))
        {
            rows.Add(new Item(
                Sku: reader.GetString(1),
                Name: reader.GetString(2),
                Size: reader.IsDBNull(3) ? null : reader.GetString(3),
                UnitPrice: reader.GetDecimal(4),
                ProductId: reader.GetInt32(0),
                Qty: 1));
        }

        return rows;
    }

    /// <summary>
    /// Every active gift box, with the jars inside it, priced as the sum of its
    /// jars like the storefront, so the sample orders agree with the shop.
    /// </summary>
    private static async Task<IReadOnlyList<Box>> LoadGiftBoxesAsync(
        SqlConnection conn, CancellationToken ct)
    {
        var boxes = new List<(int BundleId, string Key, string Name)>();

        await using (var cmd = new SqlCommand(
            "SELECT BundleId, BundleKey, Name FROM dbo.Bundles WHERE IsActive = 1 ORDER BY BundleId;", conn))
        await using (var reader = await cmd.ExecuteReaderAsync(ct))
        {
            while (await reader.ReadAsync(ct))
            {
                boxes.Add((reader.GetInt32(0), reader.GetString(1), reader.GetString(2)));
            }
        }

        var result = new List<Box>(boxes.Count);

        foreach (var (bundleId, key, name) in boxes)
        {
            var contents = new List<(int, string, string)>();
            decimal sum = 0m;

            await using var cmd = new SqlCommand("""
                SELECT p.ProductId, p.Slug, p.Name, p.UnitPrice, bi.Qty
                FROM   dbo.BundleItems bi
                JOIN   dbo.Products p ON p.ProductId = bi.ProductId
                WHERE  bi.BundleId = @bundleId
                ORDER  BY p.SortOrder, p.ProductId;
                """, conn);
            cmd.Parameters.AddWithValue("@bundleId", bundleId);

            await using (var reader = await cmd.ExecuteReaderAsync(ct))
            {
                while (await reader.ReadAsync(ct))
                {
                    contents.Add((reader.GetInt32(0), reader.GetString(1), reader.GetString(2)));
                    sum += reader.GetDecimal(3) * reader.GetInt32(4);
                }
            }

            if (contents.Count == 0) continue;

            result.Add(new Box(bundleId, key, name, sum, [.. contents]));
        }

        return result;
    }

    /// <summary>
    /// The same atomic allocation the checkout uses, so demo orders take real
    /// numbers in the real series instead of inventing their own.
    /// </summary>
    private static async Task<string> AllocateOrderNumberAsync(
        SqlConnection conn, SqlTransaction tx, string financialYear, CancellationToken ct)
    {
        await ExecuteAsync(conn, tx, """
            IF NOT EXISTS (SELECT 1 FROM dbo.NumberSequences WITH (UPDLOCK, HOLDLOCK)
                           WHERE SequenceName = 'Order' AND FinancialYear = @fy)
                INSERT INTO dbo.NumberSequences (SequenceName, FinancialYear, NextValue, Prefix)
                VALUES ('Order', @fy, 1,
                        ISNULL((SELECT TOP 1 Prefix FROM dbo.NumberSequences
                                WHERE SequenceName = 'Order' ORDER BY FinancialYear DESC), 'DIHAT'));
            """, ct, ("@fy", financialYear));

        await using var cmd = new SqlCommand("""
            UPDATE dbo.NumberSequences
            SET    NextValue = NextValue + 1
            OUTPUT deleted.NextValue AS SeqValue, deleted.Prefix AS Prefix
            WHERE  SequenceName = 'Order' AND FinancialYear = @fy;
            """, conn, tx);
        cmd.Parameters.AddWithValue("@fy", financialYear);

        await using var reader = await cmd.ExecuteReaderAsync(ct);
        if (!await reader.ReadAsync(ct))
        {
            throw new InvalidOperationException($"Could not allocate an order number for {financialYear}.");
        }

        var seq = reader.GetInt32(reader.GetOrdinal("SeqValue"));
        var prefix = reader.GetString(reader.GetOrdinal("Prefix"));

        return $"{prefix}-{financialYear}-{seq.ToString("D4", CultureInfo.InvariantCulture)}";
    }

    private static async Task ExecuteAsync(
        SqlConnection conn, SqlTransaction? tx, string sql, CancellationToken ct,
        params (string Name, object Value)[] parameters)
    {
        await using var cmd = new SqlCommand(sql, conn, tx);
        foreach (var (name, value) in parameters) cmd.Parameters.AddWithValue(name, value);
        await cmd.ExecuteNonQueryAsync(ct);
    }

    private static async Task<object?> ScalarAsync(
        SqlConnection conn, SqlTransaction? tx, string sql, CancellationToken ct,
        params (string Name, object Value)[] parameters)
    {
        await using var cmd = new SqlCommand(sql, conn, tx);
        foreach (var (name, value) in parameters) cmd.Parameters.AddWithValue(name, value);
        return await cmd.ExecuteScalarAsync(ct);
    }
}
