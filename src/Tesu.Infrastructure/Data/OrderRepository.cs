using System.Data.Common;
using System.Text;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;
using Tesu.Domain.Orders;
using Tesu.Domain.Pricing;

namespace Tesu.Infrastructure.Data;

public sealed class OrderRepository(IDbConnectionFactory db) : IOrderRepository
{
    public async Task<CreatedOrder> CreateAsync(
        NewOrder order, DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        const string insertOrder = """
            INSERT INTO dbo.Orders
                (OrderNumber, CustomerId, Status,
                 CustomerName, Email, Phone,
                 ShipAddressLine, ShipCity, ShipStateCode, ShipPincode,
                 ItemsSubtotal, ShippingCharge, DiscountAmount, GrandTotal,
                 PlaceOfSupplyCode, IsInterState, TaxableValue,
                 CgstAmount, SgstAmount, IgstAmount, TotalTaxAmount,
                 CouponId, CouponCode, BuyerGstin, PaymentMethod)
            OUTPUT inserted.OrderId, inserted.PublicId
            VALUES
                (@OrderNumber, @CustomerId, 'PendingPayment',
                 @CustomerName, @Email, @Phone,
                 @ShipAddressLine, @ShipCity, @ShipStateCode, @ShipPincode,
                 @ItemsSubtotal, @ShippingCharge, @DiscountAmount, @GrandTotal,
                 @PlaceOfSupplyCode, @IsInterState, @TaxableValue,
                 @CgstAmount, @SgstAmount, @IgstAmount, @TotalTaxAmount,
                 @CouponId, @CouponCode, @BuyerGstin, @PaymentMethod);
            """;

        var t = order.Totals;
        var c = order.Customer;

        var created = await conn.QuerySingleAsync<CreatedOrder>(new CommandDefinition(insertOrder, new
        {
            order.OrderNumber,
            order.CustomerId,
            CustomerName = c.Name,
            c.Email,
            c.Phone,
            ShipAddressLine = c.AddressLine,
            ShipCity = c.City,
            ShipStateCode = c.StateCode,
            ShipPincode = c.Pincode,
            ItemsSubtotal = t.Subtotal,
            t.ShippingCharge,
            t.DiscountAmount,
            t.GrandTotal,
            t.PlaceOfSupplyCode,
            t.IsInterState,
            t.TaxableValue,
            t.CgstAmount,
            t.SgstAmount,
            t.IgstAmount,
            TotalTaxAmount = t.TotalTaxAmount,
            order.CouponId,
            order.CouponCode,
            order.BuyerGstin,
            order.PaymentMethod
        }, transaction: tx, cancellationToken: ct));

        var orderId = created.OrderId;

        const string insertLine = """
            INSERT INTO dbo.OrderLines
                (OrderId, ProductId, BundleId, LineType, Sku, ProductName, Size, ImageUrl,
                 BundleContentsJson, Qty, UnitPrice, LineTotal, LineDiscount,
                 HsnCode, GstRatePercent, TaxableValue, CgstAmount, SgstAmount, IgstAmount)
            VALUES
                (@OrderId, @ProductId, @BundleId, @LineType, @Sku, @ProductName, @Size, @ImageUrl,
                 @BundleContentsJson, @Qty, @UnitPrice, @LineTotal, @LineDiscount,
                 @HsnCode, @GstRatePercent, @TaxableValue, @CgstAmount, @SgstAmount, @IgstAmount);
            """;

        // Dapper turns a list of parameter objects into one batched round trip.
        var lineParams = t.Lines.Select(l => new
        {
            OrderId = orderId,
            l.Input.ProductId,
            l.Input.BundleId,
            LineType = l.Input.Kind == LineKind.Product ? "Product" : "Bundle",
            l.Input.Sku,
            ProductName = l.Input.DisplayName,
            l.Input.Size,
            l.Input.ImageUrl,
            l.Input.BundleContentsJson,
            l.Input.Qty,
            l.Input.UnitPrice,
            l.LineTotal,
            l.LineDiscount,
            l.Input.HsnCode,
            l.Input.GstRatePercent,
            TaxableValue = l.Gst.TaxableValue,
            CgstAmount = l.Gst.CgstAmount,
            SgstAmount = l.Gst.SgstAmount,
            IgstAmount = l.Gst.IgstAmount
        }).ToList();

        await conn.ExecuteAsync(new CommandDefinition(insertLine, lineParams, transaction: tx, cancellationToken: ct));

        return created;
    }

    private const string SelectOrder = """
        SELECT  o.OrderId, o.PublicId, o.OrderNumber, o.CustomerId, o.Status,
                o.CustomerName, o.Email, o.Phone,
                o.ShipAddressLine, o.ShipCity, o.ShipStateCode, o.ShipPincode,
                o.ItemsSubtotal, o.ShippingCharge, o.DiscountAmount, o.GrandTotal,
                o.PlaceOfSupplyCode, o.IsInterState, o.TaxableValue,
                o.CgstAmount, o.SgstAmount, o.IgstAmount, o.TotalTaxAmount,
                o.CouponCode, o.BuyerGstin, o.PaymentMethod, o.PlacedAt, o.PaidAt, o.CancelledAt, o.CancelReason, o.AdminNotes
        FROM    dbo.Orders o
        """;

    private const string SelectLines = """
        SELECT  l.OrderLineId, l.ProductId, l.BundleId, l.LineType, l.Sku, l.ProductName,
                l.Size, l.ImageUrl, l.BundleContentsJson, l.Qty, l.UnitPrice, l.LineTotal,
                l.LineDiscount, l.HsnCode, l.GstRatePercent, l.TaxableValue,
                l.CgstAmount, l.SgstAmount, l.IgstAmount
        FROM    dbo.OrderLines l
        """;

    public Task<Order?> GetByIdAsync(long orderId, CancellationToken ct = default) =>
        LoadAsync($"{SelectOrder} WHERE o.OrderId = @orderId;",
                  $"{SelectLines} WHERE l.OrderId = @orderId ORDER BY l.OrderLineId;",
                  new { orderId }, ct);

    public async Task StampPaidAsync(long orderId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);

        // `PaidAt IS NULL` is the whole idempotency guarantee: marking a delivery
        // twice cannot bank the same cash twice.
        await conn.ExecuteAsync(new CommandDefinition(
            """
            UPDATE dbo.Orders
               SET PaidAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME()
             WHERE OrderId = @orderId AND PaidAt IS NULL;
            """,
            new { orderId }, cancellationToken: ct));
    }

    public Task<Order?> GetByPublicIdAsync(Guid publicId, CancellationToken ct = default) =>
        LoadAsync($"{SelectOrder} WHERE o.PublicId = @publicId;",
                  $"{SelectLines} JOIN dbo.Orders o ON o.OrderId = l.OrderId WHERE o.PublicId = @publicId ORDER BY l.OrderLineId;",
                  new { publicId }, ct);

    public Task<Order?> GetByProviderOrderIdAsync(string providerOrderId, CancellationToken ct = default) =>
        LoadAsync($"{SelectOrder} JOIN dbo.Payments p ON p.OrderId = o.OrderId WHERE p.ProviderOrderId = @providerOrderId;",
                  $"{SelectLines} JOIN dbo.Payments p ON p.OrderId = l.OrderId WHERE p.ProviderOrderId = @providerOrderId ORDER BY l.OrderLineId;",
                  new { providerOrderId }, ct);

    private async Task<Order?> LoadAsync(string orderSql, string linesSql, object args, CancellationToken ct)
    {
        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(
            new CommandDefinition($"{orderSql}\n{linesSql}", args, cancellationToken: ct));

        var row = await grid.ReadSingleOrDefaultAsync<OrderRow>();
        if (row is null) return null;

        var lines = (await grid.ReadAsync<OrderLine>()).ToList();
        return Map(row, lines);
    }

    /// <summary>
    /// Moves an order between statuses and records the transition, but only from the
    /// status the caller believed it was in. The WHERE clause on Status makes this a
    /// compare-and-swap: two admins clicking "Ship" at once, or a webhook racing the
    /// browser callback, cannot both succeed. Returns false when the order had
    /// already moved on.
    /// </summary>
    public async Task<bool> TransitionStatusAsync(
        long orderId, OrderStatus from, OrderStatus to, string changedBy, string? note, CancellationToken ct = default)
    {
        if (!OrderStatusRules.CanTransition(from, to))
        {
            throw new InvalidOperationException($"Cannot move an order from {from} to {to}.");
        }

        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            UPDATE dbo.Orders
            SET    Status      = @to,
                   PaidAt      = CASE WHEN @to = 'Paid'      THEN SYSUTCDATETIME() ELSE PaidAt      END,
                   CancelledAt = CASE WHEN @to = 'Cancelled' THEN SYSUTCDATETIME() ELSE CancelledAt END,
                   UpdatedAt   = SYSUTCDATETIME()
            WHERE  OrderId = @orderId AND Status = @from;

            DECLARE @changed INT = @@ROWCOUNT;

            IF @changed = 1
                INSERT INTO dbo.OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
                VALUES (@orderId, @from, @to, @note, @changedBy);

            COMMIT TRANSACTION;
            SELECT @changed;
            """;

        await using var conn = await db.OpenAsync(ct);
        var changed = await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            orderId,
            from = from.ToString(),
            to = to.ToString(),
            changedBy,
            note
        }, cancellationToken: ct));

        return changed == 1;
    }

    public async Task<bool> RevertStatusAsync(
        long orderId, OrderStatus from, OrderStatus to, string changedBy, string note,
        CancellationToken ct = default)
    {
        /*
            The same compare-and-swap as a normal move, with two differences.

            No rule check: the endpoint has already established that this is a
            revert, who is allowed to ask for one, and which ones are refused.

            No timestamp rewriting either. A normal move stamps PaidAt when an
            order becomes Paid; reverting to Paid must not, because the money
            arrived when it arrived. The same goes for CancelledAt. Reverting
            changes where an order sits in the queue — it does not rewrite when
            things happened to it.
        */
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            UPDATE dbo.Orders
            SET    Status = @to, UpdatedAt = SYSUTCDATETIME()
            WHERE  OrderId = @orderId AND Status = @from;

            DECLARE @changed INT = @@ROWCOUNT;

            IF @changed = 1
                INSERT INTO dbo.OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
                VALUES (@orderId, @from, @to, @note, @changedBy);

            COMMIT TRANSACTION;
            SELECT @changed;
            """;

        await using var conn = await db.OpenAsync(ct);
        var changed = await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            orderId,
            from = from.ToString(),
            to = to.ToString(),
            changedBy,
            note
        }, cancellationToken: ct));

        return changed == 1;
    }

    public async Task AppendStatusHistoryAsync(
        long orderId, OrderStatus? from, OrderStatus to, string changedBy, string? note,
        DbConnection conn, DbTransaction tx, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.OrderStatusHistory (OrderId, FromStatus, ToStatus, Note, ChangedBy)
            VALUES (@orderId, @from, @to, @note, @changedBy);
            """;

        await conn.ExecuteAsync(new CommandDefinition(sql, new
        {
            orderId,
            from = from?.ToString(),
            to = to.ToString(),
            changedBy,
            note
        }, transaction: tx, cancellationToken: ct));
    }

    public async Task<PagedResult<OrderSummary>> SearchAsync(OrderSearchQuery query, CancellationToken ct = default)
    {
        var page = Math.Max(query.Page, 1);
        var pageSize = Math.Clamp(query.PageSize, 1, 200);

        // Built by appending only fixed strings; every value is still a parameter,
        // so this stays injection-safe.
        var where = new StringBuilder("WHERE 1 = 1");
        if (query.CustomerId is not null) where.Append(" AND o.CustomerId = @customerId");
        if (query.Status is not null) where.Append(" AND o.Status = @status");
        if (query.FromUtc is not null) where.Append(" AND o.PlacedAt >= @fromUtc");
        if (query.ToUtc is not null) where.Append(" AND o.PlacedAt < @toUtc");
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            where.Append("""
                 AND (o.OrderNumber LIKE @search
                      OR o.Email LIKE @search
                      OR o.Phone LIKE @search
                      OR o.CustomerName LIKE @search)
                """);
        }

        /*
            Sorting.

            The column never comes from the caller as SQL. It is looked up in a
            fixed table and anything unrecognised falls back to the newest first,
            which is what keeps a sortable column list from becoming an injection
            hole. The direction is likewise reduced to one of two literals.

            OrderId is the tie-break on every sort: without it, two orders placed
            in the same millisecond can swap places between pages and an operator
            sees the same row twice while another never appears.
        */
        var sortColumn = (query.SortBy?.Trim().ToLowerInvariant()) switch
        {
            "ordernumber" => "o.OrderNumber",
            "customer" or "customername" => "o.CustomerName",
            "city" or "shipcity" => "o.ShipCity",
            "items" or "itemcount" => "ItemCount",
            "total" or "grandtotal" => "o.GrandTotal",
            "status" => "o.Status",
            "paid" or "paidat" => "o.PaidAt",
            _ => "o.PlacedAt"
        };

        var sortDirection = query.SortDescending ? "DESC" : "ASC";

        var sql = $"""
            SELECT  o.OrderId, o.PublicId, o.OrderNumber, o.Status, o.CustomerName,
                    o.Email, o.Phone, o.ShipCity, o.GrandTotal, o.PlacedAt, o.PaidAt,
                    (SELECT ISNULL(SUM(l.Qty), 0) FROM dbo.OrderLines l WHERE l.OrderId = o.OrderId) AS ItemCount
            FROM    dbo.Orders o
            {where}
            ORDER BY {sortColumn} {sortDirection}, o.OrderId DESC
            OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;

            SELECT COUNT(*) FROM dbo.Orders o {where};
            """;

        var args = new
        {
            customerId = query.CustomerId,
            status = query.Status?.ToString(),
            query.FromUtc,
            query.ToUtc,
            search = string.IsNullOrWhiteSpace(query.Search) ? null : $"%{query.Search.Trim()}%",
            offset = (page - 1) * pageSize,
            pageSize
        };

        await using var conn = await db.OpenAsync(ct);
        await using var grid = await conn.QueryMultipleAsync(new CommandDefinition(sql, args, cancellationToken: ct));

        var items = (await grid.ReadAsync<OrderSummary>()).ToList();
        var total = await grid.ReadSingleAsync<int>();

        return new PagedResult<OrderSummary>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = total
        };
    }

    private static Order Map(OrderRow r, IReadOnlyList<OrderLine> lines) => new()
    {
        OrderId = r.OrderId,
        PublicId = r.PublicId,
        OrderNumber = r.OrderNumber,
        CustomerId = r.CustomerId,
        Status = Enum.Parse<OrderStatus>(r.Status),
        CustomerName = r.CustomerName,
        Email = r.Email,
        Phone = r.Phone,
        ShipAddressLine = r.ShipAddressLine,
        ShipCity = r.ShipCity,
        ShipStateCode = r.ShipStateCode,
        ShipPincode = r.ShipPincode,
        ItemsSubtotal = r.ItemsSubtotal,
        ShippingCharge = r.ShippingCharge,
        DiscountAmount = r.DiscountAmount,
        GrandTotal = r.GrandTotal,
        PlaceOfSupplyCode = r.PlaceOfSupplyCode,
        IsInterState = r.IsInterState,
        TaxableValue = r.TaxableValue,
        CgstAmount = r.CgstAmount,
        SgstAmount = r.SgstAmount,
        IgstAmount = r.IgstAmount,
        TotalTaxAmount = r.TotalTaxAmount,
        CouponCode = r.CouponCode,
        BuyerGstin = r.BuyerGstin,
        PaymentMethod = r.PaymentMethod,
        PlacedAt = r.PlacedAt,
        PaidAt = r.PaidAt,
        CancelledAt = r.CancelledAt,
        CancelReason = r.CancelReason,
        AdminNotes = r.AdminNotes,
        Lines = lines
    };

    private sealed record OrderRow(
        long OrderId, Guid PublicId, string OrderNumber, long? CustomerId, string Status,
        string CustomerName, string Email, string Phone,
        string ShipAddressLine, string ShipCity, string ShipStateCode, string ShipPincode,
        decimal ItemsSubtotal, decimal ShippingCharge, decimal DiscountAmount, decimal GrandTotal,
        string PlaceOfSupplyCode, bool IsInterState, decimal TaxableValue,
        decimal CgstAmount, decimal SgstAmount, decimal IgstAmount, decimal TotalTaxAmount,
        string? CouponCode, string? BuyerGstin, string PaymentMethod, DateTime PlacedAt, DateTime? PaidAt, DateTime? CancelledAt,
        string? CancelReason, string? AdminNotes);
}
