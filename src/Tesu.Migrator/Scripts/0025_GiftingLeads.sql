/*
    Corporate gifting leads.

    ── Why ─────────────────────────────────────────────────────────
    The Diwali corporate gifting page collects a three-step requirement
    (quantity, recipients, contact) and until now wrote it to a JSON file
    on whichever machine ran the site. On Vercel that file cannot exist,
    so the page could only run as a demo. Leads now live here, next to
    the orders they may one day become.

    ── Shape ───────────────────────────────────────────────────────
    One row per enquiry, holding the answers exactly as the form's option
    ids ('101-250', 'key-clients') rather than labels, so a copy change on
    the page never rewrites history. Recipients and requirements are small
    fixed sets, stored comma-separated: nothing joins on them, and a child
    table per checkbox group would be machinery without a query to serve.

    Route, rule and tier are decided by the API when the lead arrives and
    stored, so a routing change later does not quietly re-label old leads.

    Two status columns, because they answer different questions:
        ConsultationStatus  what the buyer chose on the thank-you screen
        Status              where the sales team has got to with them

    Fingerprint is a hash of the submitted answers. The same answers twice
    within a few minutes are one lead — a retried request on a weak event-
    venue connection must not reach the sales inbox as two enquiries.

    dbo.GiftingLeadEvents is the timeline: created, the buyer's next step,
    and every status, owner or note change, with who made it.

    Re-running is a no-op.
*/

IF OBJECT_ID('dbo.GiftingLeads') IS NULL
BEGIN
    CREATE TABLE dbo.GiftingLeads
    (
        GiftingLeadId       BIGINT IDENTITY(1,1) NOT NULL,
        PublicId            UNIQUEIDENTIFIER NOT NULL CONSTRAINT DF_GiftingLeads_PublicId DEFAULT NEWID(),

        /* Step 1 — the requirement */
        Quantity            VARCHAR(20)     NOT NULL,
        Budget              VARCHAR(20)     NOT NULL,
        DeliveryDate        DATE            NULL,       -- NULL = "Not decided yet"

        /* Step 2 — who it is for */
        Recipients          VARCHAR(200)    NOT NULL,   -- option ids, comma-separated
        Requirements        VARCHAR(200)    NOT NULL,   -- may be empty
        Note                NVARCHAR(1000)  NULL,

        /* Step 3 — contact */
        Name                NVARCHAR(120)   NOT NULL,
        Company             NVARCHAR(160)   NOT NULL,
        Phone               VARCHAR(10)     NOT NULL,   -- 10-digit Indian mobile
        Email               NVARCHAR(160)   NULL,
        City                NVARCHAR(80)    NOT NULL,

        /* Consent — the blueprint asks for both when and where */
        ConsentAt           DATETIME2(3)    NOT NULL,
        ConsentSource       VARCHAR(80)     NOT NULL,

        /* Context */
        Source              VARCHAR(20)     NOT NULL,   -- which button opened the form
        CampaignJson        NVARCHAR(2000)  NULL,       -- utm_* carried from the QR landing

        /* Decided by the API on arrival */
        Route               CHAR(1)         NOT NULL,
        RouteRuleId         VARCHAR(40)     NOT NULL,
        Tier                VARCHAR(10)     NOT NULL,

        ConsultationStatus  VARCHAR(20)     NOT NULL,
        Status              VARCHAR(20)     NOT NULL CONSTRAINT DF_GiftingLeads_Status DEFAULT 'new',
        AssignedTo          NVARCHAR(120)   NULL,
        InternalNotes       NVARCHAR(2000)  NULL,

        Fingerprint         BINARY(32)      NOT NULL,
        ReceivedAt          DATETIME2(3)    NOT NULL CONSTRAINT DF_GiftingLeads_ReceivedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt           DATETIME2(3)    NOT NULL CONSTRAINT DF_GiftingLeads_UpdatedAt DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_GiftingLeads PRIMARY KEY CLUSTERED (GiftingLeadId),
        CONSTRAINT UQ_GiftingLeads_PublicId UNIQUE (PublicId),
        CONSTRAINT CK_GiftingLeads_Route CHECK (Route IN ('A', 'B')),
        CONSTRAINT CK_GiftingLeads_Tier CHECK (Tier IN ('strategic', 'standard')),
        CONSTRAINT CK_GiftingLeads_Consultation CHECK
            (ConsultationStatus IN ('not_offered', 'offered', 'booked', 'callback_requested')),
        CONSTRAINT CK_GiftingLeads_Status CHECK
            (Status IN ('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost', 'spam'))
    );

    -- The sales inbox: newest first, usually filtered by status.
    CREATE INDEX IX_GiftingLeads_Status_ReceivedAt ON dbo.GiftingLeads (Status, ReceivedAt DESC);
    CREATE INDEX IX_GiftingLeads_ReceivedAt ON dbo.GiftingLeads (ReceivedAt DESC);

    -- "Has this number enquired before?"
    CREATE INDEX IX_GiftingLeads_Phone ON dbo.GiftingLeads (Phone);

    -- The duplicate check on arrival.
    CREATE INDEX IX_GiftingLeads_Fingerprint ON dbo.GiftingLeads (Fingerprint, ReceivedAt DESC);
END
GO

IF OBJECT_ID('dbo.GiftingLeadEvents') IS NULL
BEGIN
    CREATE TABLE dbo.GiftingLeadEvents
    (
        GiftingLeadEventId  BIGINT IDENTITY(1,1) NOT NULL,
        GiftingLeadId       BIGINT          NOT NULL,
        EventType           VARCHAR(30)     NOT NULL,   -- created | next_step | status | assigned | notes
        FromValue           NVARCHAR(120)   NULL,
        ToValue             NVARCHAR(120)   NULL,
        Note                NVARCHAR(1000)  NULL,
        ChangedBy           NVARCHAR(120)   NOT NULL,   -- 'visitor', 'system' or an admin's email
        CreatedAt           DATETIME2(3)    NOT NULL CONSTRAINT DF_GiftingLeadEvents_CreatedAt DEFAULT SYSUTCDATETIME(),

        CONSTRAINT PK_GiftingLeadEvents PRIMARY KEY CLUSTERED (GiftingLeadEventId),
        CONSTRAINT FK_GiftingLeadEvents_Lead FOREIGN KEY (GiftingLeadId)
            REFERENCES dbo.GiftingLeads (GiftingLeadId)
    );

    CREATE INDEX IX_GiftingLeadEvents_Lead ON dbo.GiftingLeadEvents (GiftingLeadId, CreatedAt);
END
GO

/*
    Who hears about a new lead. Comma-separate to add a second inbox.
    Editable from the admin settings page, so a new sales address is not a deploy.
*/
INSERT INTO dbo.Settings ([Key], [Value], Description)
SELECT v.[Key], v.[Value], v.Description
FROM (VALUES
    ('gifting.alert_email', 'sales@dihat.in',
     N'Where new corporate gifting leads are emailed. Comma-separate for more than one inbox. Empty stops the alert; leads are still stored.')
) AS v ([Key], [Value], Description)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings s WHERE s.[Key] = v.[Key]);
GO
