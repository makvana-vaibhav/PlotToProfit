-- Every cost that is not a material or a daily wage. BuildingId and UnitId follow the same rule as
-- MaterialPurchases: a lift is for one building, POP work can be for one unit, both empty = whole project.
-- 'Land Charges' (levelling, filling...) is counted with the land in the cost report;
-- 'Finishing Work' and 'Labour Contract' cover jobs given out for a fixed price.
CREATE TABLE dbo.Expenses (
    ExpenseId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    BuildingId INT NULL REFERENCES dbo.Buildings(BuildingId),
    UnitId INT NULL REFERENCES dbo.Units(UnitId),
    ExpenseDate DATE NOT NULL,
    Category NVARCHAR(30) NOT NULL CHECK (Category IN ('Land Charges', 'Finishing Work', 'Labour Contract',
        'Transport', 'Electricity & Water', 'Approvals', 'Other')),
    Description NVARCHAR(255) NOT NULL,
    Amount DECIMAL(12,2) NOT NULL CHECK (Amount > 0),
    PaidTo NVARCHAR(150) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Expenses_OneTag CHECK (BuildingId IS NULL OR UnitId IS NULL)
);
