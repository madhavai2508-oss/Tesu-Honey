/*
    Server-side cart.

    The storefront keeps its localStorage cart as an optimistic mirror, but the
    server copy is what checkout prices against. That is what makes stock
    reservation and abandoned-cart recovery possible at all.

    A cart is addressed by an opaque CartToken held in a cookie, so guests get one
    without logging in. On OTP login the guest cart merges into the customer's.
*/

CREATE TABLE dbo.Carts
(
    CartId        BIGINT IDENTITY(1,1) NOT NULL,
    CartToken     UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Carts_Token DEFAULT NEWID(),
    CustomerId    BIGINT         NULL,       -- NULL while the shopper is a guest
    Status        VARCHAR(16)    NOT NULL CONSTRAINT DF_Carts_Status DEFAULT 'Active',
    CouponCode    VARCHAR(40)    NULL,

    -- Set when checkout starts and stock is reserved. A background job releases
    -- reservations past this instant so abandoned checkouts free their stock.
    ReservedUntil DATETIME2(3)   NULL,

    CreatedAt     DATETIME2(3)   NOT NULL CONSTRAINT DF_Carts_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt     DATETIME2(3)   NOT NULL CONSTRAINT DF_Carts_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Carts PRIMARY KEY CLUSTERED (CartId),
    CONSTRAINT UQ_Carts_Token UNIQUE (CartToken),
    CONSTRAINT FK_Carts_Customers FOREIGN KEY (CustomerId)
        REFERENCES dbo.Customers (CustomerId),
    CONSTRAINT CK_Carts_Status CHECK (Status IN ('Active', 'CheckedOut', 'Abandoned', 'Merged'))
);
GO

CREATE INDEX IX_Carts_Customer ON dbo.Carts (CustomerId) WHERE CustomerId IS NOT NULL;
CREATE INDEX IX_Carts_Reserved ON dbo.Carts (ReservedUntil) WHERE ReservedUntil IS NOT NULL;
GO

/*
    A cart line is either a single product or a gift-box bundle -- the same two
    shapes the storefront's cart-types.ts already uses.

    Exactly one of ProductId / BundleId is set; the CHECK constraint enforces it
    rather than trusting application code.

    No prices here on purpose. Totals are always recalculated server-side from the
    catalog, so a tampered client cannot buy at its own price. That rule is carried
    over from the existing order.ts and is the one thing that must not regress.
*/
CREATE TABLE dbo.CartLines
(
    CartLineId  BIGINT IDENTITY(1,1) NOT NULL,
    CartId      BIGINT       NOT NULL,
    ProductId   INT          NULL,
    BundleId    INT          NULL,
    Qty         INT          NOT NULL,
    CreatedAt   DATETIME2(3) NOT NULL CONSTRAINT DF_CartLines_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_CartLines PRIMARY KEY CLUSTERED (CartLineId),
    CONSTRAINT FK_CartLines_Carts FOREIGN KEY (CartId)
        REFERENCES dbo.Carts (CartId) ON DELETE CASCADE,
    CONSTRAINT FK_CartLines_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products (ProductId),
    CONSTRAINT FK_CartLines_Bundles FOREIGN KEY (BundleId) REFERENCES dbo.Bundles (BundleId),
    CONSTRAINT CK_CartLines_Qty CHECK (Qty > 0),
    CONSTRAINT CK_CartLines_OneTarget CHECK
        ((ProductId IS NOT NULL AND BundleId IS NULL) OR (ProductId IS NULL AND BundleId IS NOT NULL))
);
GO

CREATE INDEX IX_CartLines_Cart ON dbo.CartLines (CartId);
GO

-- One line per product / per bundle in a cart; quantity changes instead of duplicating.
CREATE UNIQUE INDEX UX_CartLines_Product ON dbo.CartLines (CartId, ProductId) WHERE ProductId IS NOT NULL;
CREATE UNIQUE INDEX UX_CartLines_Bundle  ON dbo.CartLines (CartId, BundleId)  WHERE BundleId IS NOT NULL;
GO
