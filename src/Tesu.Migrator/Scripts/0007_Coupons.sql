/*
    Discount coupons.

    Defined before Orders because an order carries a foreign key to the coupon it
    used. Amounts are GST-inclusive, matching how prices are quoted on the site.
*/

CREATE TABLE dbo.Coupons
(
    CouponId          INT IDENTITY(1,1) NOT NULL,
    Code              VARCHAR(40)    NOT NULL,   -- stored uppercase; compared case-insensitively
    Description       NVARCHAR(300)  NULL,

    DiscountType      VARCHAR(16)    NOT NULL,   -- 'Percent' | 'Flat' | 'FreeShipping'
    DiscountValue     DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Coupons_Value DEFAULT 0,
    MaxDiscountAmount DECIMAL(10,2)  NULL,       -- caps a percentage discount
    MinOrderValue     DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Coupons_MinOrder DEFAULT 0,

    -- NULL = unlimited
    MaxRedemptions        INT        NULL,
    MaxPerCustomer        INT        NULL,
    RedemptionCount       INT        NOT NULL CONSTRAINT DF_Coupons_Redeemed DEFAULT 0,

    StartsAt          DATETIME2(3)   NULL,
    EndsAt            DATETIME2(3)   NULL,
    IsActive          BIT            NOT NULL CONSTRAINT DF_Coupons_IsActive DEFAULT 1,

    CreatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_Coupons_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_Coupons_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Coupons PRIMARY KEY CLUSTERED (CouponId),
    CONSTRAINT UQ_Coupons_Code UNIQUE (Code),
    CONSTRAINT CK_Coupons_Type CHECK (DiscountType IN ('Percent', 'Flat', 'FreeShipping')),
    CONSTRAINT CK_Coupons_Value CHECK (DiscountValue >= 0),
    CONSTRAINT CK_Coupons_Percent CHECK (DiscountType <> 'Percent' OR DiscountValue <= 100),
    CONSTRAINT CK_Coupons_Window CHECK (EndsAt IS NULL OR StartsAt IS NULL OR EndsAt > StartsAt)
);
GO

/*
    Restricts a coupon to specific products. No rows = applies to the whole cart.
*/
CREATE TABLE dbo.CouponProducts
(
    CouponProductId INT IDENTITY(1,1) NOT NULL,
    CouponId        INT NOT NULL,
    ProductId       INT NOT NULL,

    CONSTRAINT PK_CouponProducts PRIMARY KEY CLUSTERED (CouponProductId),
    CONSTRAINT FK_CouponProducts_Coupons FOREIGN KEY (CouponId)
        REFERENCES dbo.Coupons (CouponId) ON DELETE CASCADE,
    CONSTRAINT FK_CouponProducts_Products FOREIGN KEY (ProductId)
        REFERENCES dbo.Products (ProductId) ON DELETE CASCADE,
    CONSTRAINT UQ_CouponProducts UNIQUE (CouponId, ProductId)
);
GO
