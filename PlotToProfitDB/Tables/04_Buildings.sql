-- One building of a project: Block A, Block B, or a line of row houses.
-- Commercial + Residential is one building with both: shops or offices on the lower floors, flats above.
-- FloorCount counts the ground floor: G+4 is 5, and its floors are 0 to 4. For Row Houses it is the
-- storeys of each house, and the units have no floor.
-- FloorsBuilt and Status show how far the work is; the 3D view draws the rest as an outline.
CREATE TABLE dbo.Buildings (
    BuildingId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    BuildingName NVARCHAR(50) NOT NULL,
    BuildingType NVARCHAR(30) NOT NULL CHECK (BuildingType IN ('Residential Block', 'Commercial Block', 'Commercial + Residential', 'Row Houses')),
    FloorCount INT NOT NULL CHECK (FloorCount BETWEEN 1 AND 200),
    FloorsBuilt INT NOT NULL DEFAULT (0),
    Status NVARCHAR(20) NOT NULL DEFAULT ('Planned')
        CHECK (Status IN ('Planned', 'Under Construction', 'Completed')),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Buildings_Project_Name UNIQUE (ProjectId, BuildingName),
    CONSTRAINT CK_Buildings_FloorsBuilt CHECK (FloorsBuilt BETWEEN 0 AND FloorCount)
);
