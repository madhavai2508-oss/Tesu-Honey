/*
    Offer band: 15% to 60% off (it was 30% to 60%, a flat 35%) -- today a flat 15%.

    The selling price is exactly what the customer pays and does NOT change.
    Only the struck-through price (CompareAtPrice) comes down, so the "% off"
    badge reads 15% instead of 35%:

        size     selling   struck-through   badge
        125 g    150       177              15% off   (15.25%)
        225 g    260       306              15% off   (15.03%)
        400 g    390       459              15% off   (15.03%)

    It is worked out from each product's CURRENT selling price, rounded UP to
    the next whole rupee, so a price edited since 0030 still lands on the band
    and the "% off" badge (which rounds to the nearest whole number) shows 15.
    A product with no struck-through price shows no offer and is left alone.

    The database band moves with it: the old check (floor 30%) would refuse the
    new prices, so it is dropped and put back with a 15% floor. OfferRule.cs
    (the admin API's check) was moved to 15% in the same change.
*/

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = N'CK_Products_OfferBand')
    ALTER TABLE dbo.Products DROP CONSTRAINT CK_Products_OfferBand;
GO

UPDATE dbo.Products
SET    CompareAtPrice = CEILING(UnitPrice * 100.0 / 85.0),
       UpdatedAt      = SYSUTCDATETIME()
WHERE  CompareAtPrice IS NOT NULL;
GO

ALTER TABLE dbo.Products WITH CHECK
    ADD CONSTRAINT CK_Products_OfferBand
    CHECK (CompareAtPrice IS NULL
           OR (UnitPrice <= CompareAtPrice * 0.85 AND UnitPrice >= CompareAtPrice * 0.40));
GO
