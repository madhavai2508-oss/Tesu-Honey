namespace Tesu.Domain.Pricing;

/// <summary>
/// The offer shown on a product is always between 15% and 60% off.
///
/// The selling price is what the business decides the customer pays (150 / 260
/// / 390) and is charged exactly. The struck-through price (CompareAtPrice) is
/// set so the "% off" badge lands inside the band — today a flat 15%
/// on 125 / 225 / 400 g (it was 35%, with a 30% floor, until migration 0032):
///
///     below 15%   not worth advertising as an offer
///     above 60%   not credible
///
/// The database carries the same band as a CHECK constraint (0030, moved to
/// 15% by 0032); this
/// gives the admin portal a readable reason and the allowed range.
/// </summary>
public static class OfferRule
{
    public const decimal MinDiscountPercent = 15m;
    public const decimal MaxDiscountPercent = 60m;

    /// <summary>Lowest struck-through price that still shows a 15% offer.</summary>
    public static decimal MinCompareAt(decimal price) =>
        Math.Ceiling(price * 100m / (100m - MinDiscountPercent));

    /// <summary>Highest struck-through price before the offer passes 60%.</summary>
    public static decimal MaxCompareAt(decimal price) =>
        Math.Floor(price * 100m / (100m - MaxDiscountPercent));

    /// <summary>
    /// Null when the pair is allowed, otherwise the reason. A product with no
    /// struck-through price shows no offer, so any price passes.
    /// </summary>
    public static string? Violation(decimal price, decimal? compareAt)
    {
        if (compareAt is not { } was || was <= 0) return null;

        var percent = (was - price) * 100m / was;
        if (percent >= MinDiscountPercent && percent <= MaxDiscountPercent) return null;

        return $"Offer {MinDiscountPercent:0}% se {MaxDiscountPercent:0}% ke beech hona chahiye "
             + $"(abhi {Math.Floor(percent):0}%). ₹{price:0.##} ke liye kata hua daam "
             + $"₹{MinCompareAt(price):0} se ₹{MaxCompareAt(price):0} ke beech rakho.";
    }
}
