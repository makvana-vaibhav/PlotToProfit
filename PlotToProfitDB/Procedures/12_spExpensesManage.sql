-- Same rule as purchases: an expense can be for one building or one unit of its project (dbo.fnCostTagProblem).
CREATE OR ALTER PROCEDURE dbo.spExpensesManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @ExpenseId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingId INT = NULL,
    @UnitId INT = NULL,
    @ExpenseDate DATE = NULL,
    @Category NVARCHAR(30) = NULL,
    @Description NVARCHAR(255) = NULL,
    @Amount DECIMAL(12,2) = NULL,
    @PaidTo NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Expenses x JOIN dbo.Projects p ON p.ProjectId = x.ProjectId
                           WHERE x.ExpenseId = @ExpenseId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Expense not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE') AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE')
        BEGIN
            DECLARE @Problem NVARCHAR(200) = dbo.fnCostTagProblem(@ProjectId, @BuildingId, @UnitId);
            IF @Problem IS NOT NULL
            BEGIN
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
                RETURN;
            END
            -- A cost is for one building OR one unit. The unit already says which building it is in.
            IF @UnitId IS NOT NULL SET @BuildingId = NULL;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Expenses (ProjectId, BuildingId, UnitId, ExpenseDate, Category, Description, Amount, PaidTo)
            VALUES (@ProjectId, @BuildingId, @UnitId, @ExpenseDate, @Category, @Description, @Amount, @PaidTo);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Expenses
            SET ProjectId = @ProjectId, BuildingId = @BuildingId, UnitId = @UnitId, ExpenseDate = @ExpenseDate, Category = @Category,
                Description = @Description, Amount = @Amount, PaidTo = @PaidTo
            WHERE ExpenseId = @ExpenseId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Expense not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @ExpenseId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Expenses WHERE ExpenseId = @ExpenseId;
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id;
        END
    END TRY
    BEGIN CATCH
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
