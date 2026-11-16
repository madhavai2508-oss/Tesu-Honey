using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed class ReferenceRepository(IDbConnectionFactory db) : IReferenceRepository
{
    public async Task<IReadOnlyList<StateOption>> GetStatesAsync(CancellationToken ct = default)
    {
        // Ordered by name because this feeds a dropdown a human scrolls, not a
        // machine-readable list — nobody looks for Madhya Pradesh under "23".
        const string sql = """
            SELECT StateCode AS Code, Name
            FROM   dbo.States
            WHERE  IsActive = 1
            ORDER BY Name;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<StateOption>(new CommandDefinition(sql, cancellationToken: ct));
        return [.. rows];
    }

    public async Task<StateOption?> GetStateAsync(string stateCode, CancellationToken ct = default)
    {
        const string sql = "SELECT StateCode AS Code, Name FROM dbo.States WHERE StateCode = @stateCode;";

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<StateOption>(
            new CommandDefinition(sql, new { stateCode }, cancellationToken: ct));
    }

    /// <summary>
    /// Serviceability for a PIN code. An empty ServiceablePincodes table means
    /// "we deliver everywhere", which is current behaviour — so an unknown PIN is
    /// only treated as unserviceable once the courier's list has actually been loaded.
    /// </summary>
    public async Task<PincodeInfo?> GetPincodeAsync(string pincode, CancellationToken ct = default)
    {
        const string sql = """
            SELECT TOP 1
                   p.Pincode, p.City, p.StateCode, s.Name AS StateName,
                   p.IsCodAvailable, p.EstimatedDays, p.IsActive
            FROM   dbo.ServiceablePincodes p
            LEFT JOIN dbo.States s ON s.StateCode = p.StateCode
            WHERE  p.Pincode = @pincode;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<PincodeInfo>(
            new CommandDefinition(sql, new { pincode }, cancellationToken: ct));
    }

    public async Task<bool> AnyServiceablePincodesAsync(CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        var count = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
            "SELECT COUNT(*) FROM dbo.ServiceablePincodes WHERE IsActive = 1;", cancellationToken: ct));
        return count > 0;
    }
}
