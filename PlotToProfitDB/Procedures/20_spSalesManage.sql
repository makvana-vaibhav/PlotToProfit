-- Selling a unit:
--   INSERT: only an Available unit can be sold. Saving the sale makes the unit Booked.
--   UPDATE: buyer details, date and price. The unit can't be changed (delete and add again),
--           and the price can't go below the money already received.
--   DELETE: only when no payment has been received. The unit becomes Available again.
-- "Mark as sold" is spUnitsManage 'STATUS'.
CREATE OR ALTER PROCEDURE dbo.spSalesManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @SaleId INT = NULL,
    @UnitId INT = NULL,
    @BuyerName NVARCHAR(150) = NULL,
    @BuyerPhone NVARCHAR(15) = NULL,
    @BuyerAddress NVARCHAR(300) = NULL,
    @SaleDate DATE = NULL,
    @SalePrice DECIMAL(12,2) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action = 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Units x JOIN dbo.Projects p ON p.ProjectId = x.ProjectId
                           WHERE x.UnitId = @UnitId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Unit not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Sales s JOIN dbo.Units u ON u.UnitId = s.UnitId JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
                           WHERE s.SaleId = @SaleId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Sale not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.Units WHERE UnitId = @UnitId AND Status = 'Available')
            BEGIN
                SELECT 0 AS Success, 'Only an available unit can be sold.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;
                INSERT INTO dbo.Sales (UnitId, BuyerName, BuyerPhone, BuyerAddress, SaleDate, SalePrice)
                VALUES (@UnitId, @BuyerName, @BuyerPhone, @BuyerAddress, @SaleDate, @SalePrice);
                DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
                UPDATE dbo.Units SET Status = 'Booked' WHERE UnitId = @UnitId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Sale saved. The unit is now Booked.' AS Message, @NewId AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            IF @SalePrice < (SELECT ISNULL(SUM(Amount), 0) FROM dbo.SalePayments WHERE SaleId = @SaleId)
            BEGIN
                SELECT 0 AS Success, 'The price can''t be less than the money already received.' AS Message, NULL AS Id;
                RETURN;
            END

            UPDATE dbo.Sales
            SET BuyerName = @BuyerName, BuyerPhone = @BuyerPhone, BuyerAddress = @BuyerAddress,
                SaleDate = @SaleDate, SalePrice = @SalePrice
            WHERE SaleId = @SaleId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Sale not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @SaleId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.SalePayments WHERE SaleId = @SaleId)
            BEGIN
                SELECT 0 AS Success, 'This sale has payments. Delete the payments first.' AS Message, NULL AS Id;
                RETURN;
            END

            DECLARE @SoldUnitId INT = (SELECT UnitId FROM dbo.Sales WHERE SaleId = @SaleId);
            IF @SoldUnitId IS NULL
            BEGIN
                SELECT 0 AS Success, 'Sale not found.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;
                DELETE FROM dbo.Sales WHERE SaleId = @SaleId;
                UPDATE dbo.Units SET Status = 'Available' WHERE UnitId = @SoldUnitId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Sale deleted. The unit is Available again.' AS Message, NULL AS Id;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id;
        END
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
