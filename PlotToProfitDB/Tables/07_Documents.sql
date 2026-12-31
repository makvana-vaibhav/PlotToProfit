-- A paper of a land (sale deed, 7/12...), of a project (drawings) or of an approval (the certificate).
-- A row can be there before its file: that is how the checklist of land papers works.
-- The file itself is kept in the API's uploads folder under a random name (StoredName). FileName is what
-- it was called on the person's computer, and is only shown, never used to find the file.
CREATE TABLE dbo.Documents (
    DocumentId INT IDENTITY(1,1) PRIMARY KEY,
    LandId INT NULL REFERENCES dbo.Lands(LandId),
    ProjectId INT NULL REFERENCES dbo.Projects(ProjectId),
    ApprovalId INT NULL REFERENCES dbo.Approvals(ApprovalId),
    Title NVARCHAR(100) NOT NULL,
    IsVerified BIT NOT NULL DEFAULT (0),
    FileName NVARCHAR(200) NULL,
    StoredName NVARCHAR(100) NULL,
    ContentType NVARCHAR(100) NULL,
    FileSize INT NULL,                    -- in bytes
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    -- For a land, a project or an approval: exactly one of them
    CONSTRAINT CK_Documents_OneOwner CHECK (
        CASE WHEN LandId IS NULL THEN 0 ELSE 1 END
      + CASE WHEN ProjectId IS NULL THEN 0 ELSE 1 END
      + CASE WHEN ApprovalId IS NULL THEN 0 ELSE 1 END = 1)
);
