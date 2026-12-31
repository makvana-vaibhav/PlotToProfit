-- The names of the project and building types, from version 2 to now:
--   - "Commercial + Residential" is new: a project, or one building, with shops or offices on the lower
--     floors and flats above.
--   - A project of type Apartments becomes a Residential Complex, and an Apartment Block a Residential Block.
--     Only the name changes. Nothing else of a project or building is touched, so every cost stays the same.
-- A new database does not need this: Tables/ already has it.
--
-- Stop the API, run ./deploy.sh Upgrades/5_ProjectTypes.sql once, then ./deploy.sh Functions and ./deploy.sh Procedures,
-- then start the new API and the new website together: the old ones don't know the new names.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF OBJECT_ID('dbo.Buildings') IS NULL
    THROW 50000, 'Run Upgrades/4_LandAndBuildings.sql first. Nothing was changed.', 1;
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.Projects') AND definition LIKE '%Residential Complex%')
    THROW 50000, 'This database already has the new type names. Nothing was changed.', 1;

BEGIN TRANSACTION;

-- SQL Server made up the names of the CHECK rules on the type columns, so look them up first.
DECLARE @Drop NVARCHAR(MAX) = '';
SELECT @Drop = @Drop + 'ALTER TABLE dbo.' + OBJECT_NAME(cc.parent_object_id) + ' DROP CONSTRAINT ' + QUOTENAME(cc.name) + ';'
FROM sys.check_constraints cc
JOIN sys.columns c ON c.object_id = cc.parent_object_id AND c.column_id = cc.parent_column_id
WHERE (cc.parent_object_id = OBJECT_ID('dbo.Projects') AND c.name = 'ProjectType')
   OR (cc.parent_object_id = OBJECT_ID('dbo.Buildings') AND c.name = 'BuildingType');
EXEC (@Drop);

-- "Commercial + Residential" is longer than the 20 letters there were
ALTER TABLE dbo.Projects ALTER COLUMN ProjectType NVARCHAR(30) NOT NULL;
ALTER TABLE dbo.Buildings ALTER COLUMN BuildingType NVARCHAR(30) NOT NULL;

UPDATE dbo.Projects SET ProjectType = 'Residential Complex' WHERE ProjectType = 'Apartments';
UPDATE dbo.Buildings SET BuildingType = 'Residential Block' WHERE BuildingType = 'Apartment Block';

ALTER TABLE dbo.Projects ADD CHECK (ProjectType IN ('Row Houses', 'Residential Complex', 'Commercial Building', 'Commercial + Residential'));
ALTER TABLE dbo.Buildings ADD CHECK (BuildingType IN ('Residential Block', 'Commercial Block', 'Commercial + Residential', 'Row Houses'));

COMMIT TRANSACTION;
PRINT 'Done. Now run every function and then every procedure again: ./deploy.sh Functions, then ./deploy.sh Procedures';
