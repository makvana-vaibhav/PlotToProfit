-- Report R4 (and the Wages screen): what each worker earned and was paid in a date range.
--   Earned, Advances and WagesPaid are for the dates given (NULL = all time).
--   Balance is always all-time (everything earned - everything paid), so paying it
--   settles the worker completely and nobody is paid twice for the same day.
-- Lists active workers, plus inactive ones who had activity in the range or still have a balance.
CREATE OR ALTER PROCEDURE dbo.spReportWorkerDues
    @BuilderId INT,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL,
    @WorkerId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- No dates given = take everything
    SET @FromDate = ISNULL(@FromDate, '2000-01-01');
    SET @ToDate = ISNULL(@ToDate, '2100-12-31');

    -- Step 1: days and wages in the range
    WITH Worked AS (
        SELECT WorkerId,
               SUM(CASE WHEN Status = 'Present' THEN 1 ELSE 0 END) AS PresentDays,
               SUM(CASE WHEN Status = 'Half Day' THEN 1 ELSE 0 END) AS HalfDays,
               SUM(CASE WHEN Status = 'Absent' THEN 1 ELSE 0 END) AS AbsentDays,
               SUM(WageEarned) AS Earned
        FROM dbo.Attendance
        WHERE AttendanceDate BETWEEN @FromDate AND @ToDate
        GROUP BY WorkerId
    ),
    -- Step 2: payments in the range
    Paid AS (
        SELECT WorkerId,
               SUM(CASE WHEN PaymentType = 'Advance' THEN Amount ELSE 0 END) AS Advances,
               SUM(CASE WHEN PaymentType = 'Wage' THEN Amount ELSE 0 END) AS WagesPaid
        FROM dbo.WorkerPayments
        WHERE PaymentDate BETWEEN @FromDate AND @ToDate
        GROUP BY WorkerId
    ),
    -- Step 3: the all-time balance
    AllTime AS (
        SELECT w.WorkerId,
               ISNULL((SELECT SUM(WageEarned) FROM dbo.Attendance a WHERE a.WorkerId = w.WorkerId), 0)
             - ISNULL((SELECT SUM(Amount) FROM dbo.WorkerPayments wp WHERE wp.WorkerId = w.WorkerId), 0) AS Balance
        FROM dbo.Workers w
    )
    SELECT w.WorkerId, w.FullName, w.Skill, w.DailyWage, w.IsActive,
           ISNULL(wk.PresentDays, 0) AS PresentDays,
           ISNULL(wk.HalfDays, 0) AS HalfDays,
           ISNULL(wk.AbsentDays, 0) AS AbsentDays,
           ISNULL(wk.Earned, 0) AS Earned,
           ISNULL(pd.Advances, 0) AS Advances,
           ISNULL(pd.WagesPaid, 0) AS WagesPaid,
           ISNULL(pd.Advances, 0) + ISNULL(pd.WagesPaid, 0) AS Paid,
           t.Balance
    FROM dbo.Workers w
    JOIN AllTime t ON t.WorkerId = w.WorkerId
    LEFT JOIN Worked wk ON wk.WorkerId = w.WorkerId
    LEFT JOIN Paid pd ON pd.WorkerId = w.WorkerId
    WHERE w.BuilderId = @BuilderId
      AND (@WorkerId IS NULL OR w.WorkerId = @WorkerId)
      AND (w.IsActive = 1 OR wk.WorkerId IS NOT NULL OR pd.WorkerId IS NOT NULL OR t.Balance <> 0)
    ORDER BY w.FullName;
END
