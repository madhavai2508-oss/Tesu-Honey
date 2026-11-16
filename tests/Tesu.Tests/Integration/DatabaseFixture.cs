using System.Reflection;
using Dapper;
using DbUp;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Tesu.Application.Abstractions;
using Tesu.Infrastructure.Data;
using Tesu.Migrator;

namespace Tesu.Tests.Integration;

/// <summary>
/// Builds a throwaway database from the real migration scripts, so these tests
/// exercise the actual schema — constraints, indexes and all — rather than a mock
/// that always agrees with the code.
///
/// Set TESU_TEST_SQL to point at a different server; it defaults to local SQL Express.
/// </summary>
public sealed class DatabaseFixture : IDisposable
{
    private const string DatabaseName = "TesuShop_IntegrationTests";

    public string ConnectionString { get; }
    public IDbConnectionFactory Db { get; }
    public bool Available { get; }
    public string? SkipReason { get; }

    public DatabaseFixture()
    {
        var server = Environment.GetEnvironmentVariable("TESU_TEST_SQL") ?? @".\SQLEXPRESS";
        ConnectionString =
            $"Server={server};Database={DatabaseName};Trusted_Connection=True;TrustServerCertificate=True;";

        Db = new SqlConnectionFactory(Options.Create(new DatabaseOptions { ConnectionString = ConnectionString }));

        try
        {
            DropIfExists(server);

            EnsureDatabase.For.SqlDatabase(ConnectionString);

            var result = DeployChanges.To
                .SqlDatabase(ConnectionString)
                .WithScriptsEmbeddedInAssembly(typeof(MigrationScripts).Assembly)
                .WithTransactionPerScript()
                .LogToNowhere()
                .Build()
                .PerformUpgrade();

            if (!result.Successful) throw result.Error;

            Available = true;
        }
        catch (Exception ex)
        {
            // No SQL Server on this machine (a CI box without one, say). Tests skip
            // rather than fail — a missing database is an environment gap, not a bug
            // in the code under test.
            Available = false;
            SkipReason = $"SQL Server unavailable at {server}: {ex.Message}";
        }
    }

    /// <summary>Gives every test a clean slate without paying to rebuild the schema.</summary>
    public async Task ResetTransactionalDataAsync()
    {
        await using var conn = new SqlConnection(ConnectionString);
        await conn.OpenAsync();

        // Child-first, so foreign keys never block the delete.
        //
        // Credit notes before invoices, invoices before refunds: a credit note
        // points at all three, and payment is now followed by an invoice on every
        // confirmed order, so these tables are no longer empty during a run.
        await conn.ExecuteAsync("""
            DELETE FROM dbo.InventoryMovements;
            DELETE FROM dbo.OrderStatusHistory;
            DELETE FROM dbo.CouponRedemptions;
            DELETE FROM dbo.CreditNotes;
            DELETE FROM dbo.Invoices;
            DELETE FROM dbo.Refunds;
            DELETE FROM dbo.Payments;
            DELETE FROM dbo.OrderLines;
            DELETE FROM dbo.Orders;
            DELETE FROM dbo.OutboxMessages;
            DELETE FROM dbo.GiftingLeadEvents;
            DELETE FROM dbo.GiftingLeads;
            DELETE FROM dbo.WebhookEvents;
            DELETE FROM dbo.CartLines;
            DELETE FROM dbo.Carts;
            UPDATE dbo.Inventory SET OnHand = 0, Reserved = 0;
            UPDATE dbo.NumberSequences SET NextValue = 1;
            """);
    }

    public async Task SetStockAsync(string slug, int onHand)
    {
        await using var conn = new SqlConnection(ConnectionString);
        await conn.OpenAsync();
        await conn.ExecuteAsync("""
            UPDATE i SET i.OnHand = @onHand, i.Reserved = 0
            FROM dbo.Inventory i JOIN dbo.Products p ON p.ProductId = i.ProductId
            WHERE p.Slug = @slug;
            """, new { slug, onHand });
    }

    public async Task<(int OnHand, int Reserved)> GetStockAsync(string slug)
    {
        await using var conn = new SqlConnection(ConnectionString);
        await conn.OpenAsync();
        return await conn.QuerySingleAsync<(int, int)>("""
            SELECT i.OnHand, i.Reserved
            FROM dbo.Inventory i JOIN dbo.Products p ON p.ProductId = i.ProductId
            WHERE p.Slug = @slug;
            """, new { slug });
    }

    public async Task<T> QuerySingleAsync<T>(string sql, object? args = null)
    {
        await using var conn = new SqlConnection(ConnectionString);
        await conn.OpenAsync();
        return await conn.QuerySingleAsync<T>(sql, args);
    }

    private static void DropIfExists(string server)
    {
        using var conn = new SqlConnection(
            $"Server={server};Database=master;Trusted_Connection=True;TrustServerCertificate=True;");
        conn.Open();

        conn.Execute($"""
            IF DB_ID('{DatabaseName}') IS NOT NULL
            BEGIN
                ALTER DATABASE [{DatabaseName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
                DROP DATABASE [{DatabaseName}];
            END
            """);
    }

    public void Dispose() { }
}

[CollectionDefinition("Database")]
public sealed class DatabaseCollection : ICollectionFixture<DatabaseFixture>;
