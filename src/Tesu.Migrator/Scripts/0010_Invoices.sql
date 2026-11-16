/*
    Tax invoices and credit notes.

    Kept separate from Orders because the two have genuinely different lifecycles:
    an order exists from the moment checkout starts, but an invoice may only be
    raised once payment is captured. Allocating the number at payment time -- not
    at order creation -- is what keeps the series gapless when checkouts are
    abandoned.

    Seller details are snapshotted onto every invoice. If the business address or
    GSTIN ever changes, historical invoices must still reprint exactly as issued.
*/

CREATE TABLE dbo.Invoices
(
    InvoiceId         BIGINT IDENTITY(1,1) NOT NULL,
    OrderId           BIGINT         NOT NULL,
    InvoiceNumber     VARCHAR(32)    NOT NULL,   -- TESU/25-26/0001
    FinancialYear     CHAR(5)        NOT NULL,   -- '25-26'
    InvoiceDate       DATE           NOT NULL,

    -- ---- Seller snapshot --------------------------------------------------
    SellerLegalName   NVARCHAR(200)  NOT NULL,
    SellerGstin       VARCHAR(15)    NULL,       -- NULL until registration comes through
    SellerAddress     NVARCHAR(500)  NOT NULL,
    SellerStateCode   CHAR(2)        NOT NULL,

    -- ---- Buyer snapshot ---------------------------------------------------
    BuyerName         NVARCHAR(120)  NOT NULL,
    BuyerAddress      NVARCHAR(500)  NOT NULL,
    BuyerGstin        VARCHAR(15)    NULL,       -- B2B orders only
    PlaceOfSupplyCode CHAR(2)        NOT NULL,

    -- ---- Amounts (copied from the order at issue time) --------------------
    TaxableValue      DECIMAL(10,2)  NOT NULL,
    CgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Invoices_Cgst DEFAULT 0,
    SgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Invoices_Sgst DEFAULT 0,
    IgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_Invoices_Igst DEFAULT 0,
    TotalTaxAmount    DECIMAL(10,2)  NOT NULL,
    GrandTotal        DECIMAL(10,2)  NOT NULL,

    PdfUrl            NVARCHAR(500)  NULL,       -- S3 key once rendered
    CreatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_Invoices_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Invoices PRIMARY KEY CLUSTERED (InvoiceId),
    CONSTRAINT UQ_Invoices_Number UNIQUE (InvoiceNumber),
    -- One invoice per order. A revision is a credit note plus a new invoice, never
    -- an edit -- editing an issued invoice number is not permitted under GST.
    CONSTRAINT UQ_Invoices_Order UNIQUE (OrderId),
    CONSTRAINT FK_Invoices_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders (OrderId)
);
GO

CREATE INDEX IX_Invoices_FinancialYear ON dbo.Invoices (FinancialYear, InvoiceDate);
GO

/*
    Credit notes -- issued when an order is refunded or returned. Has its own
    gapless series, separate from invoices.
*/
CREATE TABLE dbo.CreditNotes
(
    CreditNoteId      BIGINT IDENTITY(1,1) NOT NULL,
    InvoiceId         BIGINT         NOT NULL,
    OrderId           BIGINT         NOT NULL,
    RefundId          BIGINT         NULL,
    CreditNoteNumber  VARCHAR(32)    NOT NULL,   -- TESU/CN/25-26/0001
    FinancialYear     CHAR(5)        NOT NULL,
    IssueDate         DATE           NOT NULL,
    Reason            NVARCHAR(400)  NULL,

    TaxableValue      DECIMAL(10,2)  NOT NULL,
    CgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_CreditNotes_Cgst DEFAULT 0,
    SgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_CreditNotes_Sgst DEFAULT 0,
    IgstAmount        DECIMAL(10,2)  NOT NULL CONSTRAINT DF_CreditNotes_Igst DEFAULT 0,
    TotalAmount       DECIMAL(10,2)  NOT NULL,

    PdfUrl            NVARCHAR(500)  NULL,
    CreatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_CreditNotes_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_CreditNotes PRIMARY KEY CLUSTERED (CreditNoteId),
    CONSTRAINT UQ_CreditNotes_Number UNIQUE (CreditNoteNumber),
    CONSTRAINT FK_CreditNotes_Invoices FOREIGN KEY (InvoiceId) REFERENCES dbo.Invoices (InvoiceId),
    CONSTRAINT FK_CreditNotes_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders (OrderId),
    CONSTRAINT FK_CreditNotes_Refunds FOREIGN KEY (RefundId) REFERENCES dbo.Refunds (RefundId)
);
GO
