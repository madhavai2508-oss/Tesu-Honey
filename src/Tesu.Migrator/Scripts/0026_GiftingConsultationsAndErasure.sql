/*
    Corporate gifting: booked consultations, and erasing a lead.

    ── Consultations ───────────────────────────────────────────────
    Route A buyers book a 20-minute planning call on Cal.com. Cal.com
    tells the API through a signed webhook, and the booking lands on
    the lead: when it starts and ends, the meeting link, and Cal.com's
    booking uid — the uid is what a later reschedule or cancellation
    refers back to, and what makes a retried webhook a no-op.

    ── Erasure ─────────────────────────────────────────────────────
    A buyer may ask for their details to be removed, and leads should
    not keep personal data forever. Erasing overwrites the name, company,
    phone, email, city, note and campaign in place and stamps ErasedAt.
    The non-personal answers — quantity, budget, recipient groups,
    route, status — stay, so a season's numbers still add up.

    gifting.retention_months: leads older than this are erased
    automatically. 0 turns that off.

    gifting.whatsapp: the number printed in buyer emails. Digits only,
    with country code.

    Re-running is a no-op.
*/

IF COL_LENGTH('dbo.GiftingLeads', 'MeetingStartsAt') IS NULL
BEGIN
    ALTER TABLE dbo.GiftingLeads ADD
        MeetingStartsAt  DATETIME2(3)   NULL,
        MeetingEndsAt    DATETIME2(3)   NULL,
        MeetingUrl       NVARCHAR(500)  NULL,
        BookingUid       VARCHAR(120)   NULL,
        ErasedAt         DATETIME2(3)   NULL,
        ErasedBy         NVARCHAR(120)  NULL;
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_GiftingLeads_BookingUid')
    CREATE INDEX IX_GiftingLeads_BookingUid ON dbo.GiftingLeads (BookingUid);
GO

-- "Has this email enquired?" — how a booking made without the page's
-- reference is matched back to its lead.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_GiftingLeads_Email')
    CREATE INDEX IX_GiftingLeads_Email ON dbo.GiftingLeads (Email);
GO

INSERT INTO dbo.Settings ([Key], [Value], Description)
SELECT v.[Key], v.[Value], v.Description
FROM (VALUES
    ('gifting.retention_months', '24',
     N'Corporate gifting leads older than this many months have their personal details erased automatically. 0 turns it off.'),
    ('gifting.whatsapp', '919232830133',
     N'WhatsApp number shown in gifting emails to buyers. Digits only, with the country code.')
) AS v ([Key], [Value], Description)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings s WHERE s.[Key] = v.[Key]);
GO
