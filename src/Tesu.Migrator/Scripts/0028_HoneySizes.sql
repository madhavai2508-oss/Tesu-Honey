/*
    Three sizes per honey: 125 g, 225 g, 400 g.

    The storefront (new/honeys.ts) already asks for `tulsi-125g`, `tulsi-225g`
    and plain `tulsi` for 400 g. Only the 400 g rows existed, so the catalog
    returned no price for the two smaller sizes and the card hid them.

    Slug rule, same as honeys.ts: 400 g keeps the bare slug because live
    orders and carts point at it; the new sizes get the suffix.

    Price list (GST-inclusive, MRP is the struck-through CompareAtPrice):

        size     MRP    selling
        125 g    200    150
        225 g    300    250
        400 g    450    350

    Re-runnable: inserts only missing rows, and the price UPDATE is a no-op
    once the numbers match.
*/

DECLARE @Sizes TABLE (Suffix VARCHAR(10) NOT NULL, Size NVARCHAR(40) NOT NULL,
                      UnitPrice DECIMAL(10,2) NOT NULL, CompareAtPrice DECIMAL(10,2) NOT NULL);
INSERT INTO @Sizes VALUES
    ('-125g', N'125 g', 150.00, 200.00),
    ('-225g', N'225 g', 250.00, 300.00),
    ('',      N'400 g', 350.00, 450.00);

/* The 400 g product IS the base row -- reprice it in place. */
UPDATE p
SET    p.Size = s.Size, p.UnitPrice = s.UnitPrice, p.CompareAtPrice = s.CompareAtPrice,
       p.UpdatedAt = SYSUTCDATETIME()
FROM   dbo.Products p
JOIN   @Sizes s ON s.Suffix = ''
WHERE  p.Slug IN ('tulsi', 'acacia', 'multifloral', 'barseem');

/* 125 g and 225 g -- copied from the base row so name, copy and GST match. */
INSERT INTO dbo.Products (Slug, Name, ShortName, ShortDescription, DescriptionJson, Size,
                          UnitPrice, CompareAtPrice, HsnCode, GstRatePercent, IsActive, SortOrder)
SELECT b.Slug + s.Suffix, b.Name, b.ShortName, b.ShortDescription, b.DescriptionJson, s.Size,
       s.UnitPrice, s.CompareAtPrice, b.HsnCode, b.GstRatePercent, b.IsActive, b.SortOrder
FROM   dbo.Products b
CROSS JOIN @Sizes s
WHERE  b.Slug IN ('tulsi', 'acacia', 'multifloral', 'barseem')
  AND  s.Suffix <> ''
  AND  NOT EXISTS (SELECT 1 FROM dbo.Products x WHERE x.Slug = b.Slug + s.Suffix);
GO

/* Box photo is shared; the jar photo is the size's own (public/images/products/transparent). */
INSERT INTO dbo.ProductImages (ProductId, Role, Url, AltText, SortOrder)
SELECT p.ProductId, v.Role,
       CASE v.Role
            WHEN 'box' THEN '/images/products/' + LEFT(p.Slug, LEN(p.Slug) - 5) + '-box.webp'
            ELSE '/images/products/transparent/' + p.Slug + '-bottle.webp'
       END,
       p.Name + CASE v.Role WHEN 'box' THEN N' packaging' ELSE N' jar, ' + p.Size END,
       v.SortOrder
FROM   dbo.Products p
CROSS JOIN (VALUES ('box', 0), ('bottle', 1)) AS v (Role, SortOrder)
WHERE  (p.Slug LIKE '%-125g' OR p.Slug LIKE '%-225g')
  AND  NOT EXISTS (SELECT 1 FROM dbo.ProductImages pi
                   WHERE pi.ProductId = p.ProductId AND pi.Role = v.Role);
GO

/*
    Inventory row at zero, as in 0014. The real opening count (100 each) is
    set by 0029, which writes it to the stock ledger.
*/
INSERT INTO dbo.Inventory (ProductId, OnHand, Reserved, LowStockThreshold, ShowStockCountBelow)
SELECT p.ProductId, 0, 0, 5, 10
FROM   dbo.Products p
WHERE  NOT EXISTS (SELECT 1 FROM dbo.Inventory i WHERE i.ProductId = p.ProductId);
GO
