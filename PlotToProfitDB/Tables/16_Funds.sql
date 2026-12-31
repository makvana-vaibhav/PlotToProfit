-- The builder's own money and loans, for the whole business and not for one project. This is cash, NOT a
-- unit cost: it only counts in the cash report (dbo.spReportCash).
CREATE TABLE dbo.Funds (
    FundId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL REFERENCES dbo.Users(UserId),
    EntryDate DATE NOT NULL,
    EntryType NVARCHAR(20) NOT NULL CHECK (EntryType IN ('Own Money In', 'Own Money Out', 'Loan Received', 'Loan Repaid', 'Loan Interest')),
    PartyName NVARCHAR(150) NULL,         -- the bank or person
    Amount DECIMAL(12,2) NOT NULL CHECK (Amount > 0),
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
