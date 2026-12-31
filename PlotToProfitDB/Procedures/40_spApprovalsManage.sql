-- Government approvals of a land or of a project (exactly one of the two).
-- UPDATE never moves an approval to another land or project.
-- DELETE takes its papers with it. OldFiles lists the stored files the API must delete (see spLandsManage).
CREATE OR ALTER PROCEDURE dbo.spApprovalsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @ApprovalId INT = NULL,
    @LandId INT = NULL,
    @ProjectId INT = NULL,
    @ApprovalName NVARCHAR(100) = NULL,
    @Authority NVARCHAR(150) = NULL,
    @Status NVARCHAR(20) = 'Not Applied',
    @AppliedDate DATE = NULL,
    @ApprovedDate DATE = NULL,
    @ApprovalNumber NVARCHAR(50) = NULL,
    @ValidTill DATE = NULL,
    @Notes NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @OldFiles NVARCHAR(MAX) = NULL;
    BEGIN TRY
        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Approvals a
                           LEFT JOIN dbo.Lands l ON l.LandId = a.LandId
                           LEFT JOIN dbo.Projects p ON p.ProjectId = a.ProjectId
                           WHERE a.ApprovalId = @ApprovalId AND ISNULL(l.BuilderId, p.BuilderId) = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Approval not found.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
            RETURN;
        END

        IF @Action = 'INSERT' AND @LandId IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM dbo.Lands WHERE LandId = @LandId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Land not found.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
            RETURN;
        END

        IF @Action = 'INSERT' AND @ProjectId IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Approvals (LandId, ProjectId, ApprovalName, Authority, Status, AppliedDate, ApprovedDate, ApprovalNumber, ValidTill, Notes)
            VALUES (@LandId, @ProjectId, @ApprovalName, @Authority, ISNULL(@Status, 'Not Applied'), @AppliedDate, @ApprovedDate, @ApprovalNumber, @ValidTill, @Notes);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Approvals
            SET ApprovalName = @ApprovalName, Authority = @Authority, Status = ISNULL(@Status, 'Not Applied'), AppliedDate = @AppliedDate,
                ApprovedDate = @ApprovedDate, ApprovalNumber = @ApprovalNumber, ValidTill = @ValidTill, Notes = @Notes
            WHERE ApprovalId = @ApprovalId;
            SELECT 1 AS Success, 'Updated.' AS Message, @ApprovalId AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            BEGIN TRANSACTION;
            DECLARE @Papers TABLE (StoredName NVARCHAR(100));
            DELETE FROM dbo.Documents OUTPUT deleted.StoredName INTO @Papers WHERE ApprovalId = @ApprovalId;
            DELETE FROM dbo.Approvals WHERE ApprovalId = @ApprovalId;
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
