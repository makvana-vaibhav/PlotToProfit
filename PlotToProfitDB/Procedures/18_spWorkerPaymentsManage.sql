-- Advances during the week and wage payments. These settle the worker's balance;
-- they are not a project cost (the cost is the wage earned in Attendance).
-- An advance may be more than the worker has earned so far: the balance then goes below 0.
CREATE OR ALTER PROCEDURE dbo.spWorkerPaymentsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @PaymentId INT = NULL,
    @WorkerId INT = NULL,
    @PaymentDate DATE = NULL,
    @PaymentType NVARCHAR(10) = NULL,
    @Amount DECIMAL(10,2) = NULL,
    @Notes NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.WorkerPayments wp JOIN dbo.Workers w ON w.WorkerId = wp.WorkerId
                           WHERE wp.PaymentId = @PaymentId AND w.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Payment not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE') AND NOT EXISTS (SELECT 1 FROM dbo.Workers WHERE WorkerId = @WorkerId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Worker not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.WorkerPayments (WorkerId, PaymentDate, PaymentType, Amount, Notes)
            VALUES (@WorkerId, @PaymentDate, @PaymentType, @Amount, @Notes);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.WorkerPayments
            SET WorkerId = @WorkerId, PaymentDate = @PaymentDate, PaymentType = @PaymentType,
                Amount = @Amount, Notes = @Notes
            WHERE PaymentId = @PaymentId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Payment not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @PaymentId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.WorkerPayments WHERE PaymentId = @PaymentId;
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
