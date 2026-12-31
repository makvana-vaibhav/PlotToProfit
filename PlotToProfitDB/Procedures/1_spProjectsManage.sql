-- A project uses part of one land, or all of it. Together the projects on a land can't use more than its area.
-- A new project gets its checklist of approvals straight away.
--   DELETE: refused when it has units, costs or users. Otherwise its approvals, papers and empty
--           buildings go with it, and OldFiles lists the stored files the API must delete (see spLandsManage).
CREATE OR ALTER PROCEDURE dbo.spProjectsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @ProjectId INT = NULL,
    @ProjectName NVARCHAR(150) = NULL,
    @ProjectType NVARCHAR(20) = NULL,
    @Location NVARCHAR(300) = NULL,
    @LandId INT = NULL,
    @LandAreaUsedSqYd DECIMAL(12,2) = NULL,
    @StartDate DATE = NULL,
    @Status NVARCHAR(20) = 'Planning'
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @OldFiles NVARCHAR(MAX) = NULL;
    BEGIN TRY
        IF @Action <> 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE')
        BEGIN
            IF @Action = 'INSERT' SET @ProjectId = NULL;

            BEGIN TRANSACTION;

            -- UPDLOCK keeps this land for us until the end: a second request for the same land waits here, and
            -- then sees what we used. Without it, two projects saved at the same moment could both get
            -- the last piece of land.
            DECLARE @Area DECIMAL(12,2) = (SELECT AreaSqYd FROM dbo.Lands WITH (UPDLOCK, HOLDLOCK)
                                           WHERE LandId = @LandId AND BuilderId = @BuilderId);
            DECLARE @Left DECIMAL(14,2) = @Area - (SELECT ISNULL(SUM(LandAreaUsedSqYd), 0) FROM dbo.Projects
                                                   WHERE LandId = @LandId AND ProjectId <> ISNULL(@ProjectId, 0));
            DECLARE @Problem NVARCHAR(200) =
                CASE WHEN @Area IS NULL THEN 'Land not found.'
                     WHEN @LandAreaUsedSqYd > @Left AND @Left = 0 THEN 'All of this land is already used by other projects.'
                     WHEN @LandAreaUsedSqYd > @Left THEN 'Only ' + FORMAT(@Left, '#,##0.##', 'en-IN') + ' sq yd of this land is left.' END;
            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id, @OldFiles AS OldFiles;
                RETURN;
            END

            IF @Action = 'INSERT'
            BEGIN
                INSERT INTO dbo.Projects (BuilderId, LandId, LandAreaUsedSqYd, ProjectName, ProjectType, Location, StartDate, Status)
                VALUES (@BuilderId, @LandId, @LandAreaUsedSqYd, @ProjectName, @ProjectType, @Location, @StartDate, ISNULL(@Status, 'Planning'));
                SET @ProjectId = CAST(SCOPE_IDENTITY() AS INT);
                EXEC dbo.spChecklistAdd @ProjectId = @ProjectId;
            END
            ELSE
                UPDATE dbo.Projects
                SET LandId = @LandId, LandAreaUsedSqYd = @LandAreaUsedSqYd, ProjectName = @ProjectName, ProjectType = @ProjectType,
                    Location = @Location, StartDate = @StartDate, Status = ISNULL(@Status, 'Planning')
                WHERE ProjectId = @ProjectId;

            COMMIT TRANSACTION;
            SELECT 1 AS Success, CASE @Action WHEN 'INSERT' THEN 'Created.' ELSE 'Updated.' END AS Message, @ProjectId AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.Units WHERE ProjectId = @ProjectId)
               OR EXISTS (SELECT 1 FROM dbo.MaterialPurchases WHERE ProjectId = @ProjectId)
               OR EXISTS (SELECT 1 FROM dbo.Expenses WHERE ProjectId = @ProjectId)
               OR EXISTS (SELECT 1 FROM dbo.Attendance WHERE ProjectId = @ProjectId)
               OR EXISTS (SELECT 1 FROM dbo.Users WHERE ProjectId = @ProjectId)
            BEGIN
                SELECT 0 AS Success, 'This project has units, costs or users, so it can''t be deleted.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
                RETURN;
            END

            BEGIN TRANSACTION;
            -- The papers of the project, and the papers of its approvals
            DECLARE @Papers TABLE (DocumentId INT PRIMARY KEY, StoredName NVARCHAR(100));
            INSERT INTO @Papers
            SELECT DocumentId, StoredName FROM dbo.Documents
            WHERE ProjectId = @ProjectId OR ApprovalId IN (SELECT ApprovalId FROM dbo.Approvals WHERE ProjectId = @ProjectId);

            DELETE FROM dbo.Documents WHERE DocumentId IN (SELECT DocumentId FROM @Papers);
            DELETE FROM dbo.Approvals WHERE ProjectId = @ProjectId;
            DELETE FROM dbo.Buildings WHERE ProjectId = @ProjectId;
            DELETE FROM dbo.Projects WHERE ProjectId = @ProjectId;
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
