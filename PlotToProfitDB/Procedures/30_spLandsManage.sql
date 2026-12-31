-- Lands. A new land gets its checklist of papers and its NA permission straight away.
--   UPDATE: the area can't become less than what the projects on it already use.
--   DELETE: refused when a project is built on it. Otherwise its papers and approvals go with it, and
--           OldFiles lists the stored files that nobody needs any more (separated by |): the API deletes them.
CREATE OR ALTER PROCEDURE dbo.spLandsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @LandId INT = NULL,
    @LandName NVARCHAR(150) = NULL,
    @SellerName NVARCHAR(150) = NULL,
    @SellerPhone NVARCHAR(15) = NULL,
    @Location NVARCHAR(300) = NULL,
    @SurveyNumber NVARCHAR(50) = NULL,
    @AreaSqYd DECIMAL(12,2) = NULL,
    @Price DECIMAL(12,2) = 0,
    @OtherCharges DECIMAL(12,2) = 0,
    @PurchaseDate DATE = NULL,
    @Notes NVARCHAR(500) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @OldFiles NVARCHAR(MAX) = NULL;
    BEGIN TRY
        IF @Action <> 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Lands WHERE LandId = @LandId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Land not found.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            BEGIN TRANSACTION;
            INSERT INTO dbo.Lands (BuilderId, LandName, SellerName, SellerPhone, Location, SurveyNumber, AreaSqYd,
                                   Price, OtherCharges, PurchaseDate, Notes)
            VALUES (@BuilderId, @LandName, @SellerName, @SellerPhone, @Location, @SurveyNumber, @AreaSqYd,
                    ISNULL(@Price, 0), ISNULL(@OtherCharges, 0), @PurchaseDate, @Notes);
            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
            EXEC dbo.spChecklistAdd @LandId = @NewId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Created.' AS Message, @NewId AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            BEGIN TRANSACTION;

            -- UPDLOCK keeps this land for us until the end. spProjectsManage takes the same lock, so a project
            -- can't start using more of the land at the same moment as its area is made smaller.
            DECLARE @Locked INT = (SELECT LandId FROM dbo.Lands WITH (UPDLOCK, HOLDLOCK) WHERE LandId = @LandId);
            DECLARE @Used DECIMAL(14,2) = (SELECT ISNULL(SUM(LandAreaUsedSqYd), 0) FROM dbo.Projects WHERE LandId = @LandId);
            IF @AreaSqYd < @Used
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, 'Projects already use ' + FORMAT(@Used, '#,##0.##', 'en-IN')
                       + ' sq yd of this land, so its area can''t be less than that.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
                RETURN;
            END

            UPDATE dbo.Lands
            SET LandName = @LandName, SellerName = @SellerName, SellerPhone = @SellerPhone, Location = @Location,
                SurveyNumber = @SurveyNumber, AreaSqYd = @AreaSqYd, Price = ISNULL(@Price, 0),
                OtherCharges = ISNULL(@OtherCharges, 0), PurchaseDate = @PurchaseDate, Notes = @Notes
            WHERE LandId = @LandId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Updated.' AS Message, @LandId AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.Projects WHERE LandId = @LandId)
            BEGIN
                SELECT 0 AS Success, 'This land has projects on it, so it can''t be deleted.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
                RETURN;
            END

            BEGIN TRANSACTION;
            -- The papers of the land, and the papers of its approvals
            DECLARE @Papers TABLE (DocumentId INT PRIMARY KEY, StoredName NVARCHAR(100));
            INSERT INTO @Papers
            SELECT DocumentId, StoredName FROM dbo.Documents
            WHERE LandId = @LandId OR ApprovalId IN (SELECT ApprovalId FROM dbo.Approvals WHERE LandId = @LandId);

            DELETE FROM dbo.Documents WHERE DocumentId IN (SELECT DocumentId FROM @Papers);
            DELETE FROM dbo.Approvals WHERE LandId = @LandId;
            DELETE FROM dbo.Lands WHERE LandId = @LandId;
            COMMIT TRANSACTION;

            SET @OldFiles = (SELECT STRING_AGG(CAST(StoredName AS NVARCHAR(MAX)), '|') FROM @Papers WHERE StoredName IS NOT NULL);
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
        END
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id, CAST(NULL AS NVARCHAR(MAX)) AS OldFiles;
    END CATCH
END
