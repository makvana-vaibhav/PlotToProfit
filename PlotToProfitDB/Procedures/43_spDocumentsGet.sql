-- Papers of one land, one project or one approval, in the order they were added.
-- @ProjectId gives the project's own papers (drawings), not the papers of its approvals.
-- StoredName is for the API only, which never sends it on.
CREATE OR ALTER PROCEDURE dbo.spDocumentsGet
    @BuilderId INT,
    @DocumentId INT = NULL,
    @LandId INT = NULL,
    @ProjectId INT = NULL,
    @ApprovalId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT d.DocumentId, d.LandId, d.ProjectId, d.ApprovalId, d.Title, d.IsVerified, d.FileName, d.StoredName,
           d.ContentType, d.FileSize, d.CreatedAt
    FROM dbo.Documents d
    LEFT JOIN dbo.Approvals a ON a.ApprovalId = d.ApprovalId
    LEFT JOIN dbo.Lands l ON l.LandId = ISNULL(d.LandId, a.LandId)
    LEFT JOIN dbo.Projects p ON p.ProjectId = ISNULL(d.ProjectId, a.ProjectId)
    WHERE ISNULL(l.BuilderId, p.BuilderId) = @BuilderId
      AND (@DocumentId IS NULL OR d.DocumentId = @DocumentId)
      AND (@LandId IS NULL OR d.LandId = @LandId)
      AND (@ProjectId IS NULL OR d.ProjectId = @ProjectId)
      AND (@ApprovalId IS NULL OR d.ApprovalId = @ApprovalId)
    ORDER BY d.DocumentId;
END
