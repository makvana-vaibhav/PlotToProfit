-- Money received from a buyer. A payment can't be more than what the buyer still owes,
-- and can't be dated before the sale.
CREATE OR ALTER PROCEDURE dbo.spSalePaymentsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @SalePaymentId INT = NULL,
    @SaleId INT = NULL,
    @PaymentDate DATE = NULL,
    @Amount DECIMAL(12,2) = NULL,
    @PaymentMode NVARCHAR(10) = NULL,
    @Notes NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action IN ('INSERT', 'UPDATE')
           AND NOT EXISTS (SELECT 1 FROM dbo.Sales s JOIN dbo.Units u ON u.UnitId = s.UnitId JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
                           WHERE s.SaleId = @SaleId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Sale not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.SalePayments sp JOIN dbo.Sales s ON s.SaleId = sp.SaleId
                           JOIN dbo.Units u ON u.UnitId = s.UnitId JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
                           WHERE sp.SalePaymentId = @SalePaymentId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Payment not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE')
        BEGIN
            -- On UPDATE the payment being changed is left out of "already received".
            DECLARE @Balance DECIMAL(12,2), @SaleDate DATE;
            SELECT @Balance = s.SalePrice - ISNULL(SUM(sp.Amount), 0), @SaleDate = s.SaleDate
            FROM dbo.Sales s
            LEFT JOIN dbo.SalePayments sp ON sp.SaleId = s.SaleId AND sp.SalePaymentId <> ISNULL(@SalePaymentId, 0)
            WHERE s.SaleId = @SaleId
            GROUP BY s.SalePrice, s.SaleDate;

            IF @Balance IS NULL
            BEGIN
                SELECT 0 AS Success, 'Sale not found.' AS Message, NULL AS Id;
                RETURN;
            END
            IF @PaymentDate < @SaleDate
            BEGIN
                SELECT 0 AS Success, 'The payment date can''t be before the sale date.' AS Message, NULL AS Id;
                RETURN;
            END
            IF @Amount > @Balance
            BEGIN
                SELECT 0 AS Success, 'This is more than the buyer still owes.' AS Message, NULL AS Id;
                RETURN;
            END
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.SalePayments (SaleId, PaymentDate, Amount, PaymentMode, Notes)
            VALUES (@SaleId, @PaymentDate, @Amount, @PaymentMode, @Notes);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.SalePayments
            SET PaymentDate = @PaymentDate, Amount = @Amount, PaymentMode = @PaymentMode, Notes = @Notes
            WHERE SalePaymentId = @SalePaymentId AND SaleId = @SaleId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Payment not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @SalePaymentId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.SalePayments WHERE SalePaymentId = @SalePaymentId;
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
