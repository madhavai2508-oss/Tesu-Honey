namespace Tesu.Domain.Common;

/// <summary>
/// Business dates are Indian dates.
///
/// Timestamps are stored in UTC throughout, but anything a human or the tax office
/// reads — invoice date, financial year, "today's orders" on the dashboard — has to
/// be the date it was in India. An order placed at 02:00 IST on 1 April is
/// 20:30 UTC on 31 March: the same instant, but a different financial year and a
/// different invoice series. Getting this wrong puts a gap in the invoice sequence.
/// </summary>
public static class IndiaTime
{
    /// <summary>IST is UTC+5:30 and observes no daylight saving, so a fixed offset is exact.</summary>
    public static readonly TimeSpan Offset = TimeSpan.FromMinutes(330);

    public static DateTime ToIst(DateTime utc) => utc + Offset;

    public static DateTime NowIst(TimeProvider? clock = null) =>
        ToIst((clock ?? TimeProvider.System).GetUtcNow().UtcDateTime);

    /// <summary>The Indian calendar date for a UTC instant — what goes on the invoice.</summary>
    public static DateOnly DateFor(DateTime utc) => DateOnly.FromDateTime(ToIst(utc));
}
