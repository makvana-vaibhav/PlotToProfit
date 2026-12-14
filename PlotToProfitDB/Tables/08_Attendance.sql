-- One row per worker per day. DailyWage is copied from Workers when the day is first marked,
-- so a later pay rise does not change old days. WageEarned is worked out by the database.
CREATE TABLE dbo.Attendance (
    AttendanceId INT IDENTITY(1,1) PRIMARY KEY,
    WorkerId INT NOT NULL REFERENCES dbo.Workers(WorkerId),
    ProjectId INT NOT NULL REFERENCES dbo.Projects(ProjectId),
    AttendanceDate DATE NOT NULL,
    Status NVARCHAR(10) NOT NULL CHECK (Status IN ('Present', 'Half Day', 'Absent')),
    DailyWage DECIMAL(10,2) NOT NULL CHECK (DailyWage > 0),
    WageEarned AS CAST(CASE Status WHEN 'Present' THEN DailyWage
                                   WHEN 'Half Day' THEN DailyWage / 2
                                   ELSE 0 END AS DECIMAL(10,2)) PERSISTED,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT UQ_Attendance_Worker_Date UNIQUE (WorkerId, AttendanceDate)
);
