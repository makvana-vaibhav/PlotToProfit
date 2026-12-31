-- Papers of a land, a project or an approval (exactly one of the three). The API keeps the files; this
-- table only remembers their names.
--   'FILE'  a file was uploaded for this paper: remember it. A file that was there before is replaced.
--   DELETE  removes the row and its file.
-- OldFiles is the stored file that nobody needs any more: the API deletes it (see spLandsManage).
CREATE OR ALTER PROCEDURE dbo.spDocumentsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @DocumentId INT = NULL,
    @LandId INT = NULL,
    @ProjectId INT = NULL,
    @ApprovalId INT = NULL,
    @Title NVARCHAR(100) = NULL,
    @IsVerified BIT = 0,
    @FileName NVARCHAR(200) = NULL,
    @StoredName NVARCHAR(100) = NULL,
    @ContentType NVARCHAR(100) = NULL,
    @FileSize INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @OldFiles NVARCHAR(MAX) = NULL;
    DECLARE @Gone TABLE (StoredName NVARCHAR(100));
    BEGIN TRY
        -- A paper belongs to a builder through its land, its project, or the land or project of its approval.
        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Documents d
                           LEFT JOIN dbo.Approvals a ON a.ApprovalId = d.ApprovalId
                           LEFT JOIN dbo.Lands l ON l.LandId = ISNULL(d.LandId, a.LandId)
                           LEFT JOIN dbo.Projects p ON p.ProjectId = ISNULL(d.ProjectId, a.ProjectId)
                           WHERE d.DocumentId = @DocumentId AND ISNULL(l.BuilderId, p.BuilderId) = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Paper not found.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            DECLARE @Problem NVARCHAR(200) = CASE
                WHEN @LandId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Lands WHERE LandId = @LandId AND BuilderId = @BuilderId)
                    THEN 'Land not found.'
                WHEN @ProjectId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
                    THEN 'Project not found.'
                WHEN @ApprovalId IS NOT NULL
                     AND NOT EXISTS (SELECT 1 FROM dbo.Approvals a
                                     LEFT JOIN dbo.Lands l ON l.LandId = a.LandId
                                     LEFT JOIN dbo.Projects p ON p.ProjectId = a.ProjectId
                                     WHERE a.ApprovalId = @ApprovalId AND ISNULL(l.BuilderId, p.BuilderId) = @BuilderId)
                    THEN 'Approval not found.' END;
            IF @Problem IS NOT NULL
            BEGIN
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id, @OldFiles AS OldFiles;
                RETURN;
            END

            INSERT INTO dbo.Documents (LandId, ProjectId, ApprovalId, Title) VALUES (@LandId, @ProjectId, @ApprovalId, @Title);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Documents SET Title = @Title, IsVerified = ISNULL(@IsVerified, 0) WHERE DocumentId = @DocumentId;
            SELECT 1 AS Success, 'Updated.' AS Message, @DocumentId AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'FILE'
        BEGIN
            -- OUTPUT gives the name that was there before, in the same step, so two uploads at once can't lose a file.
            UPDATE dbo.Documents
            SET FileName = @FileName, StoredName = @StoredName, ContentType = @ContentType, FileSize = @FileSize
            OUTPUT deleted.StoredName INTO @Gone
            WHERE DocumentId = @DocumentId;
            SET @OldFiles = (SELECT StoredName FROM @Gone);
            SELECT 1 AS Success, 'File saved.' AS Message, @DocumentId AS Id, @OldFiles AS OldFiles;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Documents OUTPUT deleted.StoredName INTO @Gone WHERE DocumentId = @DocumentId;
            SET @OldFiles = (SELECT StoredName FROM @Gone);
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id, @OldFiles AS OldFiles;
        END
    END TRY
    BEGIN CATCH
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id, CAST(NULL AS NVARCHAR(MAX)) AS OldFiles;
    END CATCH
END
