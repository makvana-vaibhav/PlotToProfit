-- Upgrades a database made BEFORE email codes (no Users.Email). Nothing is deleted. People who already
-- have a login keep it, and can add an email on their Profile page.
-- A new database does not need this: Tables/ already has it. A database without the BuilderId columns
-- needs Upgrades/1_BuildersOwnData.sql first.
--
-- Stop the API, run ./deploy.sh Upgrades/2_EmailCodes.sql once, then ./deploy.sh Procedures, then start the new API.
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.Users', 'Email') IS NOT NULL
    THROW 50000, 'This database already has Users.Email. Nothing was changed.', 1;
IF COL_LENGTH('dbo.Projects', 'BuilderId') IS NULL
    THROW 50000, 'Run Upgrades/1_BuildersOwnData.sql first. Nothing was changed.', 1;

BEGIN TRANSACTION;
ALTER TABLE dbo.Users ADD Email NVARCHAR(254) NULL;
GO

CREATE UNIQUE INDEX UQ_Users_Email ON dbo.Users (Email) WHERE Email IS NOT NULL;

-- The same as Tables/15_EmailCodes.sql
CREATE TABLE dbo.EmailCodes (
    EmailCodeId INT IDENTITY(1,1) PRIMARY KEY,
    Email NVARCHAR(254) NOT NULL,
    Purpose NVARCHAR(20) NOT NULL CHECK (Purpose IN ('SignUp', 'ResetPassword', 'ChangeEmail')),
    UserId INT NULL REFERENCES dbo.Users(UserId) ON DELETE CASCADE,
    CodeHash CHAR(64) NOT NULL,
    WrongTries INT NOT NULL DEFAULT (0),
    ExpiresAt DATETIME2 NOT NULL,
    UsedAt DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
CREATE INDEX IX_EmailCodes_Email ON dbo.EmailCodes (Email, Purpose, EmailCodeId);
COMMIT TRANSACTION;
PRINT 'Done. Now run every procedure again: ./deploy.sh Procedures';
