/*
    Seller ki pehchaan — har database mein ek jaisi.

    ── Ye migration kyun bani ──────────────────────────────────────
    0020 ne maan liya tha ki seller ke settings pehle se bhare hain
    aur use sirf SUDHARNA hai. Dev pe ye sach tha. LIVE pe nahi:
    wahan `gst.seller_gstin` BILKUL KHAALI pada tha.

    Nateeja ye hota ki live pe bana pehla tax invoice bina GSTIN ke
    chhapta. GST-registered bechne wale ka bill bina GSTIN ke sirf
    galat nahi hai — wo tax invoice hai hi nahi, aur kharidaar uspe
    input credit nahi le sakta.

    Isliye ye migration UPDATE nahi, UPSERT karti hai: khaana khaali
    ho ya galat, dono soorat mein sahi value baith jaati hai. Dev pe
    kuch nahi badlega (wahan pehle se yahi values hain), live pe sab
    kuch jagah pe aa jaayega.

    ── Rajasthan, dobara ───────────────────────────────────────────
    Live pe abhi state code '23' (MP) hai. GSTIN '08...' se shuru hota
    hai — matlab registration Rajasthan ka. Seller ka state code hi tay
    karta hai CGST+SGST lagega ya IGST, isliye ye ek aankda hi har live
    order ka tax galat kar deta.

    Abhi live pe ZERO order hain, isliye ye sudhar aaj bilkul saaf hai.
    Ek bhi order ke baad ye badalna matlab do alag hisaab wale order ek
    hi database mein.

    Dobara chalane pe kuch nahi badalta.
*/

MERGE dbo.Settings AS t
USING (VALUES
    ('gst.seller_legal_name', N'NECTABEE FARMS LLP',
        N'Bill pe chhapne wala kaanooni naam.'),

    ('gst.seller_gstin', N'08AAZFN6957G1ZC',
        N'GSTIN. Pehle do ank state code hain aur gst.seller_state_code se MILNE chahiye.'),

    ('gst.seller_address',
        N'Ground Floor, Khasra No. 304, Agricultural Farm Land, Village Dhanwara Road, Near Sant Pipa Ji Panorama, Patwar Halka Durgpura, Dhanwara, Jhalawar, Rajasthan 326001',
        N'Registered address, jaisa bill pe chhapta hai.'),

    ('gst.seller_state_code', N'08',
        N'Rajasthan. Yahi tay karta hai CGST+SGST lagega ya IGST.'),

    ('gst.seller_city', N'Jhalawar', N'Registered address ka sheher.'),
    ('gst.seller_state', N'Rajasthan', N'Registered address ka rajya.'),
    ('gst.seller_pincode', N'326001', N'Registered address ka PIN.'),

    ('gst.seller_fssai', N'22226093000530',
        N'FSSAI licence number — khaane ke saamaan ke bill pe kanoonan zaroori.'),

    ('gst.invoice_prefix', N'DIH', N'Invoice number ka prefix: DIH/26-27/00001.'),

    ('store.support_email', N'sales@dihat.in', N'Bill aur email pe dikhne wala pata.'),
    ('store.support_phone', N'+91 92328 30133', N'Bill pe dikhne wala number.'),
    ('store.website',       N'dihat.in',        N'Bill ke footer mein.')
) AS s ([Key], [Value], [Description])
    ON t.[Key] = s.[Key]

WHEN MATCHED AND (t.[Value] IS NULL OR t.[Value] <> s.[Value]) THEN
    UPDATE SET t.[Value] = s.[Value],
               t.[Description] = s.[Description],
               t.UpdatedAt = SYSUTCDATETIME(),
               t.UpdatedBy = N'migration:0022'

WHEN NOT MATCHED BY TARGET THEN
    INSERT ([Key], [Value], [Description], UpdatedBy)
    VALUES (s.[Key], s.[Value], s.[Description], N'migration:0022');
GO

/*
    Invoice series ka prefix bhi wahin se aata hai jahan number banta
    hai — Settings se nahi, NumberSequences se. Dono ek jaise rehne
    chahiye, warna admin ek prefix dikhata hai aur bill doosra chhapta.

    Guard wahi jo 0020 mein tha: ek bhi invoice ban chuki ho to haath
    mat lagao. Ek saal mein do prefix ka matlab do series, aur GST
    audit mein wo samjhana mushkil hai.
*/
IF NOT EXISTS (SELECT 1 FROM dbo.Invoices)
BEGIN
    UPDATE dbo.NumberSequences SET Prefix = 'DIH'    WHERE SequenceName = 'Invoice';
    UPDATE dbo.NumberSequences SET Prefix = 'DIH/CN' WHERE SequenceName = 'CreditNote';
END
GO
