using Tesu.Domain.Catalog;

namespace Tesu.Tests;

/// <summary>
/// "Only N available" kab dikhe — ye ab admin ka control hai, code ka nahi.
/// Pehle API mein 10 hardcoded tha.
/// </summary>
public class StockDisplayTests
{
    private static Product Jar(int available, int showBelow = 10, bool backorder = false) => new()
    {
        Slug = "tulsi",
        Name = "Tulsi Honey",
        ShortName = "Tulsi",
        Available = available,
        ShowStockCountBelow = showBelow,
        AllowBackorder = backorder
    };

    [Fact]
    public void Count_dikhta_hai_jab_stock_threshold_se_neeche_ho() =>
        Assert.Equal(3, Jar(available: 3, showBelow: 10).StockLeftToShow);

    [Fact]
    public void Count_chhupta_hai_jab_stock_bahut_hai() =>
        Assert.Null(Jar(available: 40, showBelow: 10).StockLeftToShow);

    [Fact]
    public void Threshold_pe_hi_dikhta_hai()
    {
        // Theek threshold pe dikhna chahiye — <= hai, < nahi
        Assert.Equal(10, Jar(available: 10, showBelow: 10).StockLeftToShow);
        Assert.Null(Jar(available: 11, showBelow: 10).StockLeftToShow);
    }

    [Fact]
    public void Admin_threshold_ghata_de_to_count_chhup_jaata_hai()
    {
        // 3 bache hain. Threshold 10 pe "Only 3" dikhega, 2 pe nahi.
        Assert.Equal(3, Jar(available: 3, showBelow: 10).StockLeftToShow);
        Assert.Null(Jar(available: 3, showBelow: 2).StockLeftToShow);
    }

    [Fact]
    public void Sold_out_pe_count_nahi_dikhta()
    {
        // "Only 0 available" bewakoofi hai — us haalat mein "Sold out" dikhta hai
        Assert.Null(Jar(available: 0).StockLeftToShow);
        Assert.False(Jar(available: 0).InStock);
    }

    [Fact]
    public void Backorder_wale_product_ka_count_kabhi_nahi_dikhta()
    {
        // Jab hamesha aur mangwaya jaa sakta hai, to bacha hua number bemaani hai
        Assert.Null(Jar(available: 2, showBelow: 10, backorder: true).StockLeftToShow);

        // ...aur wo stock 0 pe bhi bikta rehta hai
        Assert.True(Jar(available: 0, backorder: true).InStock);
    }
}
