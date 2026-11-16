/*
    Transactional message outbox (email, SMS, WhatsApp).

    The current storefront calls the Google Apps Script inline and swallows any
    failure, so a confirmation email that fails to send is simply gone. Here the
    message row is written in the SAME transaction that confirms the order, and a
    background worker delivers it with retries. An order can never be confirmed
    without its notification being at least queued.
*/

CREATE TABLE dbo.OutboxMessages
(
    OutboxMessageId  BIGINT IDENTITY(1,1) NOT NULL,
    Channel          VARCHAR(16)    NOT NULL,   -- 'email' | 'sms' | 'whatsapp'
    Recipient        NVARCHAR(256)  NOT NULL,
    TemplateKey      VARCHAR(64)    NOT NULL,   -- 'order.confirmed', 'otp.login'
    PayloadJson      NVARCHAR(MAX)  NOT NULL,   -- template merge fields
    Subject          NVARCHAR(300)  NULL,

    Status           VARCHAR(16)    NOT NULL CONSTRAINT DF_Outbox_Status DEFAULT 'Pending',
    AttemptCount     INT            NOT NULL CONSTRAINT DF_Outbox_Attempts DEFAULT 0,
    MaxAttempts      INT            NOT NULL CONSTRAINT DF_Outbox_MaxAttempts DEFAULT 5,
    -- Exponential backoff: the worker only picks up rows whose time has come.
    NextAttemptAt    DATETIME2(3)   NOT NULL CONSTRAINT DF_Outbox_NextAttempt DEFAULT SYSUTCDATETIME(),
    LastError        NVARCHAR(MAX)  NULL,

    RelatedEntityType VARCHAR(40)   NULL,       -- 'Order', 'OtpChallenge'
    RelatedEntityId   NVARCHAR(64)  NULL,

    CreatedAt        DATETIME2(3)   NOT NULL CONSTRAINT DF_Outbox_CreatedAt DEFAULT SYSUTCDATETIME(),
    SentAt           DATETIME2(3)   NULL,

    CONSTRAINT PK_OutboxMessages PRIMARY KEY CLUSTERED (OutboxMessageId),
    CONSTRAINT CK_Outbox_Channel CHECK (Channel IN ('email', 'sms', 'whatsapp')),
    CONSTRAINT CK_Outbox_Status CHECK (Status IN ('Pending', 'Sent', 'Failed', 'Abandoned'))
);
GO

-- The worker's hot path: oldest due message first.
CREATE INDEX IX_Outbox_Due ON dbo.OutboxMessages (Status, NextAttemptAt)
    INCLUDE (Channel, Recipient, TemplateKey)
    WHERE Status = 'Pending';
GO

CREATE INDEX IX_Outbox_Related ON dbo.OutboxMessages (RelatedEntityType, RelatedEntityId);
GO
