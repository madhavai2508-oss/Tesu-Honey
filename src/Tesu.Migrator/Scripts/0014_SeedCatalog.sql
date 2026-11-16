/*
    Catalog seed -- the four honeys and the six gift-box combos.

    Ported verbatim from src/content/products.ts and the /IMAGES/gift combos folder,
    so the API serves exactly what the storefront shows today. Prices are the
    GST-inclusive rupee amounts already on the site.

    Idempotent: safe to re-run, inserts only what is missing.
*/

INSERT INTO dbo.Products (Slug, Name, ShortName, ShortDescription, DescriptionJson, Size, UnitPrice, SortOrder)
SELECT v.Slug, v.Name, v.ShortName, v.ShortDescription, v.DescriptionJson, v.Size, v.UnitPrice, v.SortOrder
FROM (VALUES
    ('tulsi', N'Tulsi Honey', N'Tulsi',
     N'Raw, unfiltered single-origin honey from tulsi blossoms.',
     N'["Single origin, raw and unfiltered — exactly as it comes from the hive.","100% natural. No added sugar. Sustainably sourced."]',
     N'250 g', CAST(800.00 AS DECIMAL(10,2)), 1),

    ('acacia', N'Acacia Honey', N'Acacia',
     N'Raw, unfiltered single-origin honey from acacia blossoms.',
     N'["Single origin, raw and unfiltered — exactly as it comes from the hive.","100% natural. No added sugar. Sustainably sourced."]',
     N'250 g', CAST(800.00 AS DECIMAL(10,2)), 2),

    ('multifloral', N'Multifloral Honey', N'Multifloral',
     N'Raw, unfiltered honey gathered from many forest blossoms.',
     N'["Raw and unfiltered — exactly as it comes from the hive.","100% natural. No added sugar. Sustainably sourced."]',
     N'250 g', CAST(800.00 AS DECIMAL(10,2)), 3),

    ('barseem', N'Barseem Honey', N'Barseem',
     N'Raw, unfiltered single-origin honey from barseem blossoms.',
     N'["Single origin, raw and unfiltered — exactly as it comes from the hive.","100% natural. No added sugar. Sustainably sourced."]',
     N'250 g', CAST(800.00 AS DECIMAL(10,2)), 4)
) AS v (Slug, Name, ShortName, ShortDescription, DescriptionJson, Size, UnitPrice, SortOrder)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Products p WHERE p.Slug = v.Slug);
GO

/*
    Two images per product. The box shows first and the bottle appears on hover
    (desktop) or scroll (mobile) -- see product-media.tsx. Paths match the files
    already sitting in the storefront's public/images/products folder.
*/
INSERT INTO dbo.ProductImages (ProductId, Role, Url, AltText, SortOrder)
SELECT p.ProductId, v.Role,
       '/images/products/' + p.Slug + '-' + v.Role + '.webp',
       p.Name + CASE v.Role WHEN 'box' THEN N' packaging' ELSE N' jar' END,
       v.SortOrder
FROM dbo.Products p
CROSS JOIN (VALUES ('box', 0), ('bottle', 1)) AS v (Role, SortOrder)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.ProductImages pi
    WHERE pi.ProductId = p.ProductId AND pi.Role = v.Role
);
GO

/*
    Opening stock.

    Zero on purpose -- real counts get entered from the admin portal rather than
    invented here. Until then every product reports "Sold out", which is the safe
    direction to be wrong in: better than overselling honey that does not exist.
*/
INSERT INTO dbo.Inventory (ProductId, OnHand, Reserved, LowStockThreshold)
SELECT p.ProductId, 0, 0, 5
FROM dbo.Products p
WHERE NOT EXISTS (SELECT 1 FROM dbo.Inventory i WHERE i.ProductId = p.ProductId);
GO

/*
    Gift boxes -- all six two-flavour combinations, matching the photos in
    /IMAGES/gift combos. BundleKey is the sorted-slug key the storefront already
    generates in lib/gifting.ts, so the same combo resolves to the same bundle
    whichever order the customer picked the flavours in.

    PricingMode 'SumOfParts' keeps today's behaviour: a box of two 800-rupee jars
    costs 1600. Switch a row to 'Fixed' from admin to run a combo offer.
*/
INSERT INTO dbo.Bundles (BundleKey, Name, ImageUrl, PricingMode)
SELECT v.BundleKey, v.Name, v.ImageUrl, 'SumOfParts'
FROM (VALUES
    ('acacia-barseem',      N'Gift Box', '/images/gifting/acacia-barseem.webp'),
    ('acacia-multifloral',  N'Gift Box', '/images/gifting/acacia-multifloral.webp'),
    ('acacia-tulsi',        N'Gift Box', '/images/gifting/acacia-tulsi.webp'),
    ('barseem-multifloral', N'Gift Box', '/images/gifting/barseem-multifloral.webp'),
    ('barseem-tulsi',       N'Gift Box', '/images/gifting/barseem-tulsi.webp'),
    ('multifloral-tulsi',   N'Gift Box', '/images/gifting/multifloral-tulsi.webp')
) AS v (BundleKey, Name, ImageUrl)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Bundles b WHERE b.BundleKey = v.BundleKey);
GO

/*
    Bundle members, derived from the key itself: 'acacia-tulsi' contains the
    products whose slugs appear in that key. Driving it off the key rather than a
    hand-written list means the two can never drift apart.
*/
INSERT INTO dbo.BundleItems (BundleId, ProductId, Qty)
SELECT b.BundleId, p.ProductId, 1
FROM dbo.Bundles b
JOIN dbo.Products p
  ON '-' + b.BundleKey + '-' LIKE '%-' + p.Slug + '-%'
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.BundleItems bi
    WHERE bi.BundleId = b.BundleId AND bi.ProductId = p.ProductId
);
GO
