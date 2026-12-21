-- Daily-wage workers. They work for one builder but are not tied to one project: the attendance row says where they worked that day.
CREATE TABLE dbo.Workers (
    WorkerId INT IDENTITY(1,1) PRIMARY KEY,
    BuilderId INT NOT NULL REFERENCES dbo.Users(UserId),
    FullName NVARCHAR(100) NOT NULL,
    PhoneNumber NVARCHAR(15) NULL,
    Skill NVARCHAR(30) NOT NULL CHECK (Skill IN ('Mason', 'Labourer', 'Carpenter', 'Plumber', 'Electrician',
        'Tile Fitter', 'POP Worker', 'Painter')),
    DailyWage DECIMAL(10,2) NOT NULL CHECK (DailyWage > 0),
    IsActive BIT NOT NULL DEFAULT (1),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
