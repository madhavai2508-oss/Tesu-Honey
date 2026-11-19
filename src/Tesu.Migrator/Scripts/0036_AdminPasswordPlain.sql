/*
    Readable copy of each admin's current password, requested by the owner so a
    forgotten login can be looked up in the database.

    NOT a security feature: anyone who can read this table (or a backup of it) can
    sign in as that admin. Sign-in still checks PasswordHash only; this column is
    never read by the application.

    It is filled whenever a password is set (change-password endpoint, Migrator
    --seed-admin). Accounts that already exist stay NULL until their password is
    next set, because the old passwords exist only as hashes.

    To undo:  ALTER TABLE dbo.AdminUsers DROP COLUMN PasswordPlain;
*/

ALTER TABLE dbo.AdminUsers ADD PasswordPlain NVARCHAR(256) NULL;
GO
