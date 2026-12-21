-- A project is saved with its land details in one go (one form on the screen).
-- A project that has units, costs or a supervisor cannot be deleted: the database refuses.
-- A quotation the project was made from goes back to Approved (and loses its link) when the project is deleted.
CREATE OR ALTER PROCEDURE dbo.spProjectsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @ProjectId INT = NULL,
    @ProjectName NVARCHAR(150) = NULL,
    @ProjectType NVARCHAR(20) = NULL,
    @Location NVARCHAR(300) = NULL,
    @LandOwnerName NVARCHAR(150) = NULL,
    @LandAreaSqYd DECIMAL(12,2) = NULL,
    @LandPrice DECIMAL(12,2) = 0,
    @LandPurchaseDate DATE = NULL,
    @StartDate DATE = NULL,
    @Status NVARCHAR(20) = 'Planning'
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Projects (BuilderId, ProjectName, ProjectType, Location, LandOwnerName, LandAreaSqYd,
                                      LandPrice, LandPurchaseDate, StartDate, Status)
            VALUES (@BuilderId, @ProjectName, @ProjectType, @Location, @LandOwnerName, @LandAreaSqYd,
                    ISNULL(@LandPrice, 0), @LandPurchaseDate, @StartDate, ISNULL(@Status, 'Planning'));
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Projects
            SET ProjectName = @ProjectName, ProjectType = @ProjectType, Location = @Location,
                LandOwnerName = @LandOwnerName, LandAreaSqYd = @LandAreaSqYd, LandPrice = ISNULL(@LandPrice, 0),
                LandPurchaseDate = @LandPurchaseDate, StartDate = @StartDate, Status = ISNULL(@Status, 'Planning')
            WHERE ProjectId = @ProjectId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @ProjectId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            BEGIN TRANSACTION;
            UPDATE dbo.Quotations SET Status = 'Approved', ProjectId = NULL, UpdatedAt = SYSUTCDATETIME()
            WHERE ProjectId = @ProjectId;
            DELETE FROM dbo.Projects WHERE ProjectId = @ProjectId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id;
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
