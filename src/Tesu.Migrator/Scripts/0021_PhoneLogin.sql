/*
    Sign-in ab phone se, email se nahi.

    ── Ye migration 0015 ko ULTA karti hai ──────────────────────────
    0015 ne jaan-bujh ke phone auth HATAYA tha, aur uski wajah likhi
    thi: TRAI ka DLT registration aur har SMS ka paisa. Wo wajah aaj
    bhi sach hai. Malik ne phir bhi phone chuna hai — aur unki wajah
    utni hi asli hai: email pahunch hi nahi raha tha.

    Bharat mein OTP SMS bhejne ke liye ye teen cheezein PEHLE chahiye,
    warna message chup-chaap gir jaata hai:

      1. DLT portal pe entity registration (Jio/Airtel/VI ka koi ek)
      2. ek approved sender ID — chhe akshar, jaise 'DIHAT '
      3. ek approved template, jismein {#var#} hi badalta hai

    Code taiyaar hai; ye teeno kaagaz ka kaam hai, code ka nahi.

    ── Kya badal raha hai ──────────────────────────────────────────
    Teen CHECK constraint, jo abhi 'email' pe band hain:

      CustomerIdentities.Channel  →  phone bhi
      OtpChallenges.Channel       →  phone bhi
      OutboxMessages.Channel      →  sms bhi

    Purani email identities MITAI NAHI ja rahin. Jo log pehle email se
    aa chuke hain unka khaata waise hi khada rahega — sirf naya darwaza
    phone ka hai. Ek din email wapas chahiye ho to constraint pehle se
    use jagah deti hai.

    Dobara chalane pe kuch nahi badalta.
*/

-- ── 1. Pehchaan: phone se sign-in ─────────────────────────────────
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_CustomerIdentities_Channel')
BEGIN
    ALTER TABLE dbo.CustomerIdentities DROP CONSTRAINT CK_CustomerIdentities_Channel;
END
GO

ALTER TABLE dbo.CustomerIdentities
    ADD CONSTRAINT CK_CustomerIdentities_Channel CHECK (Channel IN ('email', 'phone'));
GO

-- ── 2. Challenge phone pe ─────────────────────────────────────────
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_OtpChallenges_Channel')
BEGIN
    ALTER TABLE dbo.OtpChallenges DROP CONSTRAINT CK_OtpChallenges_Channel;
END
GO

ALTER TABLE dbo.OtpChallenges
    ADD CONSTRAINT CK_OtpChallenges_Channel CHECK (Channel IN ('email', 'phone'));
GO

-- ── 3. Outbox mein SMS ────────────────────────────────────────────
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Outbox_Channel')
BEGIN
    ALTER TABLE dbo.OutboxMessages DROP CONSTRAINT CK_Outbox_Channel;
END
GO

ALTER TABLE dbo.OutboxMessages
    ADD CONSTRAINT CK_Outbox_Channel CHECK (Channel IN ('email', 'sms', 'whatsapp'));
GO

-- ── 4. Setting ────────────────────────────────────────────────────
UPDATE dbo.Settings
   SET Value = N'sms',
       Description = N'Sign-in code kis raaste se jaata hai. Ab sms — dekho migration 0021.',
       UpdatedAt = SYSUTCDATETIME(),
       UpdatedBy = N'migration:0021'
 WHERE [Key] = 'otp.channel';
GO
