-- Two uses:
--   1. The sheet: pass @SheetDate and @ProjectId. One row per active worker (plus any inactive
--      worker already marked here that day) with their status at this project, or the project
--      they were marked at instead (MarkedAtProjectName), so the sheet can show them as taken.
--   2. History: leave @SheetDate empty and filter by worker, project and dates.
CREATE OR ALTER PROCEDURE dbo.spAttendanceGet
    @BuilderId INT,
    @SheetDate DATE = NULL,
    @ProjectId INT = NULL,
    @WorkerId INT = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @SheetDate IS NOT NULL
    BEGIN
        SELECT w.WorkerId, w.FullName, w.Skill, w.IsActive,
               a.AttendanceId,
               CASE WHEN a.ProjectId = @ProjectId THEN a.Status END AS Status,
               ISNULL(a.DailyWage, w.DailyWage) AS DailyWage,
               CASE WHEN a.ProjectId = @ProjectId THEN a.WageEarned END AS WageEarned,
               CASE WHEN a.ProjectId <> @ProjectId THEN a.ProjectId END AS MarkedAtProjectId,
               CASE WHEN a.ProjectId <> @ProjectId THEN p.ProjectName END AS MarkedAtProjectName
        FROM dbo.Workers w
        LEFT JOIN dbo.Attendance a ON a.WorkerId = w.WorkerId AND a.AttendanceDate = @SheetDate
        LEFT JOIN dbo.Projects p ON p.ProjectId = a.ProjectId
        WHERE w.BuilderId = @BuilderId AND (w.IsActive = 1 OR a.ProjectId = @ProjectId)
        ORDER BY w.FullName;
        RETURN;
    END

    SELECT a.AttendanceId, a.WorkerId, w.FullName, w.Skill, a.ProjectId, p.ProjectName,
           a.AttendanceDate, a.Status, a.DailyWage, a.WageEarned, a.CreatedAt
    FROM dbo.Attendance a
    JOIN dbo.Workers w ON w.WorkerId = a.WorkerId
    JOIN dbo.Projects p ON p.ProjectId = a.ProjectId
    WHERE p.BuilderId = @BuilderId
      AND (@WorkerId IS NULL OR a.WorkerId = @WorkerId)
      AND (@ProjectId IS NULL OR a.ProjectId = @ProjectId)
      AND (@FromDate IS NULL OR a.AttendanceDate >= @FromDate)
      AND (@ToDate IS NULL OR a.AttendanceDate <= @ToDate)
    ORDER BY a.AttendanceDate DESC, w.FullName;
END
