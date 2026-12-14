-- Each material bought. UnitId is filled only when it was bought for one unit
-- (tiles for RH-07); empty means it was for the whole project and is shared by size.
-- Amount is worked out by the database, so it always equals Quantity x Rate.
CREATE TABLE dbo.MaterialPurchases (
    PurchaseId INT IDENTITY(1,1) PRIMARY KEY,
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    UnitId INT NULL REFERENCES dbo.Units(UnitId),
    MaterialId INT NOT NULL REFERENCES dbo.Materials(MaterialId),
    PurchaseDate DATE NOT NULL,
    Quantity DECIMAL(10,2) NOT NULL CHECK (Quantity > 0),
    Rate DECIMAL(10,2) NOT NULL CHECK (Rate > 0),
    Amount AS CAST(Quantity * Rate AS DECIMAL(12,2)) PERSISTED,
    SupplierName NVARCHAR(150) NULL,
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
