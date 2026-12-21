-- A quotation (estimate) made BEFORE a project starts: the planned project, its land and how much
-- contingency to keep. Its units are in QuotationUnits and its estimated costs in QuotationItems.
--
-- Estimates are kept completely apart from the actual costs: nothing here is read by
-- dbo.fnUnitCosts, the reports or the dashboard figures, and converting a quotation copies
-- only the project details and the units, never an estimated cost.
--
-- Status: Draft -> Approved -> Converted (a project was made from it; ProjectId is then set).
-- ContingencyPercent is kept aside on top of the construction and other costs.
CREATE TABLE dbo.Quotations (
    QuotationId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL REFERENCES dbo.Users(UserId),
    QuotationName NVARCHAR(150) NOT NULL,
    ProjectType NVARCHAR(20) NOT NULL CHECK (ProjectType IN ('Row Houses', 'Apartments', 'Mixed')),
    Location NVARCHAR(300) NULL,
    LandAreaSqYd DECIMAL(12,2) NULL CHECK (LandAreaSqYd > 0),
    LandPrice DECIMAL(12,2) NOT NULL DEFAULT (0) CHECK (LandPrice >= 0),
    ContingencyPercent DECIMAL(5,2) NOT NULL DEFAULT (5) CHECK (ContingencyPercent BETWEEN 0 AND 50),
    Notes NVARCHAR(500) NULL,
    Status NVARCHAR(10) NOT NULL DEFAULT ('Draft') CHECK (Status IN ('Draft', 'Approved', 'Converted')),
    ProjectId INT NULL REFERENCES dbo.Projects(ProjectId),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    UpdatedAt DATETIME2 NULL,
    -- A converted quotation always points at its project, and only a converted one does.
    CONSTRAINT CK_Quotations_Project CHECK ((Status = 'Converted' AND ProjectId IS NOT NULL)
                                         OR (Status <> 'Converted' AND ProjectId IS NULL))
);
