-- The 6-digit codes (OTP) sent by email: to sign up, to reset a forgotten password and to add or change
-- an email address. Only a hash of the code is kept. A code works once, for 10 minutes, and stops
-- working after 5 wrong tries (dbo.spEmailCodeUse). Old rows are deleted by dbo.spEmailCodeCreate.
CREATE TABLE dbo.EmailCodes (
    EmailCodeId INT IDENTITY(1,1) PRIMARY KEY,
    Email NVARCHAR(254) NOT NULL,
    Purpose NVARCHAR(20) NOT NULL CHECK (Purpose IN ('SignUp', 'ResetPassword', 'ChangeEmail')),
    UserId INT NULL REFERENCES dbo.Users(UserId) ON DELETE CASCADE,   -- only for ChangeEmail: whose email it will be
    CodeHash CHAR(64) NOT NULL,
    WrongTries INT NOT NULL DEFAULT (0),
    ExpiresAt DATETIME2 NOT NULL,
    UsedAt DATETIME2 NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);

CREATE INDEX IX_EmailCodes_Email ON dbo.EmailCodes (Email, Purpose, EmailCodeId);
