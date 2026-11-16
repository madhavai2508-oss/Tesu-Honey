/*
    Bill chhapne ke liye jo cheezein kam pad rahi thi.

    Teen alag baatein hain, teenon ek hi kaam ke liye — asli GST invoice
    nikalna:

      1. Seller ka pata aur state code THEEK karna.
      2. Kharidaar ka GSTIN rakhne ki jagah.
      3. Invoice number ka prefix TESU se DIH karna.

    ── 1. Rajasthan, Madhya Pradesh nahi ─────────────────────────────
    GSTIN 08AAZFN6957G1ZC ke pehle do ank '08' hain — matlab
    registration RAJASTHAN ka hai. Settings mein state code '23' (MP)
    pada tha aur pata Indore ka. Dono ek saath sach nahi ho sakte.

    Ye sirf chhapne ki baat NAHI hai. Seller ka state code hi tay karta
    hai ki CGST+SGST lagega ya IGST:

        seller 08, grahak 23  ->  alag rajya  ->  IGST
        seller 08, grahak 08  ->  ek hi rajya ->  CGST + SGST

    Ab tak system seller ko MP maan raha tha, isliye MP ke har order pe
    CGST+SGST nikal raha tha. '08' hone ke baad wahi order IGST wale ho
    jaayenge. Ye badlaav JAAN-BUJH KE hai — malik ne registration
    Rajasthan ka batraya hai, aur pehle wala aankda hi galat tha.

    Purane order jaise the waise rahenge: unke Cgst/Sgst/Igst us waqt
    ke hisaab se Orders aur OrderLines mein likhe ja chuke hain, aur
    beeta hua tax dobara nahi likha jaata.

    ── 2. Kharidaar ka GSTIN ─────────────────────────────────────────
    Kaarobari grahak (B2B) ko input credit tabhi milta hai jab bill pe
    uska GSTIN ho. Ab tak checkout poochta hi nahi tha, isliye
    Invoices.BuyerGstin hamesha khaali rehta. Khaana optional hai —
    aam grahak khaali chhod dega.

    ── 3. DIH ────────────────────────────────────────────────────────
    Ek bhi invoice ab tak nahi bani (dbo.Invoices khaali hai), isliye
    prefix badalna aaj bilkul saaf hai — koi series toot nahi rahi.
    Order number TESU- hi rehte hain: unke 50 number ja chuke hain, aur
    beech saal mein series todna badi galti hoti hai.

    Dobara chalane pe kuch nahi badalta.
*/

-- ── 1. Kharidaar ka GSTIN order pe ────────────────────────────────
IF COL_LENGTH('dbo.Orders', 'BuyerGstin') IS NULL
BEGIN
    ALTER TABLE dbo.Orders ADD BuyerGstin VARCHAR(15) NULL;
END
GO

-- ── 2. Seller ki asli pehchaan ────────────────────────────────────
UPDATE dbo.Settings
   SET Value = N'Ground Floor, Khasra No. 304, Agricultural Farm Land, Village Dhanwara Road, Near Sant Pipa Ji Panorama, Patwar Halka Durgpura, Dhanwara, Jhalawar, Rajasthan 326001',
       UpdatedAt = SYSUTCDATETIME(),
       UpdatedBy = N'migration:0020'
 WHERE [Key] = 'gst.seller_address';
GO

UPDATE dbo.Settings
   SET Value = N'08',
       Description = N'Seller ka GST state code. GSTIN ke pehle do ank isse MILNE chahiye — yahi tay karta hai CGST+SGST lagega ya IGST.',
       UpdatedAt = SYSUTCDATETIME(),
       UpdatedBy = N'migration:0020'
 WHERE [Key] = 'gst.seller_state_code';
GO

-- Bill pe chhapne wali baaki cheezein. Ye tax ka hisaab nahi badaltin,
-- par khaane ki cheez ke bill pe FSSAI number kanoonan zaroori hai.
MERGE dbo.Settings AS t
USING (VALUES
    ('gst.seller_fssai',  N'22226093000530',   N'FSSAI licence number — khaane ke saamaan ke bill pe zaroori hai.'),
    ('gst.seller_city',   N'Jhalawar',          N'Registered address ka sheher — bill ke header mein.'),
    ('gst.seller_state',  N'Rajasthan',         N'Registered address ka rajya — bill ke header mein.'),
    ('gst.seller_pincode', N'326001',           N'Registered address ka PIN.'),
    ('store.support_email', N'sales@dihat.in',  N'Bill aur email pe dikhne wala support pata.'),
    ('store.support_phone', N'+91 92328 30133', N'Bill pe dikhne wala support number.'),
    ('store.website',       N'dihat.in',        N'Bill ke footer mein.')
) AS s ([Key], [Value], [Description])
    ON t.[Key] = s.[Key]
WHEN NOT MATCHED BY TARGET THEN
    INSERT ([Key], [Value], [Description], UpdatedBy)
    VALUES (s.[Key], s.[Value], s.[Description], N'migration:0020');
GO

-- ── 3. Invoice series ab DIH ──────────────────────────────────────
-- Guard: agar kabhi ek bhi invoice ban chuki ho to prefix mat chhedna.
-- Ek hi saal mein do prefix ka matlab hai do series, aur GST audit
-- mein wo samjhana mushkil hai.
IF NOT EXISTS (SELECT 1 FROM dbo.Invoices)
BEGIN
    UPDATE dbo.NumberSequences SET Prefix = 'DIH' WHERE SequenceName = 'Invoice';

    UPDATE dbo.Settings
       SET Value = N'DIH',
           UpdatedAt = SYSUTCDATETIME(),
           UpdatedBy = N'migration:0020'
     WHERE [Key] = 'gst.invoice_prefix';
END
GO

IF NOT EXISTS (SELECT 1 FROM dbo.CreditNotes)
BEGIN
    UPDATE dbo.NumberSequences SET Prefix = 'DIH/CN' WHERE SequenceName = 'CreditNote';
END
GO
