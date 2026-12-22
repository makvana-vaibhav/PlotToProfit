-- Each row house, flat or shop: the thing that is sold.
-- AreaSqFt decides the unit's share of the common costs, so it must be more than 0.
-- Status: Available -> Booked (a sale is saved) -> Sold (the sale deed is registered).
CREATE TABLE dbo.Units (
    UnitId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    UnitNumber NVARCHAR(20) NOT NULL,
    UnitType NVARCHAR(10) NOT NULL CHECK (UnitType IN ('Row House', 'Flat', 'Shop', 'Office')),
    Wing NVARCHAR(20) NULL,
    FloorNumber INT NULL CHECK (FloorNumber >= 0),
    AreaSqFt DECIMAL(10,2) NOT NULL CHECK (AreaSqFt > 0),
    Status NVARCHAR(10) NOT NULL DEFAULT ('Available') CHECK (Status IN ('Available', 'Booked', 'Sold')),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Units_Project_Number UNIQUE (ProjectId, UnitNumber)
);
