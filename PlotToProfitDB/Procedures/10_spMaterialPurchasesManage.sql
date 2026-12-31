-- Amount is not a parameter: the table works it out as Quantity x Rate.
-- @Rate is empty when a supervisor records what arrived: the accountant or builder fills it in when the bill
-- comes (UPDATE). Until then the purchase counts as 0.
-- A purchase can be for one building or one unit of its project (dbo.fnCostTagProblem).
CREATE OR ALTER PROCEDURE dbo.spMaterialPurchasesManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @PurchaseId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingId INT = NULL,
    @UnitId INT = NULL,
    @MaterialId INT = NULL,
    @PurchaseDate DATE = NULL,
    @Quantity DECIMAL(10,2) = NULL,
    @Rate DECIMAL(10,2) = NULL,
    @SupplierName NVARCHAR(150) = NULL,
    @Notes NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.MaterialPurchases x JOIN dbo.Projects p ON p.ProjectId = x.ProjectId
                           WHERE x.PurchaseId = @PurchaseId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Purchase not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE') AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE') AND NOT EXISTS (SELECT 1 FROM dbo.Materials WHERE MaterialId = @MaterialId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Material not found.' AS Message, NULL AS Id;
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
            INSERT INTO dbo.MaterialPurchases (ProjectId, BuildingId, UnitId, MaterialId, PurchaseDate, Quantity, Rate, SupplierName, Notes)
            VALUES (@ProjectId, @BuildingId, @UnitId, @MaterialId, @PurchaseDate, @Quantity, @Rate, @SupplierName, @Notes);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.MaterialPurchases
            SET ProjectId = @ProjectId, BuildingId = @BuildingId, UnitId = @UnitId, MaterialId = @MaterialId, PurchaseDate = @PurchaseDate,
                Quantity = @Quantity, Rate = @Rate, SupplierName = @SupplierName, Notes = @Notes
            WHERE PurchaseId = @PurchaseId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Purchase not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @PurchaseId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.MaterialPurchases WHERE PurchaseId = @PurchaseId;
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
