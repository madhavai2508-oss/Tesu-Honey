using System.Globalization;

namespace Tesu.Domain.Pricing;

/// <summary>
/// One rung of the shipping ladder: an order of up to <paramref name="UpToJars"/>
/// jars pays <paramref name="Charge"/> for packing + courier, GST-inclusive.
/// Jars are counted, not weighed: a 125 g and a 400 g jar are one jar each.
/// </summary>
public sealed record ShippingSlab(int UpToJars, decimal Charge)
{
    /// <summary>
    /// Reads the <c>shipping.slabs</c> setting: "2=149,3=199,5=249,7=349,10=449"
    /// (up to 2 jars costs 149, up to 3 costs 199, and so on).
    ///
    /// Empty text is not an error — it switches slabs off and the flat rate
    /// applies. Anything else has to be a clean, ascending ladder, because a
    /// half-parsed one would quietly under-charge.
    /// </summary>
    public static bool TryParse(string? text, out IReadOnlyList<ShippingSlab> slabs, out string? error)
    {
        var parsed = new List<ShippingSlab>();
        slabs = parsed;
        error = null;

        if (string.IsNullOrWhiteSpace(text)) return true;

        foreach (var entry in text.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = entry.Split('=', StringSplitOptions.TrimEntries);

            if (parts.Length != 2
                || !int.TryParse(parts[0], NumberStyles.None, CultureInfo.InvariantCulture, out var jars) || jars < 1
                || !decimal.TryParse(parts[1], NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var charge))
            {
                error = $"'{entry}' is not in the form jars=charge, for example 3=199.";
                return false;
            }

            if (parsed.Count > 0 && jars <= parsed[^1].UpToJars)
            {
                error = $"Jar counts must go up: {jars} comes after {parsed[^1].UpToJars}.";
                return false;
            }

            parsed.Add(new ShippingSlab(jars, charge));
        }

        return true;
    }
}
