/*
    Gift boxes: sold out.

    The server only sells and lists ACTIVE boxes, so switching them all off is
    the whole change: the shop shows every box size as "Sold out", the cart
    suggestions stop offering them, and a box already sitting in someone's cart
    is removed with the notice "That gift box combination is no longer
    available" when the cart is next priced, so it cannot reach checkout.

    Single jars are not touched.

    TO PUT THE BOXES BACK ON SALE, run this by hand (everything, or add
    WHERE BundleKey IN (...) for only some combinations):

        UPDATE dbo.Bundles SET IsActive = 1;

    The shop picks the change up within about 5 minutes (catalog cache).
*/

UPDATE dbo.Bundles
SET    IsActive  = 0,
       UpdatedAt = SYSUTCDATETIME()
WHERE  IsActive = 1;
GO
