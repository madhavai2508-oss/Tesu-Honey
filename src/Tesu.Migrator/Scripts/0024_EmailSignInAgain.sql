/*
    Sign-in wapas email pe.

    ── Kyun ────────────────────────────────────────────────────────
    0021 ne sign-in phone pe le jaaya tha. Code poora bana, chala bhi
    — par ek cheez par ja ke ruk gaya jo code se hoti hi nahi: Bharat
    mein OTP SMS bhejne se pehle TRAI ka DLT registration chahiye.
    Wo hafton ka kaagazi kaam hai.

    Isliye abhi email. Isme na registration lagta hai, na paisa.

    ── Kya NAHI badla ─────────────────────────────────────────────
    Constraint mein 'phone' ab bhi allowed hai (0021 se), aur SMS
    bhejne wala poora rasta — sender, template, retry — kaayam hai.
    DLT aane ke din badalne ko sirf teen cheezein hain:

        OtpAuthService.Channel      -> "phone"
        OutboxOtpSender ka Channel  -> "sms"
        yahi setting                -> 'sms'

    Purani phone identities bhi nahi mitai gayin. Jo log phone se aa
    chuke hain unke khaate waise hi khade hain, aur unke order unhi se
    jude hain — email se aane pe wo apne aap wapas jud jaate hain
    (dekho CustomerAuthRepository ka rescue clause).

    Dobara chalane pe kuch nahi badalta.
*/

UPDATE dbo.Settings
   SET Value = N'email',
       Description = N'Sign-in code kis raaste se jaata hai. SMS ka code taiyaar hai par DLT registration ka intezaar hai — dekho migration 0024.',
       UpdatedAt = SYSUTCDATETIME(),
       UpdatedBy = N'migration:0024'
 WHERE [Key] = 'otp.channel';
GO
