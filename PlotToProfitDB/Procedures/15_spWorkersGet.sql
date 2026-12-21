-- Workers with their all-time balance: Earned (from attendance) - Paid (advances and wages).
-- A negative balance means the worker has been given more than they have earned so far.
-- Workers are not tied to a project, so a supervisor sees every worker of their builder (the sheet shows where
-- each one was marked).
CREATE OR ALTER PROCEDURE dbo.spWorkersGet
    @BuilderId INT,
    @WorkerId INT = NULL,
    @IsActive BIT = NULL,
    @Search NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT w.WorkerId, w.FullName, w.PhoneNumber, w.Skill, w.DailyWage, w.IsActive, w.CreatedAt,
           ISNULL(e.Earned, 0) AS Earned,
           ISNULL(pd.Paid, 0) AS Paid,
           ISNULL(e.Earned, 0) - ISNULL(pd.Paid, 0) AS Balance,
           e.LastWorkedOn
    FROM dbo.Workers w
    LEFT JOIN (SELECT WorkerId, SUM(WageEarned) AS Earned,
                      MAX(CASE WHEN Status <> 'Absent' THEN AttendanceDate END) AS LastWorkedOn
               FROM dbo.Attendance GROUP BY WorkerId) e ON e.WorkerId = w.WorkerId
    LEFT JOIN (SELECT WorkerId, SUM(Amount) AS Paid
               FROM dbo.WorkerPayments GROUP BY WorkerId) pd ON pd.WorkerId = w.WorkerId
    WHERE w.BuilderId = @BuilderId
      AND (@WorkerId IS NULL OR w.WorkerId = @WorkerId)
      AND (@IsActive IS NULL OR w.IsActive = @IsActive)
      AND (@Search IS NULL OR w.FullName LIKE '%' + @Search + '%' OR w.PhoneNumber LIKE '%' + @Search + '%')
    ORDER BY w.IsActive DESC, w.FullName;
END
