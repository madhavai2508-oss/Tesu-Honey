using System.Data.Common;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Services;
using Tesu.Domain.Pricing;

namespace Tesu.Infrastructure.Data;

/// <summary>
/// Coupon reads, and the redemption record that makes per-customer limits real.
/// </summary>
public sealed class CouponRepository(IDbConnectionFactory db) : ICouponRepository
{
    private const string Select = """
        SELECT CouponId, Code, Description, DiscountType, DiscountValue, MaxDiscountAmount,
               MinOrderValue, MaxRedemptions, MaxPerCustomer, RedemptionCount,
               StartsAt, EndsAt, IsActive, FirstOrderOnly, IsListed
        FROM   dbo.Coupons
        WHERE  Code = @code;
        """;

    public async Task<Coupon?> GetByCodeAsync(string code, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(code)) return null;

        await using var conn = await db.OpenAsync(ct);

        // Codes are stored uppercase and typed however the customer likes.
        var row = await conn.QuerySingleOrDefaultAsync<CouponRow>(
            new CommandDefinition(Select, new { code = code.Trim().ToUpperInvariant() },
                cancellationToken: ct));

        return row is null ? null : Map(row);
    }

    public async Task<int> CountRedemptionsAsync(
        int couponId, string? email, long? customerId, CancellationToken ct = default)
    {
        /*
            "How many times has THIS person used it?"

            A signed-in customer is matched on id. A guest has only an email, which
            is weaker — the same person with two addresses counts as two people —
            but it is the only handle a guest checkout leaves, and it stops the
            obvious case of one address claiming a single-use code repeatedly.
        */
        const string sql = """
            SELECT COUNT(*)
            FROM   dbo.CouponRedemptions
            WHERE  CouponId = @couponId
              AND ((@customerId IS NOT NULL AND CustomerId = @customerId)
                OR (@customerId IS NULL AND @email IS NOT NULL AND Email = @email));
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            couponId,
            customerId,
            email = string.IsNullOrWhiteSpace(email) ? null : email.Trim()
        }, cancellationToken: ct));
    }

    public async Task RecordRedemptionAsync(
        int couponId,
        long orderId,
        long? customerId,
        string? email,
        decimal discountAmount,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default)
    {
        /*
            The redemption row and the counter move together, inside the caller's
            transaction. If the order write rolls back, so does the claim on the
            coupon: a code must not be spent by an order that never existed.

            The UPDATE comes first and is the lock. It takes a row lock on this
            coupon, so two checkouts claiming the same code are made to queue; the
            second one then reads the first one's committed redemption. That is what
            makes "last redemption" and "once per customer" hold when two people (or
            one person with two tabs) pay at the same moment. A check done earlier,
            at pricing time, cannot promise that.

            status: 0 = claimed, 1 = the total limit was reached, 2 = this customer is at their limit.
        */
        const string sql = """
            DECLARE @status INT = 0;

            UPDATE dbo.Coupons
            SET    RedemptionCount = RedemptionCount + 1, UpdatedAt = SYSUTCDATETIME()
            WHERE  CouponId = @couponId
              AND  (MaxRedemptions IS NULL OR RedemptionCount < MaxRedemptions);

            IF @@ROWCOUNT = 0
                SET @status = 1;
            ELSE
            BEGIN
                DECLARE @perCustomer INT = (SELECT MaxPerCustomer FROM dbo.Coupons WHERE CouponId = @couponId);

                IF @perCustomer IS NOT NULL AND
                   (SELECT COUNT(*) FROM dbo.CouponRedemptions
                    WHERE  CouponId = @couponId
                      AND ((@customerId IS NOT NULL AND CustomerId = @customerId)
                        OR (@customerId IS NULL AND @email IS NOT NULL AND Email = @email))) >= @perCustomer
                    SET @status = 2;
                ELSE
                    INSERT INTO dbo.CouponRedemptions (CouponId, OrderId, CustomerId, Email, DiscountAmount)
                    VALUES (@couponId, @orderId, @customerId, @email, @discountAmount);
            END

            SELECT @status;
            """;

        var status = await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            couponId,
            orderId,
            customerId,
            email = string.IsNullOrWhiteSpace(email) ? null : email.Trim(),
            discountAmount
        }, tx, cancellationToken: ct));

        if (status == 1) throw new CheckoutError("That code has just been fully claimed.");
        if (status == 2) throw new CheckoutError("You have already used that code.");
    }

    public async Task<int> CountPriorOrdersAsync(
        string? email, long? customerId, CancellationToken ct = default)
    {
        const string sql = """
            SELECT COUNT(*)
            FROM   dbo.Orders
            WHERE  Status NOT IN ('PendingPayment', 'PaymentFailed', 'Cancelled')
              AND ((@customerId IS NOT NULL AND CustomerId = @customerId)
                OR (@email IS NOT NULL AND Email = @email));
            """;

        if (customerId is null && string.IsNullOrWhiteSpace(email)) return 0;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            customerId,
            email = string.IsNullOrWhiteSpace(email) ? null : email.Trim()
        }, cancellationToken: ct));
    }

    public async Task<IReadOnlyList<Coupon>> ListOfferedAsync(DateTime nowUtc, CancellationToken ct = default)
    {
        const string sql = """
            SELECT CouponId, Code, Description, DiscountType, DiscountValue, MaxDiscountAmount,
                   MinOrderValue, MaxRedemptions, MaxPerCustomer, RedemptionCount,
                   StartsAt, EndsAt, IsActive, FirstOrderOnly, IsListed
            FROM   dbo.Coupons
            WHERE  IsListed = 1 AND IsActive = 1
              AND  (StartsAt IS NULL OR StartsAt <= @nowUtc)
              AND  (EndsAt   IS NULL OR EndsAt   >  @nowUtc)
              AND  (MaxRedemptions IS NULL OR RedemptionCount < MaxRedemptions)
            ORDER  BY CouponId;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<CouponRow>(new CommandDefinition(sql, new { nowUtc }, cancellationToken: ct));
        return rows.Select(Map).ToList();
    }

    private static Coupon Map(CouponRow r) => new()
    {
        CouponId = r.CouponId,
        Code = r.Code,
        Description = r.Description,
        DiscountType = Enum.TryParse<CouponDiscountType>(r.DiscountType, true, out var type)
            ? type
            : CouponDiscountType.Flat,
        DiscountValue = r.DiscountValue,
        MaxDiscountAmount = r.MaxDiscountAmount,
        MinOrderValue = r.MinOrderValue,
        MaxRedemptions = r.MaxRedemptions,
        MaxPerCustomer = r.MaxPerCustomer,
        RedemptionCount = r.RedemptionCount,
        StartsAt = r.StartsAt,
        EndsAt = r.EndsAt,
        IsActive = r.IsActive,
        FirstOrderOnly = r.FirstOrderOnly,
        IsListed = r.IsListed
    };

    private sealed record CouponRow(
        int CouponId, string Code, string? Description, string DiscountType,
        decimal DiscountValue, decimal? MaxDiscountAmount, decimal MinOrderValue,
        int? MaxRedemptions, int? MaxPerCustomer, int RedemptionCount,
        DateTime? StartsAt, DateTime? EndsAt, bool IsActive, bool FirstOrderOnly, bool IsListed);
}
