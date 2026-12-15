-- The units a quotation plans, one row per group of the same size and price,
-- e.g. "A-01 to A-09, Flat, 1,000 sq ft, expected price 30,00,000 each".
-- The unit numbers are Prefix + FromNumber ... FromNumber + UnitCount - 1, padded like
-- spUnitsManage 'BULK' does (see dbo.fnQuotationUnitNumbers), so converting gives the same numbers.
-- SalePrice is the expected selling price of EACH unit in the group.
CREATE TABLE dbo.QuotationUnits (
    QuotationUnitId INT IDENTITY(1,1) PRIMARY KEY,
    QuotationId INT NOT NULL REFERENCES dbo.Quotations(QuotationId),
    UnitType NVARCHAR(10) NOT NULL CHECK (UnitType IN ('Row House', 'Flat', 'Shop')),
    Prefix NVARCHAR(15) NULL,
    FromNumber INT NOT NULL DEFAULT (1) CHECK (FromNumber >= 0),
    UnitCount INT NOT NULL CHECK (UnitCount BETWEEN 1 AND 500),
    AreaSqFt DECIMAL(10,2) NOT NULL CHECK (AreaSqFt > 0),
    SalePrice DECIMAL(12,2) NOT NULL DEFAULT (0) CHECK (SalePrice >= 0),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
