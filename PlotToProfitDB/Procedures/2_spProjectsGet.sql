-- Projects with a count of their units by status.
-- @ShowMoney = 0 is used for a supervisor: the land price is left out, because supervisors
-- never see prices.
CREATE OR ALTER PROCEDURE dbo.spProjectsGet
    @BuilderId INT,
    @ProjectId INT = NULL,
    @Status NVARCHAR(20) = NULL,
    @ShowMoney BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.ProjectId, p.ProjectName, p.ProjectType, p.Location,
           p.LandOwnerName, p.LandAreaSqYd,
           CASE WHEN @ShowMoney = 1 THEN p.LandPrice END AS LandPrice,
           p.LandPurchaseDate, p.StartDate, p.Status, p.CreatedAt,
           ISNULL(u.UnitCount, 0) AS UnitCount,
           ISNULL(u.AvailableCount, 0) AS AvailableCount,
           ISNULL(u.BookedCount, 0) AS BookedCount,
           ISNULL(u.SoldCount, 0) AS SoldCount,
           ISNULL(u.TotalAreaSqFt, 0) AS TotalAreaSqFt
    FROM dbo.Projects p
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
