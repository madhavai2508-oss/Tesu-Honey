using System.Data.Common;

namespace Tesu.Application.Abstractions;

/// <summary>
/// Hands out SQL Server connections. Everything below this line is hand-written SQL
/// executed through Dapper — there is no ORM, no change tracking and no lazy
/// loading, so every query in this codebase is one you can read.
/// </summary>
public interface IDbConnectionFactory
{
    /// <summary>Opens a new connection. The caller disposes it.</summary>
    Task<DbConnection> OpenAsync(CancellationToken ct = default);
}
