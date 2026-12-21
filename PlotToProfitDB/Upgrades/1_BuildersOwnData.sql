-- Upgrades a database made BEFORE builders could sign up (no BuilderId columns). Nothing is deleted:
-- every project, material, worker and quotation already there is given to the first builder.
-- A new database does not need this: Tables/ already has the columns.
--
-- Stop the API, run ./deploy.sh Upgrades/1_BuildersOwnData.sql once, then Upgrades/2_EmailCodes.sql, then
-- ./deploy.sh Procedures, then start the new API. Everyone has to log in again. Run it with sqlcmd: GO is needed between the steps.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.Projects', 'BuilderId') IS NOT NULL
    THROW 50000, 'This database already has the BuilderId columns. Nothing was changed.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Role = 'Builder')
    THROW 50000, 'There is no builder to give the data to. Nothing was changed.', 1;

BEGIN TRANSACTION;
ALTER TABLE dbo.Projects ADD BuilderId INT NULL;
ALTER TABLE dbo.Materials ADD BuilderId INT NULL;
ALTER TABLE dbo.Workers ADD BuilderId INT NULL;
ALTER TABLE dbo.Quotations ADD BuilderId INT NULL;
GO

DECLARE @B INT = (SELECT MIN(UserId) FROM dbo.Users WHERE Role = 'Builder');
UPDATE dbo.Projects SET BuilderId = @B;
UPDATE dbo.Materials SET BuilderId = @B;
UPDATE dbo.Workers SET BuilderId = @B;
UPDATE dbo.Quotations SET BuilderId = @B;
GO

ALTER TABLE dbo.Projects ALTER COLUMN BuilderId INT NOT NULL;
ALTER TABLE dbo.Materials ALTER COLUMN BuilderId INT NOT NULL;
ALTER TABLE dbo.Workers ALTER COLUMN BuilderId INT NOT NULL;
ALTER TABLE dbo.Quotations ALTER COLUMN BuilderId INT NOT NULL;
ALTER TABLE dbo.Projects ADD CONSTRAINT FK_Projects_Builder FOREIGN KEY (BuilderId) REFERENCES dbo.Users(UserId);
ALTER TABLE dbo.Materials ADD FOREIGN KEY (BuilderId) REFERENCES dbo.Users(UserId);
ALTER TABLE dbo.Workers ADD FOREIGN KEY (BuilderId) REFERENCES dbo.Users(UserId);
ALTER TABLE dbo.Quotations ADD FOREIGN KEY (BuilderId) REFERENCES dbo.Users(UserId);

-- A name must now be unique for one builder, not for everyone. SQL Server made up the names of the
-- old UNIQUE constraints, so look them up first.
DECLARE @Drop NVARCHAR(MAX) = '';
SELECT @Drop = @Drop + 'ALTER TABLE dbo.' + OBJECT_NAME(parent_object_id) + ' DROP CONSTRAINT ' + QUOTENAME(name) + ';'
FROM sys.key_constraints
WHERE type = 'UQ' AND parent_object_id IN (OBJECT_ID('dbo.Projects'), OBJECT_ID('dbo.Materials'));
EXEC (@Drop);
ALTER TABLE dbo.Projects ADD CONSTRAINT UQ_Projects_Builder_Name UNIQUE (BuilderId, ProjectName);
ALTER TABLE dbo.Materials ADD CONSTRAINT UQ_Materials_Builder_Name UNIQUE (BuilderId, MaterialName);
COMMIT TRANSACTION;
PRINT 'Done. Now run Upgrades/2_EmailCodes.sql, then every procedure again: ./deploy.sh Procedures';
