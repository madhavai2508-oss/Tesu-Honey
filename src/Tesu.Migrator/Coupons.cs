using System.Globalization;
using Microsoft.Data.SqlClient;

namespace Tesu.Migrator;

/// <summary>
/// Creates or updates a promo code from the command line.
///
/// WHY THIS IS A COMMAND AND NOT A MIGRATION
///
/// A migration runs everywhere the schema goes, including production, on the next
/// deploy. A coupon is not schema — it is a commercial decision — and a hundred
/// percent off written into a migration would create a "everything free" code on
/// the live shop the moment someone deployed. So codes are made deliberately,
/// against a database named at the time.
///
/// Until the admin portal grows a coupons screen, this is the way to issue one.
/// </summary>
internal static class Coupons
{
    public static async Task<int> UpsertAsync(
        string connectionString,
        string code,
        string type,
        decimal value,
        string? description,
        int? maxRedemptions,
        int? maxPerCustomer,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            Console.Error.WriteLine("A coupon needs a code: --Coupon:Code=SAVE10");
            return 1;
        }

        if (!string.Equals(type, "Percent", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(type, "Flat", StringComparison.OrdinalIgnoreCase)
            && !string.Equals(type, "FreeShipping", StringComparison.OrdinalIgnoreCase))
        {
            Console.Error.WriteLine($"'{type}' is not a discount type. Use Percent, Flat or FreeShipping.");
            return 1;
        }

        var normalised = code.Trim().ToUpperInvariant();

        await using var conn = new SqlConnection(connectionString);
        await conn.OpenAsync(ct);

        Console.WriteLine($"Target: {conn.DataSource} / {conn.Database}");

        // Loud, because a full-value code is worth reading twice before it exists.
        if (string.Equals(type, "Percent", StringComparison.OrdinalIgnoreCase) && value >= 100m)
        {
            Console.WriteLine();
            Console.WriteLine($"  NOTE: {normalised} gives 100% off — goods, tax and delivery.");
            // Stale until the minimum charge landed: these orders DO reach the
            // gateway now, for one rupee, so that a real payment record exists.
            Console.WriteLine("  Orders using it still go through the gateway, for Rs 1.");
            Console.WriteLine();
        }

        const string upsert = """
            MERGE dbo.Coupons WITH (HOLDLOCK) AS target
            USING (SELECT @code AS Code) AS source ON target.Code = source.Code
            WHEN MATCHED THEN
                UPDATE SET DiscountType   = @type,
                           DiscountValue  = @value,
                           Description    = @description,
                           MaxRedemptions = @maxRedemptions,
                           MaxPerCustomer = @maxPerCustomer,
                           IsActive       = 1,
                           UpdatedAt      = SYSUTCDATETIME()
            WHEN NOT MATCHED THEN
                INSERT (Code, Description, DiscountType, DiscountValue,
                        MaxRedemptions, MaxPerCustomer, IsActive)
                VALUES (@code, @description, @type, @value,
                        @maxRedemptions, @maxPerCustomer, 1);
            """;

        await using (var cmd = new SqlCommand(upsert, conn))
        {
            cmd.Parameters.AddWithValue("@code", normalised);
            cmd.Parameters.AddWithValue("@type", type);
            cmd.Parameters.AddWithValue("@value", value);
            cmd.Parameters.AddWithValue("@description", (object?)description ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@maxRedemptions", (object?)maxRedemptions ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@maxPerCustomer", (object?)maxPerCustomer ?? DBNull.Value);
            await cmd.ExecuteNonQueryAsync(ct);
        }

        await using var read = new SqlCommand(
            "SELECT DiscountType, DiscountValue, RedemptionCount, MaxRedemptions, MaxPerCustomer " +
            "FROM dbo.Coupons WHERE Code = @code;", conn);
        read.Parameters.AddWithValue("@code", normalised);

        await using var reader = await read.ExecuteReaderAsync(ct);
        if (await reader.ReadAsync(ct))
        {
            var limit = reader.IsDBNull(3) ? "unlimited" : reader.GetInt32(3).ToString(CultureInfo.InvariantCulture);
            var perPerson = reader.IsDBNull(4) ? "unlimited" : reader.GetInt32(4).ToString(CultureInfo.InvariantCulture);

            Console.WriteLine(
                $"{normalised}: {reader.GetString(0)} {reader.GetDecimal(1):0.##}, " +
                $"used {reader.GetInt32(2)}, limit {limit}, per customer {perPerson}.");
        }

        return 0;
    }
}
