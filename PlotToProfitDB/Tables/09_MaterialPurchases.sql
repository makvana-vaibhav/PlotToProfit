-- Each material bought. It belongs to a project and, when it was bought for only one building or one unit
-- (tiles for RH-07), to that one: BuildingId or UnitId, never both. With both empty it was for the
-- whole project. Shared costs are divided by size (see dbo.fnUnitCosts).
-- A supervisor records what arrived without its price, so Rate can be empty until the bill comes.
-- Amount is worked out by the database, so it always equals Quantity x Rate; without a rate it is
-- empty and counts as 0.
CREATE TABLE dbo.MaterialPurchases (
    PurchaseId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    BuildingId INT NULL REFERENCES dbo.Buildings(BuildingId),
    UnitId INT NULL REFERENCES dbo.Units(UnitId),
    MaterialId INT NOT NULL REFERENCES dbo.Materials(MaterialId),
    PurchaseDate DATE NOT NULL,
    Quantity DECIMAL(10,2) NOT NULL CHECK (Quantity > 0),
    Rate DECIMAL(10,2) NULL CHECK (Rate > 0),
    Amount AS CAST(Quantity * Rate AS DECIMAL(12,2)) PERSISTED,
    SupplierName NVARCHAR(150) NULL,
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_MaterialPurchases_OneTag CHECK (BuildingId IS NULL OR UnitId IS NULL)
);
