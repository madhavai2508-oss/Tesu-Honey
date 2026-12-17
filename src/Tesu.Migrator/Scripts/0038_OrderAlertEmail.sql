/*
    Who hears about a new paid order.

    Every inbox listed here gets its own email the moment an order is paid: customer,
    phone, delivery address, items and totals, enough to pack and ship from. Comma-
    separate to add more than one inbox. Editable from the admin settings page
    ("Notifications"), so adding or removing someone is not a deploy.

    Seeded empty on purpose: nothing changes until an address is filled in, and an
    empty value simply means no alert. The customer's own confirmation is not affected
    either way.

    To undo:  DELETE FROM dbo.Settings WHERE [Key] = 'orders.alert_email';
*/
INSERT INTO dbo.Settings ([Key], [Value], Description)
SELECT v.[Key], v.[Value], v.Description
FROM (VALUES
    ('orders.alert_email', '',
     N'Where new paid orders are emailed. Comma-separate for more than one inbox. Empty stops the alert; the customer''s confirmation still goes.')
) AS v ([Key], [Value], Description)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Settings s WHERE s.[Key] = v.[Key]);
GO
