/*
    Shipping by jar count.

    "jars=charge": an order of up to that many jars pays that much for packing
    and courier, GST-inclusive, all India. More jars than the last slab is a
    bulk order: the cart asks for a quotation and checkout refuses it.

        1-2 jars   149
        3 jars     199
        4-5 jars   249
        6-7 jars   349
        8-10 jars  449
        11+        quotation

    shipping.free_above still applies first when it is set (it is 1500 today),
    so most orders above that ship free. Clear it in Admin -> Settings to make
    the ladder always apply. shipping.flat_rate is the fallback if this value is
    emptied.
*/
IF NOT EXISTS (SELECT 1 FROM dbo.Settings WHERE [Key] = 'shipping.slabs')
    INSERT INTO dbo.Settings ([Key], [Value], Description)
    VALUES ('shipping.slabs', '2=149,3=199,5=249,7=349,10=449',
            N'Shipping by jar count, jars=charge. Up to that many jars pays that much. More than the last = quotation. Empty = flat rate.');
GO
