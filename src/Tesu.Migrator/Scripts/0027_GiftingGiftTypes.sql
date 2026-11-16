/*
    Corporate gifting: which gift box a request is for, and the daily slot limit.

    ── Gift type ───────────────────────────────────────────────────
    The form now opens by asking which gift box the buyer is planning:
    one of the fifteen honey combinations the shop sells, stored as the
    shop's own bundle key ('acacia-tulsi'), so a gifting request and a
    shop bundle name the same box the same way. A buyer planning two
    boxes sends two requests; they are grouped by phone number.

    Leads from before this column are NULL: they were asked no such
    question.

    ── Slot limit ──────────────────────────────────────────────────
    One phone number is offered the consultation booking for at most two
    gift boxes a day. A third request that day is still stored and still
    reaches sales, with ConsultationStatus 'slot_limit' — the buyer is told
    the team will call instead of being shown the calendar.

    Re-running is a no-op.
*/

IF COL_LENGTH('dbo.GiftingLeads', 'GiftType') IS NULL
    ALTER TABLE dbo.GiftingLeads ADD GiftType VARCHAR(80) NULL;
GO

IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_GiftingLeads_Consultation'
           AND definition NOT LIKE '%slot_limit%')
BEGIN
    ALTER TABLE dbo.GiftingLeads DROP CONSTRAINT CK_GiftingLeads_Consultation;
    ALTER TABLE dbo.GiftingLeads ADD CONSTRAINT CK_GiftingLeads_Consultation CHECK
        (ConsultationStatus IN ('not_offered', 'offered', 'booked', 'callback_requested', 'slot_limit'));
END
GO

-- "How many slots has this number been offered today?" and "what else has it asked for?"
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_GiftingLeads_Phone_ReceivedAt')
    CREATE INDEX IX_GiftingLeads_Phone_ReceivedAt ON dbo.GiftingLeads (Phone, ReceivedAt DESC);
GO
