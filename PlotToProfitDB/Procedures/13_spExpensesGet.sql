-- Expenses with the project and unit names. All filters are optional.
CREATE OR ALTER PROCEDURE dbo.spExpensesGet
    @BuilderId INT,
    @ExpenseId INT = NULL,
    @ProjectId INT = NULL,
    @UnitId INT = NULL,
    @Category NVARCHAR(30) = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT e.ExpenseId, e.ProjectId, p.ProjectName, e.UnitId, u.UnitNumber,
           e.ExpenseDate, e.Category, e.Description, e.Amount, e.PaidTo, e.CreatedAt
    FROM dbo.Expenses e
    JOIN dbo.Projects p ON p.ProjectId = e.ProjectId
    LEFT JOIN dbo.Units u ON u.UnitId = e.UnitId
    WHERE p.BuilderId = @BuilderId
      AND (@ExpenseId IS NULL OR e.ExpenseId = @ExpenseId)
      AND (@ProjectId IS NULL OR e.ProjectId = @ProjectId)
      AND (@UnitId IS NULL OR e.UnitId = @UnitId)
      AND (@Category IS NULL OR e.Category = @Category)
      AND (@FromDate IS NULL OR e.ExpenseDate >= @FromDate)
      AND (@ToDate IS NULL OR e.ExpenseDate <= @ToDate)
    ORDER BY e.ExpenseDate DESC, e.ExpenseId DESC;
END
