namespace Tesu.Domain.Gifting;

/// <summary>
/// The corporate gifting requirement form, as data.
///
/// Every id here is copied from the gifting page's <c>form-content.ts</c>, and
/// the labels are what the buyer saw when they ticked the box. The page validates
/// against the same lists before it sends anything; this is the copy that
/// decides, because the page can be edited in a browser and this cannot.
///
/// Adding an option is a change on both sides. Removing one here while the page
/// still offers it turns every lead that picks it into a rejected submission —
/// so remove from the page first.
/// </summary>
public static class GiftingLeadOptions
{
    /// <summary>The four honeys, in the order the page shows them.</summary>
    public static readonly IReadOnlyList<(string Slug, string Name)> Honeys =
    [
        ("tulsi", "Tulsi"),
        ("acacia", "Acacia"),
        ("multifloral", "Multifloral"),
        ("barseem", "Barseem"),
    ];

    /// <summary>
    /// The gift boxes: every combination of the four honeys — four single-jar, six
    /// two-jar, four three-jar and the complete collection, fifteen in all, exactly
    /// the bundles the shop sells.
    ///
    /// The id is the shop's bundle key (slugs sorted and hyphen-joined, as
    /// <c>Bundle.BuildKey</c> makes it); the label reads "Duo Gift · Tulsi + Acacia".
    /// Generated rather than typed out, so the page's list (built the same way in
    /// gift-types.ts) and this one cannot drift by a typo.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> GiftTypes = BuildGiftTypes();

    private static Dictionary<string, string> BuildGiftTypes()
    {
        string[] sizes = ["Single Gift", "Duo Gift", "Trio Gift", "Complete Collection"];
        var map = new Dictionary<string, string>(StringComparer.Ordinal);

        for (var size = 1; size <= Honeys.Count; size++)
        {
            foreach (var combo in Combinations(Honeys.Count, size))
            {
                var chosen = combo.Select(i => Honeys[i]).ToList();
                var key = string.Join('-', chosen.Select(h => h.Slug).Order(StringComparer.Ordinal));
                map[key] = $"{sizes[size - 1]} · {string.Join(" + ", chosen.Select(h => h.Name))}";
            }
        }

        return map;
    }

    private static IEnumerable<int[]> Combinations(int n, int k)
    {
        var picked = new int[k];

        IEnumerable<int[]> Next(int start, int depth)
        {
            if (depth == k)
            {
                yield return (int[])picked.Clone();
                yield break;
            }

            for (var i = start; i < n; i++)
            {
                picked[depth] = i;
                foreach (var result in Next(i + 1, depth + 1)) yield return result;
            }
        }

        return Next(0, 0);
    }

    public static readonly IReadOnlyDictionary<string, string> Quantities = Ordered(
        ("25-50", "25–50"),
        ("51-100", "51–100"),
        ("101-250", "101–250"),
        ("251-500", "251–500"),
        ("500+", "500+"),
        ("undecided", "Not decided yet"));

    /// <summary>
    /// No price bands yet. The blueprint forbids publishing them before costing
    /// is approved; when it is, the bands go here and on the page together.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> Budgets = Ordered(
        ("guidance", "Need guidance"),
        ("undecided", "Not decided yet"));

    public static readonly IReadOnlyDictionary<string, string> Recipients = Ordered(
        ("key-clients", "Key clients"),
        ("partners", "Partners / distributors"),
        ("leadership", "Leadership team"),
        ("employees", "Employees"),
        ("delegates", "Event delegates"),
        ("personal", "Personal business relationships"));

    public static readonly IReadOnlyDictionary<string, string> Requirements = Ordered(
        ("branding", "Corporate branding"),
        ("message", "Personalized message"),
        ("tiers", "Different gift levels"),
        ("multi-address", "Multiple delivery addresses"),
        ("sample", "Sample required"),
        ("help", "Need help deciding"));

    /// <summary>Which button on the page opened the form.</summary>
    public static readonly IReadOnlyDictionary<string, string> Sources = Ordered(
        ("hero", "Hero button"),
        ("header", "Header button"),
        ("sticky", "Sticky bar"),
        ("solution", "Gifting experience"),
        ("format_help", "“Help me choose a format”"),
        ("customization", "Customization section"),
        ("process", "How it works"),
        ("final", "Closing call to action"));

    /// <summary>Where the sales team has got to with a lead.</summary>
    public static readonly IReadOnlyList<string> Statuses =
        ["new", "contacted", "qualified", "proposal_sent", "won", "lost", "spam"];

    /// <summary>
    /// The buyer's choice on the thank-you screen, and the consultation status it
    /// records. "whatsapp" leaves the lead unoffered: they chose to talk there.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> NextSteps =
        new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["consultation_start"] = "offered",
            ["callback"] = "callback_requested",
            ["whatsapp"] = "not_offered",
        };

    public static string Label(IReadOnlyDictionary<string, string> options, string id) =>
        options.TryGetValue(id, out var label) ? label : id;

    private static Dictionary<string, string> Ordered(params (string Id, string Label)[] pairs)
    {
        // Dictionary keeps insertion order while nothing is removed, which is all
        // an email listing the ticked boxes in form order needs.
        var map = new Dictionary<string, string>(pairs.Length, StringComparer.Ordinal);
        foreach (var (id, label) in pairs) map.Add(id, label);
        return map;
    }
}

/// <summary>The answers routing looks at. Everything else on a lead is contact detail.</summary>
public sealed record GiftingLeadAnswers(
    string Quantity,
    string Budget,
    IReadOnlyCollection<string> Recipients,
    IReadOnlyCollection<string> Requirements,
    string Source);

/// <param name="Route">"A": a planning consultation is offered. "B": WhatsApp or standard packs.</param>
/// <param name="RuleId">The rule that decided, or "default" when none matched.</param>
public sealed record GiftingRouteDecision(string Route, string RuleId)
{
    public string Tier => Route == "A" ? "strategic" : "standard";
}

/// <summary>
/// Route A or Route B — a byte-for-byte port of the page's <c>lead-routing.ts</c>.
///
/// The rules are evaluated in order and the first match wins. Every Route A rule
/// comes first because the two mistakes do not cost the same: a strategic buyer
/// sent to WhatsApp can lose the account, while a consultation offered to a small
/// enquiry costs twenty minutes.
///
/// The page shows its own guess instantly, but the stored route is this one. A
/// visitor who edits the page's rules in their browser changes only what they see.
/// </summary>
public static class GiftingLeadRouting
{
    private sealed record Rule(string Id, string Route, Func<GiftingLeadAnswers, bool> Matches);

    private static readonly HashSet<string> LargeQuantity = ["101-250", "251-500", "500+"];

    /// <summary>Recipient groups where the relationship itself makes the enquiry strategic.</summary>
    private static readonly HashSet<string> StrategicRecipients = ["key-clients", "leadership", "partners"];

    /// <summary>Requirements that make an enquiry complex whatever its size.</summary>
    private static readonly HashSet<string> ComplexRequirements = ["branding", "tiers", "multi-address", "sample"];

    private static readonly Rule[] Rules =
    [
        new("large-quantity", "A", a => LargeQuantity.Contains(a.Quantity)),

        new("strategic-relationship", "A", a => a.Recipients.Any(StrategicRecipients.Contains)),

        // Two or more, not one. A single "sample required" on a 25-gift enquiry is
        // not a strategic account; branding AND tiers AND several addresses is a campaign.
        new("complex-requirement", "A", a => a.Requirements.Count(ComplexRequirements.Contains) >= 2),

        // Someone who says they cannot decide is exactly who the consultation is for.
        new("asked-for-help", "A", a => a.Requirements.Contains("help") || a.Budget == "guidance"),

        // Opened the form from "Help me choose the right format".
        new("format-help-entry", "A", a => a.Source == "format_help"),
    ];

    public static GiftingRouteDecision Decide(GiftingLeadAnswers answers)
    {
        var hit = Rules.FirstOrDefault(r => r.Matches(answers));
        return hit is null ? new GiftingRouteDecision("B", "default") : new GiftingRouteDecision(hit.Route, hit.Id);
    }

    /// <summary>One line a salesperson can read without knowing the rule ids.</summary>
    public static string Explain(string ruleId) => ruleId switch
    {
        "large-quantity" => "More than 100 gifts",
        "strategic-relationship" => "Gifts for key clients, partners or leadership",
        "complex-requirement" => "Two or more custom requirements",
        "asked-for-help" => "Asked for help deciding",
        "format-help-entry" => "Opened the form from “Help me choose a format”",
        _ => "Standard enquiry"
    };
}
