-- One project, with the land it is built on. The land is part of the project
-- (no separate table) because one project is always built on one piece of land.
-- BuilderId is whose project it is: every builder who signs up sees only their own. Units, purchases,
-- expenses, attendance, sales and supervisors belong to a builder through their project.
-- LandPrice is a common cost: it is shared between the units by size (see dbo.fnUnitCosts).
CREATE TABLE dbo.Projects (
    ProjectId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL,   -- foreign key to Users: added in 02_Users.sql, once that table exists
    ProjectName NVARCHAR(150) NOT NULL,
    ProjectType NVARCHAR(20) NOT NULL CHECK (ProjectType IN ('Row Houses', 'Apartments', 'Commercial Building')),
    Location NVARCHAR(300) NULL,
    LandOwnerName NVARCHAR(150) NULL,
    LandAreaSqYd DECIMAL(12,2) NULL CHECK (LandAreaSqYd > 0),
    LandPrice DECIMAL(12,2) NOT NULL DEFAULT (0) CHECK (LandPrice >= 0),
    LandPurchaseDate DATE NULL,
    StartDate DATE NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT ('Planning')
        CHECK (Status IN ('Planning', 'Under Construction', 'Completed')),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Projects_Builder_Name UNIQUE (BuilderId, ProjectName)
);
