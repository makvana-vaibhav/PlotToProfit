-- Approvals with the land or project they are for and how many papers they have. All filters are optional.
-- In the order they were added, which is the order of the checklist (dbo.spChecklistAdd).
CREATE OR ALTER PROCEDURE dbo.spApprovalsGet
    @BuilderId INT,
    @ApprovalId INT = NULL,
    @ProjectId INT = NULL,
    @LandId INT = NULL,
    @Status NVARCHAR(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT a.ApprovalId, a.LandId, l.LandName, a.ProjectId, p.ProjectName, a.ApprovalName, a.Authority, a.Status,
           a.AppliedDate, a.ApprovedDate, a.ApprovalNumber, a.ValidTill, a.Notes, a.CreatedAt,
           (SELECT COUNT(*) FROM dbo.Documents d WHERE d.ApprovalId = a.ApprovalId) AS DocumentCount
    FROM dbo.Approvals a
    LEFT JOIN dbo.Lands l ON l.LandId = a.LandId
    LEFT JOIN dbo.Projects p ON p.ProjectId = a.ProjectId
    WHERE ISNULL(l.BuilderId, p.BuilderId) = @BuilderId
      AND (@ApprovalId IS NULL OR a.ApprovalId = @ApprovalId)
      AND (@ProjectId IS NULL OR a.ProjectId = @ProjectId)
      AND (@LandId IS NULL OR a.LandId = @LandId)
      AND (@Status IS NULL OR a.Status = @Status)
    ORDER BY ISNULL(p.ProjectName, l.LandName), a.ApprovalId;
END
