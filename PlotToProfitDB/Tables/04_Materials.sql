-- Each builder's own list of materials (a new builder starts with the usual ones, see dbo.spSignUp). MeasureUnit is free text (Bag, Piece, Brass, Kg, Box, Sq Ft, Litre...)
-- so the builder can add a material that is counted some other way, such as sand by the ton.
CREATE TABLE dbo.Materials (
    MaterialId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL REFERENCES dbo.Users(UserId),
    MaterialName NVARCHAR(100) NOT NULL,
    MeasureUnit NVARCHAR(15) NOT NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Materials_Builder_Name UNIQUE (BuilderId, MaterialName)
);
