/*
    Coupon admin: two switches on a coupon.

      FirstOrderOnly  the code works only for a customer with no earlier order.
      IsListed        the code is offered to shoppers at checkout. A code that is not
                      listed still works when typed in. Existing coupons stay unlisted,
                      so applying this migration changes nothing a shopper can see and
                      leaks no private code.

    Both default to 0, so every existing coupon behaves exactly as before.
*/

ALTER TABLE dbo.Coupons ADD
    FirstOrderOnly BIT NOT NULL CONSTRAINT DF_Coupons_FirstOrderOnly DEFAULT 0,
    IsListed       BIT NOT NULL CONSTRAINT DF_Coupons_IsListed DEFAULT 0;
GO
