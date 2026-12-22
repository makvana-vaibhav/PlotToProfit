-- Upgrades a database made before quotations were taken out and "Mixed" became "Commercial Building".
--   - Drops the quotation tables (Quotations, QuotationUnits, QuotationItems) with everything in them,
--     and their procedures and functions. Projects made from a quotation stay as they are.
--   - A project of type Mixed becomes Commercial Building.
--   - A unit can also be an Office.
-- A new database does not need this: Tables/ already has it.
--
-- Stop the API, run ./deploy.sh Upgrades/3_NoQuotations_CommercialBuilding.sql once, then ./deploy.sh Procedures,
-- then start the new API.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.Projects', 'BuilderId') IS NULL
    THROW 50000, 'Run Upgrades/1_BuildersOwnData.sql and 2_EmailCodes.sql first. Nothing was changed.', 1;
IF OBJECT_ID('dbo.Quotations') IS NULL
   AND EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.Units') AND definition LIKE '%Office%')
    THROW 50000, 'This database has no quotations and already allows offices. Nothing was changed.', 1;

BEGIN TRANSACTION;

DROP PROCEDURE IF EXISTS dbo.spQuotationsManage, dbo.spQuotationsGet, dbo.spQuotationUnitsGet, dbo.spQuotationItemsGet;
DROP FUNCTION IF EXISTS dbo.fnQuotationUnitNumbers, dbo.fnQuotationTotals;
DROP TABLE IF EXISTS dbo.QuotationItems, dbo.QuotationUnits, dbo.Quotations;

-- SQL Server made up the names of the CHECK rules on the type columns, so look them up first.
DECLARE @Drop NVARCHAR(MAX) = '';
SELECT @Drop = @Drop + 'ALTER TABLE dbo.' + OBJECT_NAME(cc.parent_object_id) + ' DROP CONSTRAINT ' + QUOTENAME(cc.name) + ';'
FROM sys.check_constraints cc
JOIN sys.columns c ON c.object_id = cc.parent_object_id AND c.column_id = cc.parent_column_id
WHERE (cc.parent_object_id = OBJECT_ID('dbo.Projects') AND c.name = 'ProjectType')
   OR (cc.parent_object_id = OBJECT_ID('dbo.Units') AND c.name = 'UnitType');
EXEC (@Drop);

UPDATE dbo.Projects SET ProjectType = 'Commercial Building' WHERE ProjectType = 'Mixed';
ALTER TABLE dbo.Projects ADD CHECK (ProjectType IN ('Row Houses', 'Apartments', 'Commercial Building'));
ALTER TABLE dbo.Units ADD CHECK (UnitType IN ('Row House', 'Flat', 'Shop', 'Office'));

COMMIT TRANSACTION;
PRINT 'Done. Now run every procedure again: ./deploy.sh Procedures';
