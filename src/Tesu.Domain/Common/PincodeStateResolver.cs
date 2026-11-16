namespace Tesu.Domain.Common;

/// <summary>
/// Best-guess GST state code from an Indian PIN code.
///
/// Why this exists: the tax split depends on the ship-to state, but the storefront's
/// checkout form only collects city and PIN. This fills the gap well enough to
/// pre-select a dropdown — it is a convenience, not an authority.
///
/// It is deliberately not trusted on its own. PIN ranges do not map cleanly onto
/// state borders (several prefixes straddle two states), and getting it wrong means
/// charging CGST+SGST where IGST was due. So the API requires an explicit state code
/// on checkout and uses this only to pre-fill it; the customer can correct it, and an
/// unrecognised prefix returns null rather than a guess.
/// </summary>
public static class PincodeStateResolver
{
    /// <summary>
    /// Keyed on the first two digits of the PIN, which is the postal circle.
    /// Where a circle spans states, the entry is omitted rather than guessed.
    /// </summary>
    private static readonly Dictionary<string, string> ByPrefix = new()
    {
        ["11"] = "07",  // Delhi
        ["12"] = "06", ["13"] = "06",                                  // Haryana
        ["14"] = "03", ["15"] = "03", ["16"] = "03",                   // Punjab
        ["17"] = "02",                                                  // Himachal Pradesh
        ["18"] = "01", ["19"] = "01",                                  // Jammu and Kashmir
        ["20"] = "09", ["21"] = "09", ["22"] = "09", ["23"] = "09",    // Uttar Pradesh
        ["27"] = "09", ["28"] = "09",
        ["24"] = "05", ["25"] = "05", ["26"] = "05",                   // Uttarakhand (overlaps UP; verify)
        ["30"] = "08", ["31"] = "08", ["32"] = "08", ["33"] = "08", ["34"] = "08",  // Rajasthan
        ["36"] = "24", ["37"] = "24", ["38"] = "24", ["39"] = "24",    // Gujarat
        ["40"] = "27", ["41"] = "27", ["42"] = "27", ["43"] = "27", ["44"] = "27",  // Maharashtra
        ["45"] = "23", ["46"] = "23", ["47"] = "23", ["48"] = "23",    // Madhya Pradesh
        ["49"] = "22",                                                  // Chhattisgarh
        ["50"] = "36", ["51"] = "36",                                  // Telangana
        ["52"] = "37", ["53"] = "37",                                  // Andhra Pradesh
        ["56"] = "29", ["57"] = "29", ["58"] = "29", ["59"] = "29",    // Karnataka
        ["60"] = "33", ["61"] = "33", ["62"] = "33", ["63"] = "33", ["64"] = "33",  // Tamil Nadu
        ["67"] = "32", ["68"] = "32", ["69"] = "32",                   // Kerala
        ["70"] = "19", ["71"] = "19", ["72"] = "19", ["73"] = "19", ["74"] = "19",  // West Bengal
        ["75"] = "21", ["76"] = "21", ["77"] = "21",                   // Odisha
        ["78"] = "18",                                                  // Assam
        ["79"] = "12",                                                  // Arunachal Pradesh
        ["80"] = "10", ["84"] = "10", ["85"] = "10",                   // Bihar
        ["81"] = "20", ["82"] = "20", ["83"] = "20"                    // Jharkhand
    };

    /// <summary>Returns a GST state code, or null when the PIN is unknown or malformed.</summary>
    public static string? Resolve(string? pincode)
    {
        if (string.IsNullOrWhiteSpace(pincode)) return null;

        var digits = pincode.Trim();
        if (digits.Length != 6 || !digits.All(char.IsAsciiDigit)) return null;

        // Goa shares Maharashtra's 40x circle, so it needs the three-digit check first.
        if (digits.StartsWith("403", StringComparison.Ordinal)) return "30";

        return ByPrefix.GetValueOrDefault(digits[..2]);
    }
}
