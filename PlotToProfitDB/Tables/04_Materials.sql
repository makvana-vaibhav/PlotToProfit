-- The list of materials. MeasureUnit is free text (Bag, Piece, Brass, Kg, Box, Sq Ft, Litre...)
-- so the builder can add a material that is counted some other way, such as sand by the ton.
CREATE TABLE dbo.Materials (
    MaterialId INT IDENTITY(1,1) PRIMARY KEY,
    MaterialName NVARCHAR(100) NOT NULL UNIQUE,
    MeasureUnit NVARCHAR(15) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
