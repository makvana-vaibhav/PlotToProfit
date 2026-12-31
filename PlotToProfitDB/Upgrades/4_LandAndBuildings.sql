-- Upgrades a version 1 database (the land is part of the project, units have a wing) to version 2 (land, then
-- projects on part of it, then buildings, then units). Nothing is lost, and every unit costs exactly what it did.
--   - Every project gets a land of its own, "<project> land", with the seller, area, price and date that were on the
--     project; the project uses all of it. Where the area was empty it is worked out from the units (sq ft / 9),
--     or is 1, and the land's Notes say so.
--   - Every wing becomes a building ("A" becomes "Block A"). Units without a wing go in one building together:
--     "Row Houses" or "Main Building". Its floors are the highest floor of its units, plus the ground floor.
--     Row houses have no floor in version 2, so a 0 there becomes empty.
--   - A building of a completed project is completed. For the others nobody recorded how many floors are
--     built, so that starts at 0: set it under Buildings.
--   - Accountants are possible, a purchase can wait for its rate, and a cost can be for one building.
--   - Every land gets the usual list of papers, and every land and project its list of approvals, all still to be
--     ticked off (also for a completed project: what was approved was never recorded).
-- A new database does not need this: Tables/ already has it.
--
-- Make a backup first. Stop the API, run ./deploy.sh Upgrades/4_LandAndBuildings.sql once, then ./deploy.sh Functions,
-- then ./deploy.sh Procedures (both are needed, in this order), then start the new API.
-- It is one transaction: if a step fails, everything stays as it was.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF OBJECT_ID('dbo.Lands') IS NOT NULL
    THROW 50000, 'This database already has lands and buildings. Nothing was changed.', 1;
IF COL_LENGTH('dbo.Projects', 'BuilderId') IS NULL OR COL_LENGTH('dbo.Users', 'Email') IS NULL OR OBJECT_ID('dbo.Quotations') IS NOT NULL
   OR NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.Units') AND definition LIKE '%Office%')
    THROW 50000, 'Run Upgrades/1, 2 and 3 first. Nothing was changed.', 1;
IF EXISTS (SELECT 1 FROM dbo.Units WHERE FloorNumber > 199)
    THROW 50000, 'A unit has a floor above 199, and a building can have 200 floors. Correct that unit first. Nothing was changed.', 1;

BEGIN TRANSACTION;

-- ===== New tables, the same as in Tables/ =====
CREATE TABLE dbo.Lands (
    LandId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL REFERENCES dbo.Users(UserId),
    LandName NVARCHAR(150) NOT NULL,
    SellerName NVARCHAR(150) NULL,
    SellerPhone NVARCHAR(15) NULL,
    Location NVARCHAR(300) NULL,
    SurveyNumber NVARCHAR(50) NULL,
    AreaSqYd DECIMAL(12,2) NOT NULL CHECK (AreaSqYd > 0),
    Price DECIMAL(12,2) NOT NULL DEFAULT (0) CHECK (Price >= 0),
    OtherCharges DECIMAL(12,2) NOT NULL DEFAULT (0) CHECK (OtherCharges >= 0),
    PurchaseDate DATE NULL,
    Notes NVARCHAR(500) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Lands_Builder_Name UNIQUE (BuilderId, LandName)
);
CREATE TABLE dbo.Buildings (
    BuildingId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    BuildingName NVARCHAR(50) NOT NULL,
    BuildingType NVARCHAR(20) NOT NULL CHECK (BuildingType IN ('Apartment Block', 'Commercial Block', 'Row Houses')),
    FloorCount INT NOT NULL CHECK (FloorCount BETWEEN 1 AND 200),
    FloorsBuilt INT NOT NULL DEFAULT (0),
    Status NVARCHAR(20) NOT NULL DEFAULT ('Planned')
        CHECK (Status IN ('Planned', 'Under Construction', 'Completed')),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Buildings_Project_Name UNIQUE (ProjectId, BuildingName),
    CONSTRAINT CK_Buildings_FloorsBuilt CHECK (FloorsBuilt BETWEEN 0 AND FloorCount)
);
CREATE TABLE dbo.Approvals (
    ApprovalId INT IDENTITY(1,1) PRIMARY KEY,
    LandId INT NULL REFERENCES dbo.Lands(LandId),
    ProjectId INT NULL REFERENCES dbo.Projects(ProjectId),
    ApprovalName NVARCHAR(100) NOT NULL,
    Authority NVARCHAR(150) NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT ('Not Applied')
        CHECK (Status IN ('Not Applied', 'Applied', 'Approved', 'Rejected')),
    AppliedDate DATE NULL,
    ApprovedDate DATE NULL,
    ApprovalNumber NVARCHAR(50) NULL,
    ValidTill DATE NULL,
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Approvals_OneOwner CHECK ((LandId IS NULL AND ProjectId IS NOT NULL) OR (LandId IS NOT NULL AND ProjectId IS NULL))
);
CREATE TABLE dbo.Documents (
    DocumentId INT IDENTITY(1,1) PRIMARY KEY,
    LandId INT NULL REFERENCES dbo.Lands(LandId),
    ProjectId INT NULL REFERENCES dbo.Projects(ProjectId),
    ApprovalId INT NULL REFERENCES dbo.Approvals(ApprovalId),
    Title NVARCHAR(100) NOT NULL,
    IsVerified BIT NOT NULL DEFAULT (0),
    FileName NVARCHAR(200) NULL,
    StoredName NVARCHAR(100) NULL,
    ContentType NVARCHAR(100) NULL,
    FileSize INT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Documents_OneOwner CHECK (
        CASE WHEN LandId IS NULL THEN 0 ELSE 1 END
      + CASE WHEN ProjectId IS NULL THEN 0 ELSE 1 END
      + CASE WHEN ApprovalId IS NULL THEN 0 ELSE 1 END = 1)
);
CREATE TABLE dbo.Funds (
    FundId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL REFERENCES dbo.Users(UserId),
    EntryDate DATE NOT NULL,
    EntryType NVARCHAR(20) NOT NULL CHECK (EntryType IN ('Own Money In', 'Own Money Out', 'Loan Received', 'Loan Repaid', 'Loan Interest')),
    PartyName NVARCHAR(150) NULL,
    Amount DECIMAL(12,2) NOT NULL CHECK (Amount > 0),
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);

-- ===== New columns: empty for now, filled in below =====
ALTER TABLE dbo.Projects ADD LandId INT NULL, LandAreaUsedSqYd DECIMAL(12,2) NULL;
ALTER TABLE dbo.Units ADD BuildingId INT NULL, Configuration NVARCHAR(30) NULL, AskingPrice DECIMAL(12,2) NULL CHECK (AskingPrice >= 0);
ALTER TABLE dbo.MaterialPurchases ADD BuildingId INT NULL REFERENCES dbo.Buildings(BuildingId);
ALTER TABLE dbo.Expenses ADD BuildingId INT NULL REFERENCES dbo.Buildings(BuildingId);
ALTER TABLE dbo.Users ADD BuilderId INT NULL REFERENCES dbo.Users(UserId);
GO

-- GO starts a new batch, which can already use the new columns. If the step before it failed, stop here too.
IF @@TRANCOUNT = 0 THROW 50000, 'An earlier step failed, so this one is skipped. Nothing was changed.', 1;

-- ===== One land for each project =====
INSERT INTO dbo.Lands (BuilderId, LandName, SellerName, Location, AreaSqYd, Price, PurchaseDate, Notes)
SELECT p.BuilderId, LEFT(p.ProjectName, 145) + ' land', p.LandOwnerName, p.Location,
       COALESCE(p.LandAreaSqYd, a.FromUnits, 1), p.LandPrice, p.LandPurchaseDate,
       CASE WHEN p.LandAreaSqYd IS NOT NULL THEN NULL
            WHEN a.FromUnits IS NOT NULL THEN 'The land area was not filled in, so it was worked out from the area of the units. Correct it here first, and then in the project.'
            ELSE 'The land area was not filled in, so it is 1 for now. Correct it here first, and then in the project.' END
FROM dbo.Projects p
OUTER APPLY (SELECT NULLIF(CAST(SUM(u.AreaSqFt) / 9 AS DECIMAL(12,2)), 0) AS FromUnits FROM dbo.Units u WHERE u.ProjectId = p.ProjectId) a
ORDER BY p.ProjectId;

-- A project name is unique for a builder, so this land name finds the right one.
UPDATE p SET LandId = l.LandId, LandAreaUsedSqYd = l.AreaSqYd
FROM dbo.Projects p
JOIN dbo.Lands l ON l.BuilderId = p.BuilderId AND l.LandName = LEFT(p.ProjectName, 145) + ' land';

-- ===== One building for each wing, and one for the units without a wing =====
-- First the name for each unit; units with the same name are in the same building ("A", "a " and "Block A" are one).
SELECT u.UnitId, u.ProjectId, u.UnitType, u.FloorNumber,
       CASE WHEN w.Wing IS NULL THEN CASE WHEN p.ProjectType = 'Row Houses' THEN 'Row Houses' ELSE 'Main Building' END
            WHEN LEN(w.Wing) <= 2 THEN 'Block ' + w.Wing
            ELSE w.Wing END AS BuildingName
INTO #UnitBuildings
FROM dbo.Units u
JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
CROSS APPLY (SELECT NULLIF(LTRIM(RTRIM(u.Wing)), '') AS Wing) w;

INSERT INTO dbo.Buildings (ProjectId, BuildingName, BuildingType, FloorCount, FloorsBuilt, Status)
SELECT p.ProjectId, b.BuildingName, b.BuildingType, b.FloorCount,
       CASE WHEN p.Status = 'Completed' THEN b.FloorCount ELSE 0 END,
       CASE p.Status WHEN 'Planning' THEN 'Planned' ELSE p.Status END
FROM (
    SELECT n.ProjectId, MIN(n.BuildingName) AS BuildingName, ISNULL(MAX(n.FloorNumber), 0) + 1 AS FloorCount,
           CASE WHEN SUM(CASE WHEN n.UnitType = 'Row House' THEN 1 ELSE 0 END) > 0
                 AND SUM(CASE WHEN n.UnitType = 'Flat' THEN 1 ELSE 0 END) = 0
                 AND ISNULL(MAX(n.FloorNumber), 0) = 0 THEN 'Row Houses'
                WHEN MAX(pr.ProjectType) = 'Commercial Building'
                  OR SUM(CASE WHEN n.UnitType IN ('Shop', 'Office') THEN 0 ELSE 1 END) = 0 THEN 'Commercial Block'
                ELSE 'Apartment Block' END AS BuildingType
    FROM #UnitBuildings n
    JOIN dbo.Projects pr ON pr.ProjectId = n.ProjectId
    GROUP BY n.ProjectId, n.BuildingName
) b
JOIN dbo.Projects p ON p.ProjectId = b.ProjectId
ORDER BY p.ProjectId, b.BuildingName;

UPDATE u SET BuildingId = b.BuildingId,
             FloorNumber = CASE WHEN b.BuildingType = 'Row Houses' THEN NULL ELSE u.FloorNumber END
FROM dbo.Units u
JOIN #UnitBuildings n ON n.UnitId = u.UnitId
JOIN dbo.Buildings b ON b.ProjectId = n.ProjectId AND b.BuildingName = n.BuildingName;
DROP TABLE #UnitBuildings;

-- ===== A supervisor works for the builder of their project =====
UPDATE u SET BuilderId = p.BuilderId
FROM dbo.Users u
JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
WHERE u.Role = 'Supervisor';

-- ===== The checklists (the same as in Procedures/47_spChecklistAdd.sql, which is not there yet) =====
INSERT INTO dbo.Documents (LandId, Title)
SELECT l.LandId, v.Title
FROM dbo.Lands l
CROSS JOIN (VALUES (1, 'Sale deed'), (2, '7/12 and 8A extract'), (3, 'Title clearance report'), (4, 'NA order'),
                   (5, 'Property tax receipt'), (6, 'Seller''s ID proof')) v (SortNo, Title)
ORDER BY l.LandId, v.SortNo;

INSERT INTO dbo.Approvals (LandId, ApprovalName) SELECT LandId, 'NA permission' FROM dbo.Lands ORDER BY LandId;

INSERT INTO dbo.Approvals (ProjectId, ApprovalName)
SELECT p.ProjectId, v.ApprovalName
FROM dbo.Projects p
JOIN (VALUES (1, 'Development permission (plan approval)', 0), (2, 'RERA registration', 0), (3, 'Environment clearance', 1),
             (4, 'Fire NOC', 1), (5, 'Lift licence', 1), (6, 'Electricity connection', 0),
             (7, 'Water and drainage connection', 0), (8, 'BU permission', 0)) v (SortNo, ApprovalName, OnlyBlocks)
  ON v.OnlyBlocks = 0 OR p.ProjectType <> 'Row Houses'
ORDER BY p.ProjectId, v.SortNo;

-- ===== The old columns and rules go =====
-- SQL Server made up the names of most rules on them, so look the names up first.
ALTER TABLE dbo.Users DROP CONSTRAINT CK_Users_SupervisorProject;
DECLARE @Drop NVARCHAR(MAX) = '';
SELECT @Drop = @Drop + 'ALTER TABLE dbo.' + OBJECT_NAME(r.TableId) + ' DROP CONSTRAINT ' + QUOTENAME(r.Name) + ';'
FROM (SELECT parent_object_id AS TableId, parent_column_id AS ColumnId, name AS Name FROM sys.check_constraints
      UNION ALL
      SELECT parent_object_id, parent_column_id, name FROM sys.default_constraints
      UNION ALL
      SELECT f.parent_object_id, f.parent_column_id, OBJECT_NAME(f.constraint_object_id) FROM sys.foreign_key_columns f) r
JOIN sys.columns c ON c.object_id = r.TableId AND c.column_id = r.ColumnId
WHERE (r.TableId = OBJECT_ID('dbo.Projects') AND c.name IN ('LandOwnerName', 'LandAreaSqYd', 'LandPrice', 'LandPurchaseDate'))
   OR (r.TableId = OBJECT_ID('dbo.MaterialPurchases') AND c.name = 'Rate')
   OR (r.TableId = OBJECT_ID('dbo.Users') AND c.name IN ('Role', 'ProjectId'));
EXEC (@Drop);

ALTER TABLE dbo.Projects DROP COLUMN LandOwnerName, LandAreaSqYd, LandPrice, LandPurchaseDate;
ALTER TABLE dbo.Units DROP COLUMN Wing;
ALTER TABLE dbo.MaterialPurchases DROP COLUMN Amount;   -- worked out from Rate, so it has to go before Rate can change
ALTER TABLE dbo.MaterialPurchases ALTER COLUMN Rate DECIMAL(10,2) NULL;
GO

IF @@TRANCOUNT = 0 THROW 50000, 'An earlier step failed, so this one is skipped. Nothing was changed.', 1;

-- ===== The new rules =====
ALTER TABLE dbo.Projects ALTER COLUMN LandId INT NOT NULL;
ALTER TABLE dbo.Projects ALTER COLUMN LandAreaUsedSqYd DECIMAL(12,2) NOT NULL;
ALTER TABLE dbo.Projects ADD FOREIGN KEY (LandId) REFERENCES dbo.Lands(LandId), CHECK (LandAreaUsedSqYd > 0);

ALTER TABLE dbo.Units ALTER COLUMN BuildingId INT NOT NULL;
ALTER TABLE dbo.Units ADD FOREIGN KEY (BuildingId) REFERENCES dbo.Buildings(BuildingId);

ALTER TABLE dbo.MaterialPurchases ADD Amount AS CAST(Quantity * Rate AS DECIMAL(12,2)) PERSISTED;
ALTER TABLE dbo.MaterialPurchases ADD CHECK (Rate > 0), CONSTRAINT CK_MaterialPurchases_OneTag CHECK (BuildingId IS NULL OR UnitId IS NULL);
ALTER TABLE dbo.Expenses ADD CONSTRAINT CK_Expenses_OneTag CHECK (BuildingId IS NULL OR UnitId IS NULL);

ALTER TABLE dbo.Users ADD
    CHECK (Role IN ('Builder', 'Accountant', 'Supervisor')),
    CONSTRAINT FK_Users_Project FOREIGN KEY (ProjectId) REFERENCES dbo.Projects(ProjectId),
    CONSTRAINT CK_Users_SupervisorProject CHECK (Role <> 'Supervisor' OR ProjectId IS NOT NULL),
    CONSTRAINT CK_Users_BuilderId CHECK ((Role = 'Builder' AND BuilderId IS NULL) OR (Role <> 'Builder' AND BuilderId IS NOT NULL));

COMMIT TRANSACTION;
PRINT 'Done. Now run every function and then every procedure again: ./deploy.sh Functions, then ./deploy.sh Procedures';
