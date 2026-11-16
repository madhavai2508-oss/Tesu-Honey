namespace Tesu.Application.Services;

/// <summary>
/// Lets named people place an order without paying, so the fulfilment side of the
/// shop can be exercised end to end before the gateway is live.
///
/// FOUR THINGS KEEP THIS FROM BECOMING A HOLE:
///
///   1. It is an allow-list of exact email addresses, not a switch. An empty list
///      — the default, and what ships — means nobody can do this.
///
///   2. It lives in configuration, not in dbo.Settings. Anything in the settings
///      table can be changed from the admin portal, and "let orders through
///      without payment" is not a toggle that should be one compromised admin
///      login away. To enable it, someone needs the server.
///
///   3. Every order it creates is marked: the payment row is written with
///      provider <c>TestBypass</c> and the order carries a note saying so, so a
///      free order can always be told from a paid one in the books.
///
///   4. It refuses to run at all when a real gateway is configured. The moment
///      Razorpay keys exist, this door closes on its own rather than waiting for
///      someone to remember to shut it.
/// </summary>
public sealed class TestCheckoutOptions
{
    public const string SectionName = "Checkout";

    /// <summary>
    /// Addresses allowed to check out without paying. Matched exactly, ignoring
    /// case. Empty means the feature is off.
    /// </summary>
    public string[] TestPayerEmails { get; init; } = [];

    public bool Allows(string? email) =>
        !string.IsNullOrWhiteSpace(email)
        && TestPayerEmails.Any(allowed =>
            string.Equals(allowed.Trim(), email.Trim(), StringComparison.OrdinalIgnoreCase));
}
