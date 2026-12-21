-- A builder signs up and sees everything of their own (Projects.BuilderId), nothing of another builder.
-- A supervisor works on one project only, so a Supervisor row must have a ProjectId; the project
-- also says which builder they work for.
CREATE TABLE dbo.Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    PhoneNumber NVARCHAR(15) NOT NULL UNIQUE,
    Email NVARCHAR(254) NULL,          -- checked with a code; needed to reset a forgotten password
    PasswordHash NVARCHAR(255) NOT NULL,
    Role NVARCHAR(20) NOT NULL CHECK (Role IN ('Builder', 'Supervisor')),
    ProjectId INT NULL REFERENCES dbo.Projects(ProjectId),
    IsActive BIT NOT NULL DEFAULT (1),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Users_SupervisorProject CHECK (Role = 'Builder' OR ProjectId IS NOT NULL)
);

-- One account per email. Older logins and supervisors may not have one yet.
CREATE UNIQUE INDEX UQ_Users_Email ON dbo.Users (Email) WHERE Email IS NOT NULL;

-- Projects and Users point at each other, so this key can only be added now.
ALTER TABLE dbo.Projects ADD CONSTRAINT FK_Projects_Builder FOREIGN KEY (BuilderId) REFERENCES dbo.Users(UserId);
