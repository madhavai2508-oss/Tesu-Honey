using Tesu.Domain.Pricing;

namespace Tesu.Tests;

public class OfferRuleTests
{
    [Theory]
    [InlineData(150, 177, 15)]
    [InlineData(260, 306, 15)]
    [InlineData(390, 459, 15)]
    public void The_live_price_list_sits_inside_the_band(decimal price, decimal compareAt, decimal cardShows)
    {
        Assert.Null(OfferRule.Violation(price, compareAt));

        // The card rounds to the nearest whole percent (PriceTag.tsx).
        Assert.Equal(cardShows, Math.Round((compareAt - price) * 100m / compareAt, MidpointRounding.AwayFromZero));
    }

    [Theory]
    [InlineData(150, 170)]   // 11.8% — too small an offer
    [InlineData(250, 280)]   // 10.7%
    [InlineData(350, 400)]   // 12.5%
    [InlineData(150, 376)]   // just over 60%
    public void Anything_outside_15_to_60_percent_is_refused(decimal price, decimal compareAt) =>
        Assert.NotNull(OfferRule.Violation(price, compareAt));

    [Theory]
    [InlineData(85, 100)]    // exactly 15%
    [InlineData(40, 100)]    // exactly 60%
    public void Both_edges_are_allowed(decimal price, decimal compareAt) =>
        Assert.Null(OfferRule.Violation(price, compareAt));

    [Fact]
    public void A_product_without_a_struck_through_price_shows_no_offer_to_police() =>
        Assert.Null(OfferRule.Violation(999m, null));

    [Fact]
    public void The_allowed_range_given_to_admin_is_itself_inside_the_band()
    {
        Assert.Equal(177m, OfferRule.MinCompareAt(150m));
        Assert.Equal(375m, OfferRule.MaxCompareAt(150m));
        Assert.Null(OfferRule.Violation(150m, OfferRule.MinCompareAt(150m)));
        Assert.Null(OfferRule.Violation(150m, OfferRule.MaxCompareAt(150m)));
    }
}
