/*
    Payments, refunds and the raw webhook ledger.

    The storefront today confirms a payment only from the browser callback. If the
    customer closes the tab between paying and that callback firing, the order is
    lost everywhere except inside Razorpay. Two things here fix that:

      - Payments rows are created BEFORE the customer is sent to Razorpay, so a
        started payment always has a record.
      - WebhookEvents receives Razorpay's server-to-server notification, which
        arrives regardless of what the browser did. Whichever of the two paths
        lands first confirms the order; the other becomes a no-op.
*/

CREATE TABLE dbo.Payments
(
    PaymentId          BIGINT IDENTITY(1,1) NOT NULL,
    OrderId            BIGINT         NOT NULL,

    Provider           VARCHAR(24)    NOT NULL CONSTRAINT DF_Payments_Provider DEFAULT 'Razorpay',
    -- Razorpay's order id (order_xxx). Created before redirecting to checkout.
    ProviderOrderId    VARCHAR(64)    NOT NULL,
    -- Razorpay's payment id (pay_xxx). NULL until the customer actually pays.
    ProviderPaymentId  VARCHAR(64)    NULL,
    ProviderSignature  VARCHAR(256)   NULL,

    Status             VARCHAR(16)    NOT NULL CONSTRAINT DF_Payments_Status DEFAULT 'Created',
    Method             VARCHAR(24)    NULL,       -- 'upi' | 'card' | 'netbanking' | 'wallet'
    AmountInPaise      BIGINT         NOT NULL,   -- Razorpay's unit; rupees * 100
    Currency           CHAR(3)        NOT NULL CONSTRAINT DF_Payments_Currency DEFAULT 'INR',

    FailureReason      NVARCHAR(400)  NULL,
    -- Full provider response, kept for disputes and reconciliation
    ProviderPayloadJson NVARCHAR(MAX) NULL,

    AuthorizedAt       DATETIME2(3)   NULL,
    CapturedAt         DATETIME2(3)   NULL,
    FailedAt           DATETIME2(3)   NULL,
    CreatedAt          DATETIME2(3)   NOT NULL CONSTRAINT DF_Payments_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt          DATETIME2(3)   NOT NULL CONSTRAINT DF_Payments_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Payments PRIMARY KEY CLUSTERED (PaymentId),
    CONSTRAINT FK_Payments_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders (OrderId),
    CONSTRAINT CK_Payments_Status CHECK (Status IN
        ('Created', 'Authorized', 'Captured', 'Failed', 'Refunded', 'PartiallyRefunded')),
    CONSTRAINT CK_Payments_Amount CHECK (AmountInPaise > 0)
);
GO

CREATE UNIQUE INDEX UX_Payments_ProviderOrderId ON dbo.Payments (ProviderOrderId);
-- Filtered unique: a captured payment id must appear exactly once, but many rows
-- legitimately sit at NULL while awaiting payment.
CREATE UNIQUE INDEX UX_Payments_ProviderPaymentId ON dbo.Payments (ProviderPaymentId)
    WHERE ProviderPaymentId IS NOT NULL;
CREATE INDEX IX_Payments_Order ON dbo.Payments (OrderId);
CREATE INDEX IX_Payments_Status ON dbo.Payments (Status, CreatedAt DESC);
GO

CREATE TABLE dbo.Refunds
(
    RefundId          BIGINT IDENTITY(1,1) NOT NULL,
    PaymentId         BIGINT         NOT NULL,
    OrderId           BIGINT         NOT NULL,
    ProviderRefundId  VARCHAR(64)    NULL,       -- rfnd_xxx
    AmountInPaise     BIGINT         NOT NULL,
    Status            VARCHAR(16)    NOT NULL CONSTRAINT DF_Refunds_Status DEFAULT 'Pending',
    Reason            NVARCHAR(400)  NULL,
    -- GST requires a credit note for a refund, not just a money movement.
    CreditNoteNumber  VARCHAR(32)    NULL,
    InitiatedBy       NVARCHAR(256)  NULL,       -- admin email
    ProviderPayloadJson NVARCHAR(MAX) NULL,
    CreatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_Refunds_CreatedAt DEFAULT SYSUTCDATETIME(),
    ProcessedAt       DATETIME2(3)   NULL,

    CONSTRAINT PK_Refunds PRIMARY KEY CLUSTERED (RefundId),
    CONSTRAINT FK_Refunds_Payments FOREIGN KEY (PaymentId) REFERENCES dbo.Payments (PaymentId),
    CONSTRAINT FK_Refunds_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders (OrderId),
    CONSTRAINT CK_Refunds_Status CHECK (Status IN ('Pending', 'Processed', 'Failed')),
    CONSTRAINT CK_Refunds_Amount CHECK (AmountInPaise > 0)
);
GO

CREATE INDEX IX_Refunds_Order ON dbo.Refunds (OrderId);
CREATE UNIQUE INDEX UX_Refunds_ProviderRefundId ON dbo.Refunds (ProviderRefundId)
    WHERE ProviderRefundId IS NOT NULL;
GO

/*
    Every webhook Razorpay sends, stored raw and processed asynchronously.

    ProviderEventId is uniquely indexed, which is the whole idempotency story:
    Razorpay retries deliveries, and a duplicate insert simply fails and is ignored
    rather than confirming the same order twice.
*/
CREATE TABLE dbo.WebhookEvents
(
    WebhookEventId   BIGINT IDENTITY(1,1) NOT NULL,
    Provider         VARCHAR(24)    NOT NULL CONSTRAINT DF_Webhook_Provider DEFAULT 'Razorpay',
    ProviderEventId  VARCHAR(128)   NOT NULL,   -- x-razorpay-event-id header
    EventType        VARCHAR(64)    NOT NULL,   -- 'payment.captured', 'refund.processed'
    PayloadJson      NVARCHAR(MAX)  NOT NULL,
    SignatureValid   BIT            NOT NULL,

    Status           VARCHAR(16)    NOT NULL CONSTRAINT DF_Webhook_Status DEFAULT 'Pending',
    ProcessedAt      DATETIME2(3)   NULL,
    AttemptCount     INT            NOT NULL CONSTRAINT DF_Webhook_Attempts DEFAULT 0,
    LastError        NVARCHAR(MAX)  NULL,
    ReceivedAt       DATETIME2(3)   NOT NULL CONSTRAINT DF_Webhook_ReceivedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_WebhookEvents PRIMARY KEY CLUSTERED (WebhookEventId),
    CONSTRAINT CK_WebhookEvents_Status CHECK (Status IN ('Pending', 'Processed', 'Failed', 'Ignored'))
);
GO

CREATE UNIQUE INDEX UX_WebhookEvents_ProviderEventId ON dbo.WebhookEvents (Provider, ProviderEventId);
CREATE INDEX IX_WebhookEvents_Pending ON dbo.WebhookEvents (Status, ReceivedAt) WHERE Status = 'Pending';
GO
