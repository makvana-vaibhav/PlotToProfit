-- A piece of land the builder bought. Projects are built on parts of it: one project can use some of
-- it now, and another project the rest later. How much is used and left is worked out, never stored
-- (see dbo.spLandsGet). Its papers are in Documents, and its NA permission is in Approvals.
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
    OtherCharges DECIMAL(12,2) NOT NULL DEFAULT (0) CHECK (OtherCharges >= 0),   -- stamp duty, registration, brokerage
    PurchaseDate DATE NULL,
    Notes NVARCHAR(500) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Lands_Builder_Name UNIQUE (BuilderId, LandName)
);
