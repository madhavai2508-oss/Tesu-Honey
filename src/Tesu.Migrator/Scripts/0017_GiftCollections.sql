/*
    Gift Collections -- gift boxes of 1, 3 and 4 jars.

    0014_SeedCatalog seeded only the SIX two-jar combinations. The storefront
    now sells four pack sizes (1, 2, 3 and 4 jars), so the remaining nine
    combinations are added here:

        1 jar   4 combos   acacia / barseem / multifloral / tulsi
        2 jars  6 combos   already seeded by 0014 -- untouched
        3 jars  4 combos
        4 jars  1 combo    all four, the "Choose All" pack

    That is every distinct combination of four flavours: C(4,1)+C(4,2)+
    C(4,3)+C(4,4) = 15. A jar never repeats inside a box, so this list is
    complete and will not grow unless a fifth flavour is added.

    BundleKey is the sorted-slug key the storefront generates in
    `lib/cart-types.ts` (comboKey), so whichever order the customer picks
    the flavours in, it resolves to the same bundle.

    PricingMode 'SumOfParts' matches the existing boxes: a box of three
    600-rupee jars costs 1800. Switch any row to 'Fixed' from the admin
    panel to run a combo offer -- no code change needed.

    Idempotent: safe to re-run, inserts only what is missing.
*/

INSERT INTO dbo.Bundles (BundleKey, Name, ImageUrl, PricingMode)
SELECT v.BundleKey, v.Name, v.ImageUrl, 'SumOfParts'
FROM (VALUES
    -- 1 jar
    ('acacia',                          N'Gift Box - 1 Jar',  '/images/art/gift-set.webp'),
    ('barseem',                         N'Gift Box - 1 Jar',  '/images/art/gift-set.webp'),
    ('multifloral',                     N'Gift Box - 1 Jar',  '/images/art/gift-set.webp'),
    ('tulsi',                           N'Gift Box - 1 Jar',  '/images/art/gift-set.webp'),
    -- 3 jars
    ('acacia-barseem-multifloral',      N'Gift Box - 3 Jars', '/images/art/gift-set.webp'),
    ('acacia-barseem-tulsi',            N'Gift Box - 3 Jars', '/images/art/gift-set.webp'),
    ('acacia-multifloral-tulsi',        N'Gift Box - 3 Jars', '/images/art/gift-set.webp'),
    ('barseem-multifloral-tulsi',       N'Gift Box - 3 Jars', '/images/art/gift-set.webp'),
    -- 4 jars
    ('acacia-barseem-multifloral-tulsi',N'Gift Box - 4 Jars', '/images/art/gift-set.webp')
) AS v (BundleKey, Name, ImageUrl)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Bundles b WHERE b.BundleKey = v.BundleKey);
GO

/*
    The six original boxes are all named plain 'Gift Box'. Now that the cart
    can hold four different pack sizes, that name no longer tells the
    customer which box they are looking at, so give them the same
    size-suffixed name as the new rows.

    Only the display name changes -- keys, pricing and members are untouched.
*/
UPDATE dbo.Bundles
SET    Name      = N'Gift Box - 2 Jars',
       UpdatedAt = SYSUTCDATETIME()
WHERE  BundleKey IN (
           'acacia-barseem', 'acacia-multifloral', 'acacia-tulsi',
           'barseem-multifloral', 'barseem-tulsi', 'multifloral-tulsi'
       )
  AND  Name <> N'Gift Box - 2 Jars';
GO

/*
    Bundle members, derived from the key itself: 'acacia-tulsi' contains the
    products whose slugs appear in that key. Same statement as 0014 -- it
    picks up the nine new bundles and skips everything already linked.

    The dashes around both sides matter: '-acacia-tulsi-' LIKE '%-acacia-%'
    matches whole slugs only, so a slug can never match part of another.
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
