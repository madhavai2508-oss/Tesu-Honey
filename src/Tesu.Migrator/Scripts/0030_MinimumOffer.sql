/*
    Offer band: always 30% to 60% off -- today a flat 35%.

    The selling price is exactly what the customer pays and stays as given.
    The struck-through price (CompareAtPrice) is set so the "% off" badge
    lands inside the band -- the earlier 200 / 300 / 450 showed only 25%, 16%
    and 22%.

        size     selling   struck-through   badge
        125 g    150       230              35% off   (34.8%)
        225 g    260       400              35% off
        400 g    390       600              35% off

    Struck-through prices chosen by the business. The card rounds the
    percentage to the nearest whole number (PriceTag.tsx).
*/

UPDATE dbo.Products
SET    UnitPrice      = CASE Size WHEN N'125 g' THEN 150.00 WHEN N'225 g' THEN 260.00 WHEN N'400 g' THEN 390.00 END,
       CompareAtPrice = CASE Size WHEN N'125 g' THEN 230.00 WHEN N'225 g' THEN 400.00 WHEN N'400 g' THEN 600.00 END,
       UpdatedAt      = SYSUTCDATETIME()
WHERE  Slug IN ('tulsi', 'acacia', 'multifloral', 'barseem',
                'tulsi-125g', 'acacia-125g', 'multifloral-125g', 'barseem-125g',
                'tulsi-225g', 'acacia-225g', 'multifloral-225g', 'barseem-225g')
  AND  Size IN (N'125 g', N'225 g', N'400 g');
GO

/*
    The band, enforced by the database itself so no path -- admin portal,
    script or hand-run UPDATE -- can save an offer outside it. The admin API
    checks the same thing first (OfferRule) and explains the allowed range.
*/
ALTER TABLE dbo.Products WITH CHECK
    ADD CONSTRAINT CK_Products_OfferBand
    CHECK (CompareAtPrice IS NULL
           OR (UnitPrice <= CompareAtPrice * 0.70 AND UnitPrice >= CompareAtPrice * 0.40));
GO
