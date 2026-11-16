/*
    Reference data and store settings.

    Everything that is a code constant in the storefront today (shipping flat rate,
    free-shipping threshold, max qty per line) lives in dbo.Settings so it becomes
    editable from the admin portal instead of needing a deploy.
*/

CREATE TABLE dbo.Settings
(
    [Key]        VARCHAR(64)     NOT NULL,
    [Value]      NVARCHAR(1024)  NOT NULL,
    Description  NVARCHAR(400)   NULL,
    UpdatedAt    DATETIME2(3)    NOT NULL CONSTRAINT DF_Settings_UpdatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedBy    NVARCHAR(120)   NULL,
    CONSTRAINT PK_Settings PRIMARY KEY CLUSTERED ([Key])
);
GO

/*
    Indian GST state codes. Drives the place-of-supply decision:
    ship-to state = seller state -> CGST + SGST, otherwise IGST.
*/
CREATE TABLE dbo.States
(
    StateCode  CHAR(2)       NOT NULL,
    Name       NVARCHAR(80)  NOT NULL,
    IsActive   BIT           NOT NULL CONSTRAINT DF_States_IsActive DEFAULT 1,
    CONSTRAINT PK_States PRIMARY KEY CLUSTERED (StateCode)
);
GO

/*
    Gapless sequential numbering for orders, invoices and credit notes.

    GST law requires invoice numbers to be sequential with no gaps, per financial
    year. Allocation is a single atomic UPDATE ... OUTPUT (see NumberSequences
    usage in the repository layer), never a SELECT-then-UPDATE, so two concurrent
    checkouts can never receive the same number.
*/
CREATE TABLE dbo.NumberSequences
(
    SequenceName    VARCHAR(32)  NOT NULL,   -- 'Order' | 'Invoice' | 'CreditNote'
    FinancialYear   CHAR(5)      NOT NULL,   -- '25-26' (April-March)
    NextValue       INT          NOT NULL CONSTRAINT DF_NumberSequences_NextValue DEFAULT 1,
    Prefix          VARCHAR(16)  NOT NULL,
    CONSTRAINT PK_NumberSequences PRIMARY KEY CLUSTERED (SequenceName, FinancialYear)
);
GO
