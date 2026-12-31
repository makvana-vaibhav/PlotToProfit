-- Government permissions: NA permission for a land; plan approval, RERA, BU and the others for a project.
-- The usual ones are filled in when a land or project is added (dbo.spChecklistAdd).
-- The fee is an ordinary expense in the category 'Approvals', so it is never counted twice.
CREATE TABLE dbo.Approvals (
    ApprovalId INT IDENTITY(1,1) PRIMARY KEY,
    LandId INT NULL REFERENCES dbo.Lands(LandId),
    ProjectId INT NULL REFERENCES dbo.Projects(ProjectId),
    ApprovalName NVARCHAR(100) NOT NULL,
    Authority NVARCHAR(150) NULL,
    Status NVARCHAR(20) NOT NULL DEFAULT ('Not Applied')
        CHECK (Status IN ('Not Applied', 'Applied', 'Approved', 'Rejected')),
    AppliedDate DATE NULL,
    ApprovedDate DATE NULL,
    ApprovalNumber NVARCHAR(50) NULL,
    ValidTill DATE NULL,
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    -- For a land or for a project: exactly one of them
    CONSTRAINT CK_Approvals_OneOwner CHECK ((LandId IS NULL AND ProjectId IS NOT NULL) OR (LandId IS NOT NULL AND ProjectId IS NULL))
);
