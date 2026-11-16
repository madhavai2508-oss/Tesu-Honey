using System.Data.Common;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Data;

public sealed class DatabaseOptions
{
    public const string SectionName = "Database";

    public string ConnectionString { get; set; } = string.Empty;

    /// <summary>Seconds. Applied per command; the connection string sets connect timeout.</summary>
    public int CommandTimeoutSeconds { get; set; } = 30;
}

public sealed class SqlConnectionFactory(IOptions<DatabaseOptions> options) : IDbConnectionFactory
{
    private readonly string _connectionString = options.Value.ConnectionString is { Length: > 0 } cs
        ? cs
        : throw new InvalidOperationException(
            "Database:ConnectionString is not configured. Set it in appsettings, an environment variable, " +
            "or AWS Secrets Manager.");

    public async Task<DbConnection> OpenAsync(CancellationToken ct = default)
    {
        var conn = new SqlConnection(_connectionString);
        await conn.OpenAsync(ct);
        return conn;
    }
}
