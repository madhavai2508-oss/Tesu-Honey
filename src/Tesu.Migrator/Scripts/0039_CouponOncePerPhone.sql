/*
    Coupons: "once per phone number".

      OncePerPhone  1 = each phone number can use this code on one order only, whatever
                    email address is typed. Default 0, so every existing coupon behaves
                    exactly as before until someone ticks the box in the admin portal.

    The number is the one on the order (dbo.Orders.Phone, always stored as 10 digits), so
    orders placed before this column existed count too.

    Run this BEFORE the API version that reads the column goes live. The version without
    it is unaffected by the column being there. Safe to run twice.

    To undo:  ALTER TABLE dbo.Coupons DROP CONSTRAINT DF_Coupons_OncePerPhone;
              ALTER TABLE dbo.Coupons DROP COLUMN OncePerPhone;
*/
IF COL_LENGTH('dbo.Coupons', 'OncePerPhone') IS NULL
    ALTER TABLE dbo.Coupons ADD
        OncePerPhone BIT NOT NULL CONSTRAINT DF_Coupons_OncePerPhone DEFAULT 0;
GO
