/*
    Product analytics — "kitne logon ne product add kiya".

    Answers the questions a Shopify-style product page asks: how many people
    looked at this, how many put it in a cart, how many actually bought it, and
    what share of lookers converted.

    Deliberately anonymous. SessionId is a random per-browser id, not a customer
    id, and nothing here stores a name, email or IP. That keeps a useful funnel
    without turning the events table into a pile of personal data — and it means
    the table can be aggregated and reported on without any privacy review.
*/

CREATE TABLE dbo.ProductEvents
(
    ProductEventId BIGINT IDENTITY(1,1) NOT NULL,

    -- Exactly one of these; a gift box records against the bundle.
    ProductId      INT              NULL,
    BundleId       INT              NULL,

    /*
        view            product page khula
        add_to_cart     cart mein daala
        remove_from_cart cart se hataya
        checkout_start  checkout shuru kiya (is line ke saath)
        purchase        paisa aa gaya
    */
    EventType      VARCHAR(24)      NOT NULL,

    /** Anonymous browser id — "kitne LOG" ginne ke liye, na ki kitni baar */
    SessionId      UNIQUEIDENTIFIER NOT NULL,

    Qty            INT              NULL,
    /** purchase pe order se joda jaata hai, taaki revenue nikal sake */
    OrderId        BIGINT           NULL,

    CreatedAt      DATETIME2(3)     NOT NULL CONSTRAINT DF_ProductEvents_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_ProductEvents PRIMARY KEY CLUSTERED (ProductEventId),
    CONSTRAINT FK_ProductEvents_Products FOREIGN KEY (ProductId)
        REFERENCES dbo.Products (ProductId) ON DELETE CASCADE,
    CONSTRAINT FK_ProductEvents_Bundles FOREIGN KEY (BundleId)
        REFERENCES dbo.Bundles (BundleId) ON DELETE CASCADE,
    CONSTRAINT FK_ProductEvents_Orders FOREIGN KEY (OrderId)
        REFERENCES dbo.Orders (OrderId),
    CONSTRAINT CK_ProductEvents_Type CHECK (EventType IN
        ('view', 'add_to_cart', 'remove_from_cart', 'checkout_start', 'purchase')),
    CONSTRAINT CK_ProductEvents_Target CHECK
        ((ProductId IS NOT NULL AND BundleId IS NULL) OR (ProductId IS NULL AND BundleId IS NOT NULL))
);
GO

/*
    The reporting index. Every admin query is "this product, this event type,
    in this date range", so that is the key order. CreatedAt last and descending
    keeps the common "last 30 days" scan at the front of the range.
*/
CREATE INDEX IX_ProductEvents_Report
    ON dbo.ProductEvents (ProductId, EventType, CreatedAt DESC)
    INCLUDE (SessionId, Qty);
GO

CREATE INDEX IX_ProductEvents_Bundle
    ON dbo.ProductEvents (BundleId, EventType, CreatedAt DESC)
    WHERE BundleId IS NOT NULL;
GO

-- Housekeeping: events pile up fast, so date-only scans need their own index.
CREATE INDEX IX_ProductEvents_CreatedAt ON dbo.ProductEvents (CreatedAt);
GO


/*
    Per-product stock display control.

    "Only 3 available" ka threshold pehle API mein hardcoded 10 tha. Ab admin
    har product ke liye alag rakh sakta hai — mehngi cheez pe 3 pe hi urgency
    dikhani ho, aur sasti pe 20 pe.

    LowStockThreshold pehle se Inventory mein hai (restock alert ke liye). Ab
    wahi display ko bhi chalata hai, taaki do alag number na rakhne padein.
*/
ALTER TABLE dbo.Inventory
    ADD ShowStockCountBelow INT NULL;
GO

/*
    NULL = LowStockThreshold hi use karo. Alag number chahiye to yahan bhar do.
    Seed: abhi tak ka behaviour (10) preserve kar rahe hain taaki cutover pe
    site pe kuch badla hua na lage.
*/
UPDATE dbo.Inventory SET ShowStockCountBelow = 10 WHERE ShowStockCountBelow IS NULL;
GO

-- Product ko admin list mein dhoondhna aasan ho
CREATE INDEX IX_Products_Name ON dbo.Products (Name);
GO

INSERT INTO dbo.Settings ([Key], [Value], Description)
SELECT v.[Key], v.[Value], v.Description
FROM (VALUES
    ('analytics.enabled', 'true',
     N'Storefront se product events lena. false karo to tracking band ho jaayegi.'),
    ('analytics.retention_days', '400',
     N'Itne din purane events hata diye jaate hain. 400 = saal bhar ki tulna ke liye kaafi.')
) AS v ([Key], [Value], Description)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings s WHERE s.[Key] = v.[Key]);
GO
