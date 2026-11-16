/*
    Admin portal accounts.

    Hand-rolled rather than ASP.NET Core Identity, because Identity's stores are
    Entity Framework based. The hashing primitive is still the framework's
    PasswordHasher<T> (PBKDF2, 100k iterations, per-user salt) -- only the storage
    is ours.

    Roles: 'Owner'  - everything, including other admins and settings
           'Admin'  - catalog, orders, coupons, customers
           'Staff'  - fulfilment only: view orders, mark packed/shipped
*/

CREATE TABLE dbo.AdminUsers
(
    AdminUserId       INT IDENTITY(1,1) NOT NULL,
    PublicId          UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_AdminUsers_PublicId DEFAULT NEWID(),
    Email             NVARCHAR(256)  NOT NULL,
    Name              NVARCHAR(120)  NOT NULL,
    PasswordHash      NVARCHAR(512)  NOT NULL,
    Role              VARCHAR(16)    NOT NULL,
    IsActive          BIT            NOT NULL CONSTRAINT DF_AdminUsers_IsActive DEFAULT 1,

    -- Brute-force protection: lock the account after repeated failures.
    FailedLoginCount  INT            NOT NULL CONSTRAINT DF_AdminUsers_Failed DEFAULT 0,
    LockedUntil       DATETIME2(3)   NULL,
    LastLoginAt       DATETIME2(3)   NULL,

    -- Set on first-run seeding; forces a password change before anything else works.
    MustChangePassword BIT           NOT NULL CONSTRAINT DF_AdminUsers_MustChange DEFAULT 0,

    CreatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_AdminUsers_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt         DATETIME2(3)   NOT NULL CONSTRAINT DF_AdminUsers_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_AdminUsers PRIMARY KEY CLUSTERED (AdminUserId),
    CONSTRAINT UQ_AdminUsers_Email UNIQUE (Email),
    CONSTRAINT UQ_AdminUsers_PublicId UNIQUE (PublicId),
    CONSTRAINT CK_AdminUsers_Role CHECK (Role IN ('Owner', 'Admin', 'Staff'))
);
GO

CREATE TABLE dbo.AdminRefreshTokens
(
    RefreshTokenId  BIGINT IDENTITY(1,1) NOT NULL,
    AdminUserId     INT           NOT NULL,
    TokenHash       BINARY(32)    NOT NULL,
    ExpiresAt       DATETIME2(3)  NOT NULL,
    RevokedAt       DATETIME2(3)  NULL,
    ReplacedByHash  BINARY(32)    NULL,
    UserAgent       NVARCHAR(400) NULL,
    IpAddress       VARCHAR(45)   NULL,
    CreatedAt       DATETIME2(3)  NOT NULL CONSTRAINT DF_AdminRt_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_AdminRefreshTokens PRIMARY KEY CLUSTERED (RefreshTokenId),
    CONSTRAINT FK_AdminRefreshTokens_AdminUsers FOREIGN KEY (AdminUserId)
        REFERENCES dbo.AdminUsers (AdminUserId) ON DELETE CASCADE
);
GO

CREATE UNIQUE INDEX UX_AdminRefreshTokens_Hash ON dbo.AdminRefreshTokens (TokenHash);
GO

/*
    Who changed what. Written for every mutating admin action -- price edits, stock
    adjustments, refunds, status changes. Append-only; nothing in the app updates or
    deletes from this table.
*/
CREATE TABLE dbo.AdminAuditLog
(
    AuditId       BIGINT IDENTITY(1,1) NOT NULL,
    AdminUserId   INT            NULL,       -- NULL for system-initiated actions
    ActorEmail    NVARCHAR(256)  NOT NULL,   -- denormalised: survives user deletion
    Action        VARCHAR(64)    NOT NULL,   -- 'Product.PriceChanged', 'Order.Refunded'
    EntityType    VARCHAR(40)    NOT NULL,   -- 'Product', 'Order', 'Setting'
    EntityId      NVARCHAR(64)   NULL,
    BeforeJson    NVARCHAR(MAX)  NULL,
    AfterJson     NVARCHAR(MAX)  NULL,
    IpAddress     VARCHAR(45)    NULL,
    CreatedAt     DATETIME2(3)   NOT NULL CONSTRAINT DF_AdminAudit_CreatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_AdminAuditLog PRIMARY KEY CLUSTERED (AuditId),
    CONSTRAINT FK_AdminAuditLog_AdminUsers FOREIGN KEY (AdminUserId)
        REFERENCES dbo.AdminUsers (AdminUserId)
);
GO

CREATE INDEX IX_AdminAuditLog_Entity ON dbo.AdminAuditLog (EntityType, EntityId, CreatedAt DESC);
CREATE INDEX IX_AdminAuditLog_CreatedAt ON dbo.AdminAuditLog (CreatedAt DESC);
GO
