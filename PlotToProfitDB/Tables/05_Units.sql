-- Each row house, flat, shop or office: the thing that is sold.
-- AreaSqFt decides the unit's share of the building's and the project's costs, so it must be more than 0.
-- FloorNumber is 0 for the ground floor, and empty for a row house (see dbo.fnFloorProblem).
-- Status: Available -> Booked (a sale is saved) -> Sold (the sale deed is registered).
CREATE TABLE dbo.Units (
    UnitId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    BuildingId INT NOT NULL REFERENCES dbo.Buildings(BuildingId),   -- always a building of the same project
    UnitNumber NVARCHAR(20) NOT NULL,
    UnitType NVARCHAR(10) NOT NULL CHECK (UnitType IN ('Row House', 'Flat', 'Shop', 'Office')),
    Configuration NVARCHAR(30) NULL,      -- 2BHK, 3BHK, Corner shop...
    FloorNumber INT NULL CHECK (FloorNumber >= 0),
    AreaSqFt DECIMAL(10,2) NOT NULL CHECK (AreaSqFt > 0),
    AskingPrice DECIMAL(12,2) NULL CHECK (AskingPrice >= 0),
    Status NVARCHAR(10) NOT NULL DEFAULT ('Available') CHECK (Status IN ('Available', 'Booked', 'Sold')),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Units_Project_Number UNIQUE (ProjectId, UnitNumber)
);
