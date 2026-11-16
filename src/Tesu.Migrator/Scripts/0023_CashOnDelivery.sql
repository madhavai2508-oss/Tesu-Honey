/*
    Cash on delivery.

    ── Ek naya status kyun chahiye ─────────────────────────────────
    Ab tak har order ka raasta ek hi tha: paisa aaya (Paid), tab kaam
    shuru. COD isi jagah tootta hai — saamaan pehle jaata hai, paisa
    baad mein aata hai.

    Do aasan lagne wale raaste galat hain:

      * COD order ko 'Paid' likh dena — jhooth. Paisa aaya hi nahi,
        aur report mein wo order bika hua paisa gina jaayega.
      * Use 'PendingPayment' pe chhod dena — phir pack/ship ho hi
        nahi sakta, kyunki wahan se aage ka raasta sirf Paid hai.

    Isliye ek naya padaav: 'Confirmed'. Matlab saaf hai — order pakka
    hai, kaam shuru ho sakta hai, par paisa abhi baaki hai.

        prepaid :  PendingPayment -> Paid      -> Processing -> ...
        COD     :  PendingPayment -> Confirmed -> Processing -> ...

    Paisa COD pe Delivered ke waqt aata hai; wahi ek jagah hai jahan
    hum sach mein jaante hain ki grahak ne diya. Tab PaidAt bharta
    hai aur ek asli payment row banti hai.

    ── PaymentMethod alag column kyun ──────────────────────────────
    Status batata hai order KAHAN hai; PaymentMethod batata hai paisa
    KAISE aayega. Delivered ho jaane ke baad dono order ek jaise
    dikhte hain — bina is column ke ye pata hi nahi chalta ki kaunsa
    COD tha, aur COD ka hisaab (kitna cash courier se aana hai) banta
    hi nahi.

    Dobara chalane pe kuch nahi badalta.
*/

-- ── 1. Naya padaav ────────────────────────────────────────────────
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Orders_Status')
BEGIN
    ALTER TABLE dbo.Orders DROP CONSTRAINT CK_Orders_Status;
END
GO

ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_Status CHECK (Status IN (
    'PendingPayment', 'PaymentFailed', 'Paid', 'Confirmed',
    'Processing', 'Packed', 'Shipped', 'Delivered',
    'Cancelled', 'Returned', 'Refunded'));
GO

-- ── 2. Paisa kaise aayega ─────────────────────────────────────────
IF COL_LENGTH('dbo.Orders', 'PaymentMethod') IS NULL
BEGIN
    -- 'prepaid' default hai: is column se pehle ke SAARE order gateway
    -- se hi bike the, to unke liye yahi sach hai.
    ALTER TABLE dbo.Orders ADD PaymentMethod VARCHAR(10) NOT NULL
        CONSTRAINT DF_Orders_PaymentMethod DEFAULT 'prepaid';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_Orders_PaymentMethod')
BEGIN
    ALTER TABLE dbo.Orders ADD CONSTRAINT CK_Orders_PaymentMethod
        CHECK (PaymentMethod IN ('prepaid', 'cod'));
END
GO

-- COD ka hisaab nikalna aksar padta hai: kitna cash courier ke paas
-- hai, kitna abhi tak aaya nahi. Filtered index isliye ki COD order
-- kul ka ek chhota hissa hote hain.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Orders_Cod' AND object_id = OBJECT_ID('dbo.Orders'))
BEGIN
    CREATE INDEX IX_Orders_Cod ON dbo.Orders (Status, PlacedAt)
        WHERE PaymentMethod = 'cod';
END
GO

-- ── 3. Payment row COD ke liye ────────────────────────────────────
/*
    Delivery pe paisa aata hai to ek asli payment row banti hai, provider
    'cod'. Ye zaroori hai: refund, invoice aur report sab Payments se
    padhte hain, aur COD order ka paisa unmein dikhna chahiye.

    Provider pe koi CHECK nahi hai, isliye yahan kuch badalna nahi
    padta — sirf likh dena ki ye value ab istemaal hoti hai.
*/

-- ── 4. Settings ───────────────────────────────────────────────────
MERGE dbo.Settings AS t
USING (VALUES
    ('cod.enabled', N'true',
        N'Cash on delivery checkout pe dikhega ya nahi.'),
    ('cod.max_order_value', N'5000',
        N'Isse mehnge order COD pe nahi liye jaate. Bada COD order sabse zyada laut-ta hai, aur laut-ne pe dono taraf ka bhada apna hota hai.')
) AS s ([Key], [Value], [Description])
    ON t.[Key] = s.[Key]
WHEN NOT MATCHED BY TARGET THEN
    INSERT ([Key], [Value], [Description], UpdatedBy)
    VALUES (s.[Key], s.[Value], s.[Description], N'migration:0023');
GO
