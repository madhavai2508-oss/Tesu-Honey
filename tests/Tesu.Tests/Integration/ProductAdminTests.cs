using Dapper;
using Microsoft.Data.SqlClient;
using Tesu.Application.Contracts;
using Tesu.Infrastructure.Data;

namespace Tesu.Tests.Integration;

/// <summary>
/// Admin ka product aur stock management, asli database ke against.
/// </summary>
[Collection("Database")]
public sealed class ProductAdminTests(DatabaseFixture fixture)
{
    private ProductAdminRepository Repo => new(fixture.Db);

    [SkippableFact]
    public async Task Naya_product_apne_inventory_row_ke_saath_banta_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var id = await Repo.CreateAsync(new CreateProductRequest
        {
            Slug = $"test-{Guid.NewGuid():N}"[..20],
            Name = "Test Honey",
            ShortName = "Test",
            UnitPrice = 750m,
            OpeningStock = 12
        }, "test@tesuhoney.com");

        var row = await Repo.GetAsync(id);

        Assert.NotNull(row);
        Assert.Equal(750m, row.UnitPrice);
        // Inventory row saath hi banna chahiye — warna aisa product ban jaata
        // jiska stock record hi na ho, aur wo har stock query se gayab rehta
        Assert.Equal(12, row.OnHand);
        Assert.Equal(12, row.Available);
    }

    [SkippableFact]
    public async Task Opening_stock_ledger_mein_likha_jaata_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var id = await Repo.CreateAsync(new CreateProductRequest
        {
            Slug = $"led-{Guid.NewGuid():N}"[..20],
            Name = "Ledger Honey",
            ShortName = "Ledger",
            UnitPrice = 500m,
            OpeningStock = 7
        }, "test@tesuhoney.com");

        var movements = await fixture.QuerySingleAsync<int>(
            "SELECT COUNT(*) FROM dbo.InventoryMovements WHERE ProductId = @id AND Reason = 'Restock';",
            new { id });

        Assert.Equal(1, movements);
    }

    [SkippableFact]
    public async Task Update_sirf_bheje_gaye_field_badalta_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var id = await Repo.CreateAsync(new CreateProductRequest
        {
            Slug = $"upd-{Guid.NewGuid():N}"[..20],
            Name = "Original Name",
            ShortName = "Orig",
            UnitPrice = 800m,
            Size = "250 g"
        }, "test@tesuhoney.com");

        // Sirf price bhej rahe hain
        await Repo.UpdateAsync(id, new UpdateProductRequest { UnitPrice = 950m });

        var row = await Repo.GetAsync(id);

        Assert.Equal(950m, row!.UnitPrice);
        // Baaki sab waisa ka waisa — do admin alag field edit karein to ek
        // doosre ka kaam na mite
        Assert.Equal("Original Name", row.Name);
        Assert.Equal("250 g", row.Size);
    }

    [SkippableFact]
    public async Task Stock_set_karne_pe_ledger_mein_ANTAR_likha_jaata_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var id = await Repo.CreateAsync(new CreateProductRequest
        {
            Slug = $"cnt-{Guid.NewGuid():N}"[..20],
            Name = "Count Honey",
            ShortName = "Count",
            UnitPrice = 600m,
            OpeningStock = 10
        }, "test@tesuhoney.com");

        // Godown mein ginti ki: 10 nahi, 14 nikle
        await Repo.SetInventoryAsync(id, new SetInventoryRequest { OnHand = 14, Note = "Stock count" },
            "test@tesuhoney.com");

        var row = await Repo.GetAsync(id);
        Assert.Equal(14, row!.OnHand);

        // Ledger mein +4 aana chahiye, 14 nahi — taaki movements jodkar
        // hamesha aaj ke stock pe aayein
        var delta = await fixture.QuerySingleAsync<int>("""
            SELECT QtyDelta FROM dbo.InventoryMovements
            WHERE ProductId = @id AND Reason = 'Adjustment';
            """, new { id });

        Assert.Equal(4, delta);
    }

    [SkippableFact]
    public async Task Movements_jodkar_hamesha_aaj_ka_stock_banta_hai()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var id = await Repo.CreateAsync(new CreateProductRequest
        {
            Slug = $"sum-{Guid.NewGuid():N}"[..20],
            Name = "Sum Honey",
            ShortName = "Sum",
            UnitPrice = 600m,
            OpeningStock = 10
        }, "test@tesuhoney.com");

        await Repo.SetInventoryAsync(id, new SetInventoryRequest { OnHand = 25 }, "test");
        await Repo.SetInventoryAsync(id, new SetInventoryRequest { OnHand = 18 }, "test");

        var onHand = await fixture.QuerySingleAsync<int>(
            "SELECT OnHand FROM dbo.Inventory WHERE ProductId = @id;", new { id });

        var ledgerSum = await fixture.QuerySingleAsync<int>(
            "SELECT ISNULL(SUM(QtyDelta), 0) FROM dbo.InventoryMovements WHERE ProductId = @id;",
            new { id });

        // Ye reconcile hona chahiye — warna stock ka itihaas jhootha hai
        Assert.Equal(18, onHand);
        Assert.Equal(onHand, ledgerSum);
    }

    [SkippableFact]
    public async Task Slug_dobara_use_nahi_ho_sakta()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        var slug = $"dup-{Guid.NewGuid():N}"[..20];
        await Repo.CreateAsync(new CreateProductRequest
        {
            Slug = slug, Name = "First", ShortName = "First", UnitPrice = 100m
        }, "test");

        Assert.True(await Repo.SlugExistsAsync(slug));
        // Slug URL mein jaata hai, isliye do product ek slug pe nahi ho sakte
        await Assert.ThrowsAsync<SqlException>(() => Repo.CreateAsync(new CreateProductRequest
        {
            Slug = slug, Name = "Second", ShortName = "Second", UnitPrice = 200m
        }, "test"));
    }
}

/// <summary>
/// Analytics — "kitne logon ne cart mein daala" ka jawab sahi aana chahiye.
/// </summary>
[Collection("Database")]
public sealed class AnalyticsTests(DatabaseFixture fixture)
{
    [SkippableFact]
    public async Task Unique_log_aur_kul_baar_alag_alag_ginte_hain()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        await using (var conn = new SqlConnection(fixture.ConnectionString))
        {
            await conn.OpenAsync();
            await conn.ExecuteAsync("DELETE FROM dbo.ProductEvents;");
        }

        var analytics = new AnalyticsRepository(fixture.Db);
        var productId = await fixture.QuerySingleAsync<int>(
            "SELECT ProductId FROM dbo.Products WHERE Slug = 'tulsi';");

        var amit = Guid.NewGuid();
        var bina = Guid.NewGuid();
        var chris = Guid.NewGuid();

        // Teen log dekhte hain
        foreach (var person in new[] { amit, bina, chris })
        {
            await analytics.RecordAsync(productId, null, "view", person, null, null);
        }

        // Amit teen baar cart mein daalta hai, Bina ek baar. Chris nahi daalta.
        await analytics.RecordAsync(productId, null, "add_to_cart", amit, 1, null);
        await analytics.RecordAsync(productId, null, "add_to_cart", amit, 2, null);
        await analytics.RecordAsync(productId, null, "add_to_cart", amit, 1, null);
        await analytics.RecordAsync(productId, null, "add_to_cart", bina, 1, null);

        var now = DateTime.UtcNow;
        var report = await analytics.GetProductPerformanceAsync(now.AddDays(-1), now.AddDays(1));
        var tulsi = report.Single(r => r.Sku == "tulsi");

        Assert.Equal(3, tulsi.Views);
        Assert.Equal(3, tulsi.UniqueViewers);

        // Chaar baar daala gaya...
        Assert.Equal(4, tulsi.AddToCarts);
        // ...par sirf DO logon ne daala. "Kitne logon ne add kiya" ka
        // jawab yahi hai — Amit ke teen baar se ye number nahi badhta.
        Assert.Equal(2, tulsi.UniqueAdders);

        // 3 mein se 2 ne daala = 66.7%
        Assert.Equal(66.7m, tulsi.ViewToCartRate);
    }

    [SkippableFact]
    public async Task Date_range_ke_bahar_ke_events_report_mein_nahi_aate()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);

        await using (var conn = new SqlConnection(fixture.ConnectionString))
        {
            await conn.OpenAsync();
            await conn.ExecuteAsync("DELETE FROM dbo.ProductEvents;");
        }

        var analytics = new AnalyticsRepository(fixture.Db);
        var productId = await fixture.QuerySingleAsync<int>(
            "SELECT ProductId FROM dbo.Products WHERE Slug = 'tulsi';");

        await analytics.RecordAsync(productId, null, "view", Guid.NewGuid(), null, null);

        // Aaj ka event, par window kal se pehle tak — to ginna nahi chahiye
        var report = await analytics.GetProductPerformanceAsync(
            DateTime.UtcNow.AddDays(-10), DateTime.UtcNow.AddDays(-5));

        Assert.Equal(0, report.Single(r => r.Sku == "tulsi").Views);
    }
}
