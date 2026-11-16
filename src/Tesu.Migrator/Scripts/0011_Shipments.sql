/*
    Shipments and delivery serviceability.

    Deliberately courier-agnostic: an AWB number and a tracking URL cover manual
    dispatch today, and a Shiprocket/Delhivery integration later only needs to fill
    the same columns plus ProviderPayloadJson.
*/

CREATE TABLE dbo.Shipments
(
    ShipmentId       BIGINT IDENTITY(1,1) NOT NULL,
    OrderId          BIGINT         NOT NULL,
    CourierName      NVARCHAR(120)  NULL,       -- 'Delhivery', 'India Post'
    AwbNumber        VARCHAR(64)    NULL,       -- tracking / consignment number
    TrackingUrl      NVARCHAR(500)  NULL,
    Status           VARCHAR(20)    NOT NULL CONSTRAINT DF_Shipments_Status DEFAULT 'Pending',

    ShippedAt        DATETIME2(3)   NULL,
    DeliveredAt      DATETIME2(3)   NULL,
    ExpectedDelivery DATE           NULL,

    WeightGrams      INT            NULL,
    ShippingCost     DECIMAL(10,2)  NULL,       -- what the courier charged us
    Notes            NVARCHAR(400)  NULL,
    ProviderPayloadJson NVARCHAR(MAX) NULL,

    CreatedAt        DATETIME2(3)   NOT NULL CONSTRAINT DF_Shipments_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt        DATETIME2(3)   NOT NULL CONSTRAINT DF_Shipments_UpdatedAt DEFAULT SYSUTCDATETIME(),

    CONSTRAINT PK_Shipments PRIMARY KEY CLUSTERED (ShipmentId),
    CONSTRAINT FK_Shipments_Orders FOREIGN KEY (OrderId)
        REFERENCES dbo.Orders (OrderId) ON DELETE CASCADE,
    CONSTRAINT CK_Shipments_Status CHECK (Status IN
        ('Pending', 'Packed', 'Dispatched', 'InTransit', 'OutForDelivery', 'Delivered', 'Failed', 'Returned'))
);
GO

CREATE INDEX IX_Shipments_Order ON dbo.Shipments (OrderId);
CREATE INDEX IX_Shipments_Awb ON dbo.Shipments (AwbNumber) WHERE AwbNumber IS NOT NULL;
GO

/*
    Pincode serviceability. Empty table = deliver everywhere, which keeps current
    behaviour until the courier's serviceable list is loaded in.
*/
CREATE TABLE dbo.ServiceablePincodes
(
    Pincode          CHAR(6)       NOT NULL,
    City             NVARCHAR(120) NULL,
    StateCode        CHAR(2)       NOT NULL,
    IsCodAvailable   BIT           NOT NULL CONSTRAINT DF_Pincode_Cod DEFAULT 0,
    EstimatedDays    TINYINT       NULL,
    IsActive         BIT           NOT NULL CONSTRAINT DF_Pincode_Active DEFAULT 1,

    CONSTRAINT PK_ServiceablePincodes PRIMARY KEY CLUSTERED (Pincode),
    CONSTRAINT FK_ServiceablePincodes_States FOREIGN KEY (StateCode) REFERENCES dbo.States (StateCode)
);
GO
