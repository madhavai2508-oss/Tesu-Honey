/*
    Reference data: Indian GST state codes and the store settings that are code
    constants in the storefront today.
*/

INSERT INTO dbo.States (StateCode, Name) VALUES
    ('01', N'Jammu and Kashmir'), ('02', N'Himachal Pradesh'),  ('03', N'Punjab'),
    ('04', N'Chandigarh'),        ('05', N'Uttarakhand'),       ('06', N'Haryana'),
    ('07', N'Delhi'),             ('08', N'Rajasthan'),         ('09', N'Uttar Pradesh'),
    ('10', N'Bihar'),             ('11', N'Sikkim'),            ('12', N'Arunachal Pradesh'),
    ('13', N'Nagaland'),          ('14', N'Manipur'),           ('15', N'Mizoram'),
    ('16', N'Tripura'),           ('17', N'Meghalaya'),         ('18', N'Assam'),
    ('19', N'West Bengal'),       ('20', N'Jharkhand'),         ('21', N'Odisha'),
    ('22', N'Chhattisgarh'),      ('23', N'Madhya Pradesh'),    ('24', N'Gujarat'),
    ('26', N'Dadra and Nagar Haveli and Daman and Diu'),
    ('27', N'Maharashtra'),       ('29', N'Karnataka'),         ('30', N'Goa'),
    ('31', N'Lakshadweep'),       ('32', N'Kerala'),            ('33', N'Tamil Nadu'),
    ('34', N'Puducherry'),        ('35', N'Andaman and Nicobar Islands'),
    ('36', N'Telangana'),         ('37', N'Andhra Pradesh'),    ('38', N'Ladakh');
GO

/*
    Settings.

    Values carried over verbatim from src/content/site.ts so behaviour does not
    change on cutover. Every one of these is now editable from the admin portal
    instead of requiring a deploy.
*/
INSERT INTO dbo.Settings ([Key], [Value], Description) VALUES
    ('shipping.flat_rate',           '99',    N'Flat shipping charge in INR (site.ts commerce.shippingFlat)'),
    ('shipping.free_above',          '1500',  N'Subtotal at or above which shipping is free. Empty = never free.'),
    ('cart.max_qty_per_product',     '10',    N'Max units of one product per order'),
    ('cart.max_qty_per_bundle',      '10',    N'Max units of one gift box per order'),
    ('cart.reservation_minutes',     '15',    N'How long stock is held once checkout starts'),
    ('store.currency',               'INR',   N'ISO currency code'),
    ('store.is_open',                'true',  N'Set false to stop accepting new orders'),

    -- GST. Seller is in Indore, Madhya Pradesh -> state code 23.
    ('gst.seller_state_code',        '23',    N'Seller state for place-of-supply. 23 = Madhya Pradesh'),
    ('gst.seller_legal_name',        'Tesu',  N'Legal entity name printed on invoices. TODO: confirm registered name'),
    ('gst.seller_gstin',             '',      N'15-char GSTIN. Empty until registration is confirmed.'),
    ('gst.seller_address',           'Indore, Madhya Pradesh 452010', N'Registered address on invoices'),
    ('gst.shipping_rate_percent',    '5',     N'GST on shipping. Composite supply: same rate as the goods.'),
    ('gst.invoice_prefix',           'TESU',  N'Invoice number prefix -> TESU/25-26/0001'),

    -- OTP auth
    ('otp.code_length',              '6',     N'Digits in a login code'),
    ('otp.ttl_seconds',              '600',   N'How long a code stays valid (10 minutes)'),
    ('otp.max_attempts',             '5',     N'Verify attempts before the challenge is burned'),
    ('otp.resend_cooldown_seconds',  '60',    N'Minimum gap between sends to one destination'),
    ('otp.max_per_hour',             '5',     N'Codes per destination per hour');
GO

/*
    Number sequences.

    Financial year runs April-March, so 2025-04-01 to 2026-03-31 is '25-26'.
    Seeded for the current and next year; the allocator creates further years on
    demand.
*/
INSERT INTO dbo.NumberSequences (SequenceName, FinancialYear, NextValue, Prefix) VALUES
    ('Order',      '25-26', 1, 'TESU'),
    ('Invoice',    '25-26', 1, 'TESU'),
    ('CreditNote', '25-26', 1, 'TESU/CN'),
    ('Order',      '26-27', 1, 'TESU'),
    ('Invoice',    '26-27', 1, 'TESU'),
    ('CreditNote', '26-27', 1, 'TESU/CN');
GO
