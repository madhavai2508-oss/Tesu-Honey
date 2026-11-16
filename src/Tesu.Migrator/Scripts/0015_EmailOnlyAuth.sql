/*
    Auth becomes email-only.

    Decision: sign-in codes go by email, never SMS. Phone is still collected and
    still required at checkout — we need it to call about a delivery — but it is a
    contact detail, not a credential. That removes the TRAI/DLT sender-registration
    dependency entirely, and removes per-message SMS cost.

    A consequence worth being explicit about: because a phone number is never
    verified, it must not be used to claim past orders. Matching a freshly verified
    email to guest orders is safe; matching an unverified phone would let anyone type
    a stranger's number and inherit their order history. The claim logic in
    CustomerAuthRepository is narrowed to email for exactly this reason.

    Written as a new script rather than an edit to 0004, because 0004 has already
    run — DbUp records applied scripts and never re-runs them.
*/

-- ---- OTP challenges: email only -------------------------------------------
ALTER TABLE dbo.OtpChallenges DROP CONSTRAINT CK_OtpChallenges_Channel;
GO

ALTER TABLE dbo.OtpChallenges
    ADD CONSTRAINT CK_OtpChallenges_Channel CHECK (Channel = 'email');
GO

-- ---- Identities: email only ------------------------------------------------
/*
    CustomerIdentities now holds verified sign-in identities, and the only kind is
    email. Phone moves onto Customers as plain contact data below.
*/
DELETE FROM dbo.CustomerIdentities WHERE Channel <> 'email';
GO

ALTER TABLE dbo.CustomerIdentities DROP CONSTRAINT CK_CustomerIdentities_Channel;
GO

ALTER TABLE dbo.CustomerIdentities
    ADD CONSTRAINT CK_CustomerIdentities_Channel CHECK (Channel = 'email');
GO

-- ---- Phone as reference data ----------------------------------------------
/*
    Nullable on purpose: someone can sign in by email before they have ever placed
    an order, so we may not know their number yet. Checkout requires it, which is
    where it actually gets captured, and it is backfilled from the most recent order.
*/
ALTER TABLE dbo.Customers ADD Phone VARCHAR(20) NULL;
GO

-- Not unique — a household may share one number across two email accounts.
CREATE INDEX IX_Customers_Phone ON dbo.Customers (Phone) WHERE Phone IS NOT NULL;
GO

-- ---- Outbox: no SMS channel ------------------------------------------------
ALTER TABLE dbo.OutboxMessages DROP CONSTRAINT CK_Outbox_Channel;
GO

/*
    'whatsapp' stays allowed — it needs no DLT registration and is a likely channel
    for order updates later. Only 'sms' is gone.
*/
ALTER TABLE dbo.OutboxMessages
    ADD CONSTRAINT CK_Outbox_Channel CHECK (Channel IN ('email', 'whatsapp'));
GO

-- ---- Settings --------------------------------------------------------------
UPDATE dbo.Settings
SET [Value] = N'Sign-in codes are sent by email only. Phone is collected for delivery contact, not for auth.',
    UpdatedAt = SYSUTCDATETIME()
WHERE [Key] = 'otp.channel_note';
GO

INSERT INTO dbo.Settings ([Key], [Value], Description)
SELECT v.[Key], v.[Value], v.Description
FROM (VALUES
    ('otp.channel', 'email',
     N'Sign-in channel. Email only — no SMS, so no TRAI/DLT registration is required.'),
    ('checkout.require_phone', 'true',
     N'Phone is mandatory at checkout. Kept for delivery contact; never used to sign in.')
) AS v ([Key], [Value], Description)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings s WHERE s.[Key] = v.[Key]);
GO
