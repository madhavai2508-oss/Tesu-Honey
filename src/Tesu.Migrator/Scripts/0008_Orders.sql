/*
    Orders.

    Two rules drive this table.

    1. SNAPSHOT EVERYTHING. Product names, prices, tax rates and the delivery
       address are copied onto the order at purchase time. Nothing here joins back
       to the live catalog for display, so changing a price tomorrow cannot rewrite
       what an invoice from yesterday says.

    2. PRICES ARE GST-INCLUSIVE. UnitPrice is the number the customer saw on the
       site. TaxableValue and the CGST/SGST/IGST split are back-calculated from it
       (price / (1 + rate/100)), not added on top.
*/

CREATE TABLE dbo.Orders
(
    OrderId          BIGINT IDENTITY(1,1) NOT NULL,
    PublicId         UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Orders_PublicId DEFAULT NEWID(),
    -- Human-facing, gapless per financial year: TESU-25-26-0001
    OrderNumber      VARCHAR(32)    NOT NULL,
    CustomerId       BIGINT         NULL,       -- NULL = guest checkout
    Status           VARCHAR(20)    NOT NULL CONSTRAINT DF_Orders_Status DEFAULT 'PendingPayment',

    -- ---- Contact snapshot -------------------------------------------------
    CustomerName     NVARCHAR(120)  NOT NULL,
    Email            NVARCHAR(256)  NOT NULL,
    Phone            VARCHAR(20)    NOT NULL,

    -- ---- Delivery address snapshot ----------------------------------------
    ShipAddressLine  NVARCHAR(400)  NOT NULL,
    ShipCity         NVARCHAR(120)  NOT NULL,
    ShipStateCode    CHAR(2)        NOT NULL,
    ShipPincode      CHAR(6)        NOT NULL,

    -- ---- Money (INR, all GST-inclusive except where named otherwise) -------
    ItemsSubtotal    DECIMAL(10,2)  NOT NULL,   -- sum of line totals, incl. GST
    ShippingCharge   DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Orders_Shipping DEFAULT 0,
    DiscountAmount   DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Orders_Discount DEFAULT 0,
    GrandTotal       DECIMAL(10,2)  NOT NULL,   -- what Razorpay is asked to collect

    -- ---- GST breakup ------------------------------------------------------
    /*
        Seller state is Madhya Pradesh (Indore). Ship-to MP -> CGST + SGST,
        anywhere else -> IGST. IsInterState is stored rather than derived so the
        invoice can be reprinted years later even if the seller address changes.
    */
    PlaceOfSupplyCode CHAR(2)       NOT NULL,
    IsInterState      BIT           NOT NULL,
    TaxableValue      DECIMAL(10,2) NOT NULL,   -- grand total minus tax
    CgstAmount        DECIMAL(10,2) NOT NULL CONSTRAINT DF_Orders_Cgst DEFAULT 0,
    SgstAmount        DECIMAL(10,2) NOT NULL CONSTRAINT DF_Orders_Sgst DEFAULT 0,
    IgstAmount        DECIMAL(10,2) NOT NULL CONSTRAINT DF_Orders_Igst DEFAULT 0,
    TotalTaxAmount    DECIMAL(10,2) NOT NULL CONSTRAINT DF_Orders_Tax DEFAULT 0,

    -- ---- Discount ---------------------------------------------------------
    CouponId         INT            NULL,
    CouponCode       VARCHAR(40)    NULL,       -- snapshot; survives coupon deletion

    -- ---- Lifecycle --------------------------------------------------------
    PlacedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_Orders_PlacedAt DEFAULT SYSUTCDATETIME(),
    PaidAt           DATETIME2(3)   NULL,
    CancelledAt      DATETIME2(3)   NULL,
    CancelReason     NVARCHAR(400)  NULL,
    AdminNotes       NVARCHAR(MAX)  NULL,

    CreatedAt        DATETIME2(3)   NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt        DATETIME2(3)   NOT NULL CONSTRAINT DF_Orders_UpdatedAt DEFAULT SYSUTCDATETIME(),
    RowVersion       ROWVERSION     NOT NULL,   -- optimistic concurrency for admin edits

    CONSTRAINT PK_Orders PRIMARY KEY CLUSTERED (OrderId),
    CONSTRAINT UQ_Orders_Number UNIQUE (OrderNumber),
    CONSTRAINT UQ_Orders_PublicId UNIQUE (PublicId),
    CONSTRAINT FK_Orders_Customers FOREIGN KEY (CustomerId) REFERENCES dbo.Customers (CustomerId),
    CONSTRAINT FK_Orders_Coupons FOREIGN KEY (CouponId) REFERENCES dbo.Coupons (CouponId),
    CONSTRAINT FK_Orders_States FOREIGN KEY (ShipStateCode) REFERENCES dbo.States (StateCode),
    CONSTRAINT CK_Orders_Status CHECK (Status IN
        ('PendingPayment', 'PaymentFailed', 'Paid', 'Processing', 'Packed',
         'Shipped', 'Delivered', 'Cancelled', 'Returned', 'Refunded')),
    CONSTRAINT CK_Orders_Totals CHECK (GrandTotal >= 0 AND ItemsSubtotal >= 0),
    -- Exactly one tax regime applies: intra-state uses CGST+SGST, inter-state uses IGST.
    CONSTRAINT CK_Orders_TaxRegime CHECK
        ((IsInterState = 1 AND CgstAmount = 0 AND SgstAmount = 0)
      OR (IsInterState = 0 AND IgstAmount = 0))
);
GO

CREATE INDEX IX_Orders_Status_Placed ON dbo.Orders (Status, PlacedAt DESC);
CREATE INDEX IX_Orders_Customer ON dbo.Orders (CustomerId, PlacedAt DESC) WHERE CustomerId IS NOT NULL;
CREATE INDEX IX_Orders_Email ON dbo.Orders (Email);
CREATE INDEX IX_Orders_Phone ON dbo.Orders (Phone);
CREATE INDEX IX_Orders_PlacedAt ON dbo.Orders (PlacedAt DESC);
GO

/*
    Order lines.

    ProductId / BundleId stay as soft references for reporting ("units of Tulsi
    sold"), but every display and invoice field is snapshotted alongside so the
    line renders correctly even if the product is later deleted.

    BundleContentsJson records which flavours were in a gift box at the time,
    e.g. [{"slug":"tulsi","name":"Tulsi Honey","qty":1}, ...].
*/
CREATE TABLE dbo.OrderLines
(
    OrderLineId       BIGINT IDENTITY(1,1) NOT NULL,
    OrderId           BIGINT         NOT NULL,

    ProductId         INT            NULL,
    BundleId          INT            NULL,

    -- Snapshot of what was bought
    LineType          VARCHAR(12)    NOT NULL,   -- 'Product' | 'Bundle'
    Sku               VARCHAR(80)    NULL,       -- product slug or bundle key
    ProductName       NVARCHAR(200)  NOT NULL,   -- 'Tulsi Honey' / 'Gift Box (Tulsi + Acacia)'
    Size              NVARCHAR(40)   NULL,
    ImageUrl          NVARCHAR(500)  NULL,
    BundleContentsJson NVARCHAR(MAX) NULL,

    Qty               INT            NOT NULL,
    UnitPrice         DECIMAL(10,2)  NOT NULL,   -- GST-inclusive, per unit
    LineTotal         DECIMAL(10,2)  NOT NULL,   -- UnitPrice * Qty, GST-inclusive
    LineDiscount      DECIMAL(10,2)  NOT NULL CONSTRAINT DF_OrderLines_Discount DEFAULT 0,

    -- Per-line GST, required on the invoice when rates differ across lines
    HsnCode           VARCHAR(8)     NULL,
    GstRatePercent    DECIMAL(5,2)   NOT NULL,
    TaxableValue      DECIMAL(10,2)  NOT NULL,
    CgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_OrderLines_Cgst DEFAULT 0,
    SgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_OrderLines_Sgst DEFAULT 0,
    IgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_OrderLines_Igst DEFAULT 0,

    CONSTRAINT PK_OrderLines PRIMARY KEY CLUSTERED (OrderLineId),
    CONSTRAINT FK_OrderLines_Orders FOREIGN KEY (OrderId)
        REFERENCES dbo.Orders (OrderId) ON DELETE CASCADE,
    CONSTRAINT FK_OrderLines_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products (ProductId),
    CONSTRAINT FK_OrderLines_Bundles FOREIGN KEY (BundleId) REFERENCES dbo.Bundles (BundleId),
    CONSTRAINT CK_OrderLines_Qty CHECK (Qty > 0),
    CONSTRAINT CK_OrderLines_Type CHECK (LineType IN ('Product', 'Bundle'))
);
GO

CREATE INDEX IX_OrderLines_Order ON dbo.OrderLines (OrderId);
CREATE INDEX IX_OrderLines_Product ON dbo.OrderLines (ProductId) WHERE ProductId IS NOT NULL;
GO

/*
    Status timeline. One row per transition, so admin can see exactly who moved an
    order to Shipped and when, and the customer-facing tracking page has a history
    to render.
*/
CREATE TABLE dbo.OrderStatusHistory
(
    OrderStatusHistoryId BIGINT IDENTITY(1,1) NOT NULL,
    OrderId       BIGINT         NOT NULL,
    FromStatus    VARCHAR(20)    NULL,       -- NULL on the first row
    ToStatus      VARCHAR(20)    NOT NULL,
    Note          NVARCHAR(400)  NULL,
    ChangedBy     NVARCHAR(256)  NOT NULL CONSTRAINT DF_OrderHist_By DEFAULT N'system',
    CreatedAt     DATETIME2(3)   NOT NULL CONSTRAINT DF_OrderHist_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_OrderStatusHistory PRIMARY KEY CLUSTERED (OrderStatusHistoryId),
    CONSTRAINT FK_OrderStatusHistory_Orders FOREIGN KEY (OrderId)
        REFERENCES dbo.Orders (OrderId) ON DELETE CASCADE
);
GO

CREATE INDEX IX_OrderStatusHistory_Order ON dbo.OrderStatusHistory (OrderId, CreatedAt DESC);
GO

/*
    Coupon redemptions -- one row per successful use, which is what enforces
    MaxPerCustomer and gives per-coupon performance reporting.
*/
CREATE TABLE dbo.CouponRedemptions
(
    CouponRedemptionId BIGINT IDENTITY(1,1) NOT NULL,
    CouponId       INT            NOT NULL,
    OrderId        BIGINT         NOT NULL,
    CustomerId     BIGINT         NULL,
    Email          NVARCHAR(256)  NULL,       -- tracks guest reuse, where CustomerId is NULL
    DiscountAmount DECIMAL(10,2)  NOT NULL,
    CreatedAt      DATETIME2(3)   NOT NULL CONSTRAINT DF_CouponRedeem_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_CouponRedemptions PRIMARY KEY CLUSTERED (CouponRedemptionId),
    CONSTRAINT FK_CouponRedemptions_Coupons FOREIGN KEY (CouponId) REFERENCES dbo.Coupons (CouponId),
    CONSTRAINT FK_CouponRedemptions_Orders FOREIGN KEY (OrderId)
        REFERENCES dbo.Orders (OrderId) ON DELETE CASCADE,
    CONSTRAINT FK_CouponRedemptions_Customers FOREIGN KEY (CustomerId) REFERENCES dbo.Customers (CustomerId),
    CONSTRAINT UQ_CouponRedemptions_Order UNIQUE (CouponId, OrderId)
);
GO

CREATE INDEX IX_CouponRedemptions_Coupon ON dbo.CouponRedemptions (CouponId);
GO

-- Deferred from 0003: inventory movements can now point at the order that caused them.
ALTER TABLE dbo.InventoryMovements
    ADD CONSTRAINT FK_InventoryMovements_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders (OrderId);
GO
