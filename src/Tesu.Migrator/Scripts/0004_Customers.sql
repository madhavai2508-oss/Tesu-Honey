/*
    Customers and passwordless OTP auth (mobile + email).

    A Customer is the person. CustomerIdentities holds their verified contact
    points -- one row per phone and per email -- so the same account can be reached
    by either channel and either can be used to log in.

    Guest checkout still works: an order may have CustomerId = NULL. The first time
    that phone or email is verified, the guest orders are claimed onto the account.
*/

CREATE TABLE dbo.Customers
(
    CustomerId   BIGINT IDENTITY(1,1) NOT NULL,
    PublicId     UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Customers_PublicId DEFAULT NEWID(),
    Name         NVARCHAR(120)  NULL,
    IsBlocked    BIT            NOT NULL CONSTRAINT DF_Customers_Blocked DEFAULT 0,
    CreatedAt    DATETIME2(3)   NOT NULL CONSTRAINT DF_Customers_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt    DATETIME2(3)   NOT NULL CONSTRAINT DF_Customers_UpdatedAt DEFAULT SYSUTCDATETIME(),
    LastLoginAt  DATETIME2(3)   NULL,

    CONSTRAINT PK_Customers PRIMARY KEY CLUSTERED (CustomerId),
    CONSTRAINT UQ_Customers_PublicId UNIQUE (PublicId)
);
GO

/*
    Channel: 'phone' | 'email'
    Value:   normalised -- phone as 10 digits (no +91, no spaces), email lowercased.
             Normalising on the way in is what makes the unique index meaningful.
*/
CREATE TABLE dbo.CustomerIdentities
(
    CustomerIdentityId BIGINT IDENTITY(1,1) NOT NULL,
    CustomerId         BIGINT         NOT NULL,
    Channel            VARCHAR(8)     NOT NULL,
    Value              NVARCHAR(256)  NOT NULL,
    IsVerified         BIT            NOT NULL CONSTRAINT DF_CustIdent_Verified DEFAULT 0,
    VerifiedAt         DATETIME2(3)   NULL,
    IsPrimary          BIT            NOT NULL CONSTRAINT DF_CustIdent_Primary DEFAULT 0,
    CreatedAt          DATETIME2(3)   NOT NULL CONSTRAINT DF_CustIdent_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_CustomerIdentities PRIMARY KEY CLUSTERED (CustomerIdentityId),
    CONSTRAINT FK_CustomerIdentities_Customers FOREIGN KEY (CustomerId)
        REFERENCES dbo.Customers (CustomerId) ON DELETE CASCADE,
    CONSTRAINT CK_CustomerIdentities_Channel CHECK (Channel IN ('phone', 'email')),
    -- One contact point belongs to exactly one account. This is the constraint that
    -- stops two accounts silently claiming the same phone number.
    CONSTRAINT UQ_CustomerIdentities_Value UNIQUE (Channel, Value)
);
GO

CREATE INDEX IX_CustomerIdentities_Customer ON dbo.CustomerIdentities (CustomerId);
GO

/*
    OTP challenges.

    CodeHash is an HMAC of the code, never the code itself -- a database leak must
    not hand an attacker a set of live login codes. Attempts and expiry are enforced
    server-side; ConsumedAt makes a code strictly single-use.
*/
CREATE TABLE dbo.OtpChallenges
(
    OtpChallengeId  BIGINT IDENTITY(1,1) NOT NULL,
    PublicId        UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_Otp_PublicId DEFAULT NEWID(),
    Channel         VARCHAR(8)     NOT NULL,   -- 'phone' | 'email'
    Destination     NVARCHAR(256)  NOT NULL,   -- normalised, same rules as CustomerIdentities
    Purpose         VARCHAR(24)    NOT NULL,   -- 'login' | 'verify_contact'
    CodeHash        BINARY(32)     NOT NULL,   -- HMAC-SHA256(code)
    ExpiresAt       DATETIME2(3)   NOT NULL,
    AttemptCount    INT            NOT NULL CONSTRAINT DF_Otp_Attempts DEFAULT 0,
    MaxAttempts     INT            NOT NULL CONSTRAINT DF_Otp_MaxAttempts DEFAULT 5,
    ConsumedAt      DATETIME2(3)   NULL,
    IpAddress       VARCHAR(45)    NULL,       -- 45 chars covers IPv6
    CreatedAt       DATETIME2(3)   NOT NULL CONSTRAINT DF_Otp_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_OtpChallenges PRIMARY KEY CLUSTERED (OtpChallengeId),
    CONSTRAINT UQ_OtpChallenges_PublicId UNIQUE (PublicId),
    CONSTRAINT CK_OtpChallenges_Channel CHECK (Channel IN ('phone', 'email')),
    CONSTRAINT CK_OtpChallenges_Purpose CHECK (Purpose IN ('login', 'verify_contact'))
);
GO

-- Supports both "latest live challenge for this destination" and resend throttling.
CREATE INDEX IX_OtpChallenges_Destination ON dbo.OtpChallenges (Channel, Destination, CreatedAt DESC);
GO

/*
    Refresh tokens, stored hashed and rotated on every use.
    Keeping them in a table (rather than a self-contained JWT) is what makes
    "log this customer out everywhere" possible from the admin portal.
*/
CREATE TABLE dbo.CustomerRefreshTokens
(
    RefreshTokenId  BIGINT IDENTITY(1,1) NOT NULL,
    CustomerId      BIGINT        NOT NULL,
    TokenHash       BINARY(32)    NOT NULL,
    ExpiresAt       DATETIME2(3)  NOT NULL,
    RevokedAt       DATETIME2(3)  NULL,
    ReplacedByHash  BINARY(32)    NULL,       -- rotation chain, for reuse detection
    UserAgent       NVARCHAR(400) NULL,
    IpAddress       VARCHAR(45)   NULL,
    CreatedAt       DATETIME2(3)  NOT NULL CONSTRAINT DF_CustRt_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_CustomerRefreshTokens PRIMARY KEY CLUSTERED (RefreshTokenId),
    CONSTRAINT FK_CustomerRefreshTokens_Customers FOREIGN KEY (CustomerId)
        REFERENCES dbo.Customers (CustomerId) ON DELETE CASCADE
);
GO

CREATE UNIQUE INDEX UX_CustomerRefreshTokens_Hash ON dbo.CustomerRefreshTokens (TokenHash);
GO

/*
    Saved addresses. Orders never point at this table -- they snapshot the address
    at purchase time (see 0007), so editing a saved address cannot rewrite the
    delivery address on an order that already shipped.
*/
CREATE TABLE dbo.Addresses
(
    AddressId    BIGINT IDENTITY(1,1) NOT NULL,
    CustomerId   BIGINT         NOT NULL,
    Label        NVARCHAR(40)   NULL,       -- 'Home', 'Office'
    Name         NVARCHAR(120)  NOT NULL,
    Phone        VARCHAR(20)    NOT NULL,
    AddressLine  NVARCHAR(400)  NOT NULL,
    City         NVARCHAR(120)  NOT NULL,
    StateCode    CHAR(2)        NOT NULL,
    Pincode      CHAR(6)        NOT NULL,
    IsDefault    BIT            NOT NULL CONSTRAINT DF_Addresses_Default DEFAULT 0,
    CreatedAt    DATETIME2(3)   NOT NULL CONSTRAINT DF_Addresses_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt    DATETIME2(3)   NOT NULL CONSTRAINT DF_Addresses_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Addresses PRIMARY KEY CLUSTERED (AddressId),
    CONSTRAINT FK_Addresses_Customers FOREIGN KEY (CustomerId)
        REFERENCES dbo.Customers (CustomerId) ON DELETE CASCADE,
    CONSTRAINT FK_Addresses_States FOREIGN KEY (StateCode)
        REFERENCES dbo.States (StateCode)
);
GO

CREATE INDEX IX_Addresses_Customer ON dbo.Addresses (CustomerId);
GO
