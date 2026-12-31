-- A unit sold to a buyer, with the buyer's details. UnitId is unique: a unit is sold only once.
CREATE TABLE dbo.Sales (
    SaleId INT IDENTITY(1,1) PRIMARY KEY,
    UnitId INT NOT NULL UNIQUE REFERENCES dbo.Units(UnitId),
    BuyerName NVARCHAR(150) NOT NULL,
    BuyerPhone NVARCHAR(15) NOT NULL,
    BuyerAddress NVARCHAR(300) NULL,
    SaleDate DATE NOT NULL,
    SalePrice DECIMAL(12,2) NOT NULL CHECK (SalePrice > 0),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
