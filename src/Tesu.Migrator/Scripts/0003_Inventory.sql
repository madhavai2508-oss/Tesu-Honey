/*
    Inventory.

    The storefront currently hardcodes inStock = true for every product, so it can
    oversell without limit. This gives each product a real stock position plus a
    full ledger of every movement, so "where did those 12 jars go" is answerable.

    OnHand      - physical jars in the warehouse
    Reserved    - held for carts that are mid-checkout, not yet paid
    Available   - computed: what a new customer can actually buy
*/

CREATE TABLE dbo.Inventory
(
    ProductId          INT           NOT NULL,
    OnHand             INT           NOT NULL CONSTRAINT DF_Inventory_OnHand DEFAULT 0,
    Reserved           INT           NOT NULL CONSTRAINT DF_Inventory_Reserved DEFAULT 0,
    Available          AS (OnHand - Reserved) PERSISTED,
    LowStockThreshold  INT           NOT NULL CONSTRAINT DF_Inventory_LowStock DEFAULT 5,
    /*
        When 0, the product shows "Sold out" and cannot be added to a cart.
        Set 1 to keep selling into negative stock (made-to-order / next harvest).
    */
    AllowBackorder     BIT           NOT NULL CONSTRAINT DF_Inventory_Backorder DEFAULT 0,
    UpdatedAt          DATETIME2(3)  NOT NULL CONSTRAINT DF_Inventory_UpdatedAt DEFAULT SYSUTCDATETIME(),
    RowVersion         ROWVERSION    NOT NULL,

    CONSTRAINT PK_Inventory PRIMARY KEY CLUSTERED (ProductId),
    CONSTRAINT FK_Inventory_Products FOREIGN KEY (ProductId)
        REFERENCES dbo.Products (ProductId) ON DELETE CASCADE,
    CONSTRAINT CK_Inventory_Reserved CHECK (Reserved >= 0)
);
GO

/*
    Append-only stock ledger. Every change to Inventory writes a row here with the
    reason and the actor, so admin can reconcile physical counts against the system.

    Reason: 'Restock' | 'Reserve' | 'ReleaseReservation' | 'Sale' | 'Cancel'
          | 'Return' | 'Adjustment' | 'Damage'
*/
CREATE TABLE dbo.InventoryMovements
(
    MovementId    BIGINT IDENTITY(1,1) NOT NULL,
    ProductId     INT            NOT NULL,
    QtyDelta      INT            NOT NULL,   -- signed: +10 restock, -2 sale
    Reason        VARCHAR(32)    NOT NULL,
    OrderId       BIGINT         NULL,       -- FK added in 0008 once Orders exists
    Note          NVARCHAR(400)  NULL,
    CreatedBy     NVARCHAR(120)  NULL,       -- admin email, or 'system'
    CreatedAt     DATETIME2(3)   NOT NULL CONSTRAINT DF_InvMove_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_InventoryMovements PRIMARY KEY CLUSTERED (MovementId),
    CONSTRAINT FK_InventoryMovements_Products FOREIGN KEY (ProductId)
        REFERENCES dbo.Products (ProductId),
    CONSTRAINT CK_InventoryMovements_Reason CHECK (Reason IN
        ('Restock', 'Reserve', 'ReleaseReservation', 'Sale', 'Cancel', 'Return', 'Adjustment', 'Damage'))
);
GO

CREATE INDEX IX_InventoryMovements_Product ON dbo.InventoryMovements (ProductId, CreatedAt DESC);
GO
