using System.Data.Common;
using Dapper;
using Tesu.Application.Abstractions;

namespace Tesu.Infrastructure.Data;

/// <summary>
/// Allocates gapless sequential numbers for orders, invoices and credit notes.
/// </summary>
public sealed class NumberSequenceRepository : INumberSequenceRepository
{
    /// <summary>
    /// One statement does the whole job: it creates the year's row if this is the
    /// first document of a new financial year, then increments and returns the value.
    ///
    /// The increment is a single UPDATE ... OUTPUT rather than SELECT-then-UPDATE.
    /// That matters: under two concurrent checkouts a read-then-write pattern hands
    /// the same number to both, and duplicate invoice numbers are a compliance
    /// problem, not just a bug. UPDLOCK/HOLDLOCK on the existence check closes the
    /// same race for the insert.
    /// </summary>
    private const string AllocateSql = """
        SET NOCOUNT ON;

        IF NOT EXISTS (
            SELECT 1 FROM dbo.NumberSequences WITH (UPDLOCK, HOLDLOCK)
            WHERE SequenceName = @sequenceName AND FinancialYear = @financialYear)
        BEGIN
            INSERT INTO dbo.NumberSequences (SequenceName, FinancialYear, NextValue, Prefix)
            SELECT @sequenceName, @financialYear, 1,
                   ISNULL((SELECT TOP 1 Prefix FROM dbo.NumberSequences
                           WHERE SequenceName = @sequenceName ORDER BY FinancialYear DESC), 'TESU');
        END

        UPDATE dbo.NumberSequences
        SET    NextValue = NextValue + 1
        OUTPUT deleted.NextValue AS SeqValue, deleted.Prefix AS Prefix
        WHERE  SequenceName = @sequenceName AND FinancialYear = @financialYear;
        """;

    public async Task<string> AllocateAsync(
        string sequenceName,
        string financialYear,
        DbConnection conn,
        DbTransaction tx,
        CancellationToken ct = default)
    {
        var row = await conn.QuerySingleAsync<(int SeqValue, string Prefix)>(
            new CommandDefinition(
                AllocateSql,
                new { sequenceName, financialYear },
                transaction: tx,
                cancellationToken: ct));

        /*
            Orders read as TESU-25-26-0001. Invoices and credit notes use slashes and
            five digits — DIH/26-27/00001 — which is the conventional format on an
            Indian tax invoice and leaves room for a year that goes past ten
            thousand bills without the width changing mid-series.
        */
        return sequenceName == "Order"
            ? $"{row.Prefix}-{financialYear}-{row.SeqValue:D4}"
            : $"{row.Prefix}/{financialYear}/{row.SeqValue:D5}";
    }
}
