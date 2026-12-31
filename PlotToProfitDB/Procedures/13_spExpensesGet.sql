-- Expenses with the project, building and unit names. All filters are optional.
-- BuildingId works as in spMaterialPurchasesGet: the building itself, or the building of the unit.
CREATE OR ALTER PROCEDURE dbo.spExpensesGet
    @BuilderId INT,
    @ExpenseId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingId INT = NULL,
    @UnitId INT = NULL,
    @Category NVARCHAR(30) = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT e.ExpenseId, e.ProjectId, p.ProjectName, b.BuildingId, b.BuildingName, e.UnitId, u.UnitNumber,
           e.ExpenseDate, e.Category, e.Description, e.Amount, e.PaidTo, e.CreatedAt
    FROM dbo.Expenses e
    JOIN dbo.Projects p ON p.ProjectId = e.ProjectId
    LEFT JOIN dbo.Units u ON u.UnitId = e.UnitId
    LEFT JOIN dbo.Buildings b ON b.BuildingId = ISNULL(e.BuildingId, u.BuildingId)
    WHERE p.BuilderId = @BuilderId
      AND (@ExpenseId IS NULL OR e.ExpenseId = @ExpenseId)
      AND (@ProjectId IS NULL OR e.ProjectId = @ProjectId)
      AND (@BuildingId IS NULL OR b.BuildingId = @BuildingId)
      AND (@UnitId IS NULL OR e.UnitId = @UnitId)
      AND (@Category IS NULL OR e.Category = @Category)
      AND (@FromDate IS NULL OR e.ExpenseDate >= @FromDate)
      AND (@ToDate IS NULL OR e.ExpenseDate <= @ToDate)
    ORDER BY e.ExpenseDate DESC, e.ExpenseId DESC;
END
