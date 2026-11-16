/*
    Catalog: products, their images, and gift-box bundles.

    Mirrors the shape the storefront already uses in src/content/products.ts so the
    existing pages keep working, but adds the things a code constant cannot carry:
    GST fields, audit timestamps and admin-editable availability.
*/

CREATE TABLE dbo.Products
(
    ProductId         INT IDENTITY(1,1) NOT NULL,
    Slug              VARCHAR(80)      NOT NULL,   -- URL segment, never change after launch
    Name              NVARCHAR(160)    NOT NULL,   -- 'Tulsi Honey'
    ShortName         NVARCHAR(80)     NOT NULL,   -- 'Tulsi', used on gift-box tags
    ShortDescription  NVARCHAR(400)    NULL,
    DescriptionJson   NVARCHAR(MAX)    NULL,       -- JSON array of paragraphs
    Size              NVARCHAR(40)     NULL,       -- '250 g'

    -- Price is GST-INCLUSIVE, the number shown on the storefront.
    -- The taxable value and tax are derived at order time, never stored here.
    UnitPrice         DECIMAL(10,2)    NOT NULL,
    CompareAtPrice    DECIMAL(10,2)    NULL,       -- struck-through "was" price

    -- GST. HSN 0409 is natural honey; pre-packaged and labelled attracts 5%.
    HsnCode           VARCHAR(8)       NOT NULL CONSTRAINT DF_Products_Hsn DEFAULT '0409',
    GstRatePercent    DECIMAL(5,2)     NOT NULL CONSTRAINT DF_Products_Gst DEFAULT 5.00,

    IsActive          BIT              NOT NULL CONSTRAINT DF_Products_IsActive DEFAULT 1,
    SortOrder         INT              NOT NULL CONSTRAINT DF_Products_SortOrder DEFAULT 0,

    SeoTitle          NVARCHAR(200)    NULL,
    SeoDescription    NVARCHAR(400)    NULL,

    CreatedAt         DATETIME2(3)     NOT NULL CONSTRAINT DF_Products_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt         DATETIME2(3)     NOT NULL CONSTRAINT DF_Products_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Products PRIMARY KEY CLUSTERED (ProductId),
    CONSTRAINT UQ_Products_Slug UNIQUE (Slug),
    CONSTRAINT CK_Products_UnitPrice CHECK (UnitPrice >= 0),
    CONSTRAINT CK_Products_GstRate CHECK (GstRatePercent >= 0 AND GstRatePercent <= 100)
);
GO

CREATE INDEX IX_Products_Active_Sort ON dbo.Products (IsActive, SortOrder) INCLUDE (Slug, Name, UnitPrice);
GO

/*
    Product images.

    Role preserves the storefront's box-to-bottle reveal: 'box' shows first,
    'bottle' appears on hover (desktop) or scroll (mobile).
*/
CREATE TABLE dbo.ProductImages
(
    ProductImageId  INT IDENTITY(1,1) NOT NULL,
    ProductId       INT             NOT NULL,
    Role            VARCHAR(16)     NOT NULL,   -- 'box' | 'bottle' | 'gallery'
    Url             NVARCHAR(500)   NOT NULL,
    AltText         NVARCHAR(300)   NULL,
    SortOrder       INT             NOT NULL CONSTRAINT DF_ProductImages_SortOrder DEFAULT 0,
    CreatedAt       DATETIME2(3)    NOT NULL CONSTRAINT DF_ProductImages_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_ProductImages PRIMARY KEY CLUSTERED (ProductImageId),
    CONSTRAINT FK_ProductImages_Products FOREIGN KEY (ProductId)
        REFERENCES dbo.Products (ProductId) ON DELETE CASCADE,
    CONSTRAINT CK_ProductImages_Role CHECK (Role IN ('box', 'bottle', 'gallery'))
);
GO

CREATE INDEX IX_ProductImages_Product ON dbo.ProductImages (ProductId, SortOrder);
GO

/*
    Gift boxes.

    Today a gift box is any two flavours, priced as the sum of its parts, with a
    combo photo resolved from the sorted slugs. Modelling it as a real bundle means
    admin can later fix a bundle price or run a combo discount without a code change.

    PricingMode:
      'SumOfParts' - current behaviour, total follows the member products
      'Fixed'      - FixedPrice is charged regardless of member prices
*/
CREATE TABLE dbo.Bundles
(
    BundleId        INT IDENTITY(1,1) NOT NULL,
    BundleKey       VARCHAR(160)   NOT NULL,   -- sorted slugs joined by '-', e.g. 'acacia-tulsi'
    Name            NVARCHAR(160)  NOT NULL CONSTRAINT DF_Bundles_Name DEFAULT N'Gift Box',
    ImageUrl        NVARCHAR(500)  NULL,
    PricingMode     VARCHAR(16)    NOT NULL CONSTRAINT DF_Bundles_PricingMode DEFAULT 'SumOfParts',
    FixedPrice      DECIMAL(10,2)  NULL,       -- GST-inclusive, only when PricingMode = 'Fixed'
    DiscountPercent DECIMAL(5,2)   NOT NULL CONSTRAINT DF_Bundles_Discount DEFAULT 0,
    IsActive        BIT            NOT NULL CONSTRAINT DF_Bundles_IsActive DEFAULT 1,
    CreatedAt       DATETIME2(3)   NOT NULL CONSTRAINT DF_Bundles_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt       DATETIME2(3)   NOT NULL CONSTRAINT DF_Bundles_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Bundles PRIMARY KEY CLUSTERED (BundleId),
    CONSTRAINT UQ_Bundles_Key UNIQUE (BundleKey),
    CONSTRAINT CK_Bundles_PricingMode CHECK (PricingMode IN ('SumOfParts', 'Fixed')),
    CONSTRAINT CK_Bundles_FixedPrice CHECK (PricingMode <> 'Fixed' OR FixedPrice IS NOT NULL)
);
GO

CREATE TABLE dbo.BundleItems
(
    BundleItemId  INT IDENTITY(1,1) NOT NULL,
    BundleId      INT NOT NULL,
    ProductId     INT NOT NULL,
    Qty           INT NOT NULL CONSTRAINT DF_BundleItems_Qty DEFAULT 1,

    CONSTRAINT PK_BundleItems PRIMARY KEY CLUSTERED (BundleItemId),
    CONSTRAINT FK_BundleItems_Bundles FOREIGN KEY (BundleId)
        REFERENCES dbo.Bundles (BundleId) ON DELETE CASCADE,
    CONSTRAINT FK_BundleItems_Products FOREIGN KEY (ProductId)
        REFERENCES dbo.Products (ProductId),
    CONSTRAINT UQ_BundleItems UNIQUE (BundleId, ProductId),
    CONSTRAINT CK_BundleItems_Qty CHECK (Qty > 0)
);
GO
