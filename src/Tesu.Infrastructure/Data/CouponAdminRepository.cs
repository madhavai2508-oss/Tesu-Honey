using Dapper;
using Microsoft.Data.SqlClient;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

/// <summary>The Coupons screen's reads and writes. Redemptions are written only by checkout.</summary>
public sealed class CouponAdminRepository(IDbConnectionFactory db) : ICouponAdminRepository
{
    private const string Columns = $"""
        c.CouponId, c.Code, c.Description, c.DiscountType, c.DiscountValue, c.MaxDiscountAmount, c.MinOrderValue,
        c.MaxRedemptions, c.MaxPerCustomer, {CouponUsageSql.UsedCount} AS RedemptionCount, c.StartsAt, c.EndsAt, c.IsActive,
        c.FirstOrderOnly, c.IsListed, c.OncePerPhone, c.CreatedAt, c.UpdatedAt
        """;

    public async Task<IReadOnlyList<CouponAdminRow>> ListAsync(CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<CouponAdminRow>(new CommandDefinition(
            $"SELECT {Columns} FROM dbo.Coupons c ORDER BY c.CreatedAt DESC, c.CouponId DESC;", cancellationToken: ct));
        return rows.ToList();
    }

    public async Task<CouponAdminRow?> GetAsync(int couponId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<CouponAdminRow>(new CommandDefinition(
            $"SELECT {Columns} FROM dbo.Coupons c WHERE c.CouponId = @couponId;", new { couponId }, cancellationToken: ct));
    }

    public async Task<bool> CodeExistsAsync(string code, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM dbo.Coupons WHERE Code = @code;",
            new { code = code.Trim().ToUpperInvariant() }, cancellationToken: ct)) > 0;
    }

    public async Task<int> CreateAsync(SaveCouponRequest c, CancellationToken ct = default)
    {
        const string sql = """
            INSERT INTO dbo.Coupons
                (Code, Description, DiscountType, DiscountValue, MaxDiscountAmount, MinOrderValue,
                 MaxRedemptions, MaxPerCustomer, StartsAt, EndsAt, IsActive, FirstOrderOnly, IsListed,
                 OncePerPhone)
            OUTPUT INSERTED.CouponId
            VALUES
                (@Code, @Description, @DiscountType, @DiscountValue, @MaxDiscountAmount, @MinOrderValue,
                 @MaxRedemptions, @MaxPerCustomer, @StartsAt, @EndsAt, @IsActive, @FirstOrderOnly, @IsListed,
                 @OncePerPhone);
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            Code = c.Code.Trim().ToUpperInvariant(),
            Description = string.IsNullOrWhiteSpace(c.Description) ? null : c.Description.Trim(),
            DiscountType = Canonical(c.DiscountType),
            c.DiscountValue, c.MaxDiscountAmount, c.MinOrderValue, c.MaxRedemptions, c.MaxPerCustomer,
            c.StartsAt, c.EndsAt, c.IsActive, c.FirstOrderOnly, c.IsListed, c.OncePerPhone
        }, cancellationToken: ct));
    }

    public async Task<bool> UpdateAsync(int couponId, SaveCouponRequest c, CancellationToken ct = default)
    {
        // Code and DiscountType are not in the SET list on purpose: they are fixed once created.
        const string sql = """
            UPDATE dbo.Coupons
            SET    Description = @Description, DiscountValue = @DiscountValue,
                   MaxDiscountAmount = @MaxDiscountAmount, MinOrderValue = @MinOrderValue,
                   MaxRedemptions = @MaxRedemptions, MaxPerCustomer = @MaxPerCustomer,
                   StartsAt = @StartsAt, EndsAt = @EndsAt, IsActive = @IsActive,
                   FirstOrderOnly = @FirstOrderOnly, IsListed = @IsListed,
                   OncePerPhone = @OncePerPhone, UpdatedAt = SYSUTCDATETIME()
            WHERE  CouponId = @couponId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteAsync(new CommandDefinition(sql, new
        {
            couponId,
            Description = string.IsNullOrWhiteSpace(c.Description) ? null : c.Description.Trim(),
            c.DiscountValue, c.MaxDiscountAmount, c.MinOrderValue, c.MaxRedemptions, c.MaxPerCustomer,
            c.StartsAt, c.EndsAt, c.IsActive, c.FirstOrderOnly, c.IsListed, c.OncePerPhone
        }, cancellationToken: ct)) > 0;
    }

    public async Task<bool> DeleteUnusedAsync(int couponId, CancellationToken ct = default)
    {
        // The foreign keys from Orders and CouponRedemptions refuse the delete of a used coupon;
        // the check is made explicit so the admin gets a sentence, not a SQL error.
        await using var conn = await db.OpenAsync(ct);
        try
        {
            return await conn.ExecuteAsync(new CommandDefinition(
                "DELETE FROM dbo.Coupons WHERE CouponId = @couponId;", new { couponId }, cancellationToken: ct)) > 0;
        }
        catch (SqlException ex) when (ex.Number == 547)
        {
            throw new InvalidOperationException("This coupon is on an order (even an unpaid one counts), so it cannot be deleted. Switch it off instead.");
        }
    }

    private static string Canonical(string type) =>
        type.Trim().ToLowerInvariant() switch { "percent" => "Percent", "flat" => "Flat", _ => "FreeShipping" };
}
