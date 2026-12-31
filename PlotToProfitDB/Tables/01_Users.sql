-- Everyone who can log in.
--   Builder:    signs up, and sees everything of their own and nothing of another builder. BuilderId is empty.
--   Accountant: enters the money on all of the builder's projects. Never sees profit.
--   Supervisor: works on one project only (ProjectId), and never sees money.
-- BuilderId says which builder an accountant or supervisor works for.
CREATE TABLE dbo.Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NULL REFERENCES dbo.Users(UserId),
    FullName NVARCHAR(100) NOT NULL,
    PhoneNumber NVARCHAR(15) NOT NULL UNIQUE,
    Email NVARCHAR(254) NULL,          -- checked with a code; needed to reset a forgotten password
    PasswordHash NVARCHAR(255) NOT NULL,
    Role NVARCHAR(20) NOT NULL CHECK (Role IN ('Builder', 'Accountant', 'Supervisor')),
    ProjectId INT NULL,                -- foreign key to Projects: added in 03_Projects.sql, once that table exists
    IsActive BIT NOT NULL DEFAULT (1),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT CK_Users_SupervisorProject CHECK (Role <> 'Supervisor' OR ProjectId IS NOT NULL),
    CONSTRAINT CK_Users_BuilderId CHECK ((Role = 'Builder' AND BuilderId IS NULL) OR (Role <> 'Builder' AND BuilderId IS NOT NULL))
);

-- One account per email. Older logins, accountants and supervisors may not have one yet.
CREATE UNIQUE INDEX UQ_Users_Email ON dbo.Users (Email) WHERE Email IS NOT NULL;
