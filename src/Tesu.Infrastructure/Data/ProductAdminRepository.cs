using System.Text.Json;
using Dapper;
using Tesu.Application.Abstractions;
using Tesu.Application.Contracts;

namespace Tesu.Infrastructure.Data;

public sealed class ProductAdminRepository(IDbConnectionFactory db) : IProductAdminRepository
{
    private const string SelectRow = """
        SELECT  p.ProductId, p.Slug, p.Name, p.ShortName, p.Size, p.UnitPrice, p.CompareAtPrice,
                p.HsnCode, p.GstRatePercent, p.IsActive, p.SortOrder, p.UpdatedAt,
                ISNULL(i.OnHand, 0)            AS OnHand,
                ISNULL(i.Reserved, 0)          AS Reserved,
                ISNULL(i.Available, 0)         AS Available,
                ISNULL(i.LowStockThreshold, 5) AS LowStockThreshold,
                i.ShowStockCountBelow,
                ISNULL(i.AllowBackorder, 0)    AS AllowBackorder,
                (SELECT TOP 1 Url FROM dbo.ProductImages
                 WHERE ProductId = p.ProductId ORDER BY
                       CASE Role WHEN 'bottle' THEN 0 WHEN 'box' THEN 1 ELSE 2 END, SortOrder)
                                               AS PrimaryImageUrl
        FROM    dbo.Products p
        LEFT JOIN dbo.Inventory i ON i.ProductId = p.ProductId
        """;

    public async Task<IReadOnlyList<AdminProductRow>> ListAsync(
        string? search, CancellationToken ct = default)
    {
        // Inactive products bhi dikhte hain — admin ko wahi to manage karne hain.
        var sql = $"""
            {SelectRow}
            WHERE  (@search IS NULL OR p.Name LIKE @search OR p.Slug LIKE @search)
            ORDER BY p.SortOrder, p.Name;
            """;

        await using var conn = await db.OpenAsync(ct);
        var rows = await conn.QueryAsync<AdminProductRow>(new CommandDefinition(
            sql,
            new { search = string.IsNullOrWhiteSpace(search) ? null : $"%{search.Trim()}%" },
            cancellationToken: ct));

        return [.. rows];
    }

    public async Task<AdminProductRow?> GetAsync(int productId, CancellationToken ct = default)
    {
        await using var conn = await db.OpenAsync(ct);
        return await conn.QuerySingleOrDefaultAsync<AdminProductRow>(new CommandDefinition(
            $"{SelectRow} WHERE p.ProductId = @productId;", new { productId }, cancellationToken: ct));
    }

    public async Task<bool> SlugExistsAsync(
        string slug, int? exceptProductId = null, CancellationToken ct = default)
    {
        const string sql = """
            SELECT COUNT(*) FROM dbo.Products
            WHERE Slug = @slug AND (@exceptProductId IS NULL OR ProductId <> @exceptProductId);
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(
            new CommandDefinition(sql, new { slug, exceptProductId }, cancellationToken: ct)) > 0;
    }

    /// <summary>
    /// Naya product + uska inventory row, ek transaction mein. Dono saath bante
    /// hain warna aisa product ban jaayega jiska stock record hi na ho.
    /// </summary>
    public async Task<int> CreateAsync(
        CreateProductRequest request, string actor, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            INSERT INTO dbo.Products
                (Slug, Name, ShortName, ShortDescription, DescriptionJson, Size,
                 UnitPrice, CompareAtPrice, HsnCode, GstRatePercent, IsActive, SortOrder,
                 SeoTitle, SeoDescription)
            VALUES
                (@Slug, @Name, @ShortName, @ShortDescription, @DescriptionJson, @Size,
                 @UnitPrice, @CompareAtPrice, @HsnCode, @GstRatePercent, @IsActive, @SortOrder,
                 @SeoTitle, @SeoDescription);

            DECLARE @productId INT = SCOPE_IDENTITY();

            INSERT INTO dbo.Inventory (ProductId, OnHand, ShowStockCountBelow)
            VALUES (@productId, @OpeningStock, 10);

            IF @OpeningStock <> 0
                INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, Note, CreatedBy)
                VALUES (@productId, @OpeningStock, 'Restock', N'Opening stock', @actor);

            COMMIT TRANSACTION;
            SELECT @productId;
            """;

        await using var conn = await db.OpenAsync(ct);
        return await conn.ExecuteScalarAsync<int>(new CommandDefinition(sql, new
        {
            request.Slug,
            request.Name,
            request.ShortName,
            request.ShortDescription,
            DescriptionJson = JsonSerializer.Serialize(request.Description),
            request.Size,
            request.UnitPrice,
            request.CompareAtPrice,
            request.HsnCode,
            request.GstRatePercent,
            request.IsActive,
            request.SortOrder,
            request.SeoTitle,
            request.SeoDescription,
            request.OpeningStock,
            actor
        }, cancellationToken: ct));
    }

    /// <summary>
    /// Partial update. Har SET mein COALESCE hai, isliye jo field null aaya wo
    /// chhua hi nahi jaata — do admin alag-alag field badlein to ek doosre ka
    /// kaam nahi mitta.
    /// </summary>
    public async Task<bool> UpdateAsync(
        int productId, UpdateProductRequest request, CancellationToken ct = default)
    {
        const string sql = """
            UPDATE dbo.Products
            SET Name             = COALESCE(@Name, Name),
                ShortName        = COALESCE(@ShortName, ShortName),
                ShortDescription = COALESCE(@ShortDescription, ShortDescription),
                DescriptionJson  = COALESCE(@DescriptionJson, DescriptionJson),
                Size             = COALESCE(@Size, Size),
                UnitPrice        = COALESCE(@UnitPrice, UnitPrice),
                CompareAtPrice   = COALESCE(@CompareAtPrice, CompareAtPrice),
                HsnCode          = COALESCE(@HsnCode, HsnCode),
                GstRatePercent   = COALESCE(@GstRatePercent, GstRatePercent),
                IsActive         = COALESCE(@IsActive, IsActive),
                SortOrder        = COALESCE(@SortOrder, SortOrder),
                SeoTitle         = COALESCE(@SeoTitle, SeoTitle),
                SeoDescription   = COALESCE(@SeoDescription, SeoDescription),
                UpdatedAt        = SYSUTCDATETIME()
            WHERE ProductId = @productId;
            """;

        await using var conn = await db.OpenAsync(ct);
        var affected = await conn.ExecuteAsync(new CommandDefinition(sql, new
        {
            productId,
            request.Name,
            request.ShortName,
            request.ShortDescription,
            DescriptionJson = request.Description is null
                ? null
                : JsonSerializer.Serialize(request.Description),
            request.Size,
            request.UnitPrice,
            request.CompareAtPrice,
            request.HsnCode,
            request.GstRatePercent,
            request.IsActive,
            request.SortOrder,
            request.SeoTitle,
            request.SeoDescription
        }, cancellationToken: ct));

        return affected > 0;
    }

    /// <summary>
    /// Stock ko seedha SET karna — ginti ke baad "asli number ye hai".
    ///
    /// Ledger mein antar likha jaata hai, naya number nahi, taaki stock ka
    /// itihaas jud kar hamesha aaj ke number pe aaye. Reason 'Adjustment' hai
    /// kyunki ye maal aana-jaana nahi, ginti ka sudhaar hai.
    /// </summary>
    public async Task SetInventoryAsync(
        int productId, SetInventoryRequest request, string actor, CancellationToken ct = default)
    {
        const string sql = """
            SET NOCOUNT ON;
            BEGIN TRANSACTION;

            DECLARE @before INT = (SELECT OnHand FROM dbo.Inventory WHERE ProductId = @productId);

            IF @before IS NULL
            BEGIN
                INSERT INTO dbo.Inventory (ProductId, OnHand) VALUES (@productId, 0);
                SET @before = 0;
            END

            UPDATE dbo.Inventory
            SET OnHand              = COALESCE(@OnHand, OnHand),
                LowStockThreshold   = COALESCE(@LowStockThreshold, LowStockThreshold),
                ShowStockCountBelow = COALESCE(@ShowStockCountBelow, ShowStockCountBelow),
                AllowBackorder      = COALESCE(@AllowBackorder, AllowBackorder),
                UpdatedAt           = SYSUTCDATETIME()
            WHERE ProductId = @productId;

            -- Stock badla ho tabhi ledger mein entry
            IF @OnHand IS NOT NULL AND @OnHand <> @before
                INSERT INTO dbo.InventoryMovements (ProductId, QtyDelta, Reason, Note, CreatedBy)
                VALUES (@productId, @OnHand - @before, 'Adjustment',
                        COALESCE(@Note, N'Stock count'), @actor);

            COMMIT TRANSACTION;
            """;

        await using var conn = await db.OpenAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(sql, new
        {
            productId,
            request.OnHand,
            request.LowStockThreshold,
            request.ShowStockCountBelow,
            request.AllowBackorder,
            request.Note,
            actor
        }, cancellationToken: ct));
    }

    public async Task<bool> SetImageAsync(
        int productId, string role, string url, string? altText, CancellationToken ct = default)
    {
        // Ek role ki ek hi photo — dobara set karo to badal jaati hai
        const string sql = """
            UPDATE dbo.ProductImages
            SET Url = @url, AltText = COALESCE(@altText, AltText)
            WHERE ProductId = @productId AND Role = @role;

            IF @@ROWCOUNT = 0
                INSERT INTO dbo.ProductImages (ProductId, Role, Url, AltText, SortOrder)
                VALUES (@productId, @role, @url, @altText,
                        CASE @role WHEN 'box' THEN 0 WHEN 'bottle' THEN 1 ELSE 2 END);
            """;

        await using var conn = await db.OpenAsync(ct);
        var affected = await conn.ExecuteAsync(new CommandDefinition(
            sql, new { productId, role, url, altText }, cancellationToken: ct));

        return affected > 0;
    }
}
