-- Projects with their land, and a count of their buildings, units by status, and approvals.
-- LandCost is the project's share of what the land cost (dbo.fnProjectLandCost).
-- @ShowMoney = 0 is used for a supervisor: the land cost is left out, because supervisors never see money.
CREATE OR ALTER PROCEDURE dbo.spProjectsGet
    @BuilderId INT,
    @ProjectId INT = NULL,
    @Status NVARCHAR(20) = NULL,
    @ShowMoney BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.ProjectId, p.ProjectName, p.ProjectType, p.Location,
           p.LandId, l.LandName, l.AreaSqYd AS LandAreaSqYd, p.LandAreaUsedSqYd,
           CASE WHEN @ShowMoney = 1 THEN lc.LandCost END AS LandCost,
           p.StartDate, p.Status, p.CreatedAt,
           (SELECT COUNT(*) FROM dbo.Buildings b WHERE b.ProjectId = p.ProjectId) AS BuildingCount,
           ISNULL(u.UnitCount, 0) AS UnitCount,
           ISNULL(u.AvailableCount, 0) AS AvailableCount,
           ISNULL(u.BookedCount, 0) AS BookedCount,
           ISNULL(u.SoldCount, 0) AS SoldCount,
           ISNULL(u.TotalAreaSqFt, 0) AS TotalAreaSqFt,
           (SELECT COUNT(*) FROM dbo.Approvals a WHERE a.ProjectId = p.ProjectId) AS ApprovalsTotal,
           (SELECT COUNT(*) FROM dbo.Approvals a WHERE a.ProjectId = p.ProjectId AND a.Status = 'Approved') AS ApprovalsApproved
    FROM dbo.Projects p
    JOIN dbo.Lands l ON l.LandId = p.LandId
    CROSS APPLY dbo.fnProjectLandCost(p.ProjectId) lc
    LEFT JOIN (
        SELECT ProjectId,
               COUNT(*) AS UnitCount,
               SUM(CASE WHEN Status = 'Available' THEN 1 ELSE 0 END) AS AvailableCount,
               SUM(CASE WHEN Status = 'Booked' THEN 1 ELSE 0 END) AS BookedCount,
               SUM(CASE WHEN Status = 'Sold' THEN 1 ELSE 0 END) AS SoldCount,
               SUM(AreaSqFt) AS TotalAreaSqFt
        FROM dbo.Units
        GROUP BY ProjectId
    ) u ON u.ProjectId = p.ProjectId
    WHERE p.BuilderId = @BuilderId
      AND (@ProjectId IS NULL OR p.ProjectId = @ProjectId)
      AND (@Status IS NULL OR p.Status = @Status)
    ORDER BY p.ProjectName;
END
