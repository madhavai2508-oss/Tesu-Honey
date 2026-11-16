namespace Tesu.Domain.Common;

/// <summary>
/// Indian financial year: 1 April to 31 March.
///
/// Invoice numbering restarts each year and must stay gapless within it, so every
/// number allocation is scoped by this label. 15 August 2025 and 20 March 2026 are
/// both "25-26"; 1 April 2026 begins "26-27".
///
/// The boundary is evaluated in IST — see <see cref="IndiaTime"/> for why that
/// matters.
/// </summary>
public static class FinancialYear
{
    /// <summary>Label for an Indian local date, e.g. "25-26".</summary>
    public static string ForIstDate(DateTime istDate)
    {
        // Before April, the date still belongs to the year that began last April.
        var startYear = istDate.Month >= 4 ? istDate.Year : istDate.Year - 1;
        return $"{startYear % 100:D2}-{(startYear + 1) % 100:D2}";
    }

    /// <summary>Label for a UTC instant, converted to IST first.</summary>
    public static string ForUtc(DateTime utc) => ForIstDate(IndiaTime.ToIst(utc));

    public static string Current(TimeProvider? clock = null) =>
        ForIstDate(IndiaTime.NowIst(clock));
}
