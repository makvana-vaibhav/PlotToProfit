-- A material that has been bought cannot be deleted: the database refuses.
CREATE OR ALTER PROCEDURE dbo.spMaterialsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @MaterialId INT = NULL,
    @MaterialName NVARCHAR(100) = NULL,
    @MeasureUnit NVARCHAR(15) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Materials WHERE MaterialId = @MaterialId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Material not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Materials (BuilderId, MaterialName, MeasureUnit) VALUES (@BuilderId, @MaterialName, @MeasureUnit);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Materials SET MaterialName = @MaterialName, MeasureUnit = @MeasureUnit
            WHERE MaterialId = @MaterialId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Material not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @MaterialId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Materials WHERE MaterialId = @MaterialId;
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
