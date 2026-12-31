-- Workers with their all-time balance: Earned (from attendance) - Paid (advances and wages).
-- A negative balance means the worker has been given more than they have earned so far.
-- Workers are not tied to a project, so a supervisor sees every worker of their builder (the sheet shows where
-- each one was marked).
-- @ShowMoney = 0 is used for a supervisor: the wage and the balance come back empty.
CREATE OR ALTER PROCEDURE dbo.spWorkersGet
    @BuilderId INT,
    @WorkerId INT = NULL,
    @IsActive BIT = NULL,
    @Search NVARCHAR(100) = NULL,
    @ShowMoney BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT w.WorkerId, w.FullName, w.PhoneNumber, w.Skill, w.IsActive, w.CreatedAt,
           CASE WHEN @ShowMoney = 1 THEN w.DailyWage END AS DailyWage,
           CASE WHEN @ShowMoney = 1 THEN ISNULL(e.Earned, 0) END AS Earned,
           CASE WHEN @ShowMoney = 1 THEN ISNULL(pd.Paid, 0) END AS Paid,
           CASE WHEN @ShowMoney = 1 THEN ISNULL(e.Earned, 0) - ISNULL(pd.Paid, 0) END AS Balance,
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
