-- Buildings with a count of their units by status. There is no money here, so a supervisor sees the same.
CREATE OR ALTER PROCEDURE dbo.spBuildingsGet
    @BuilderId INT,
    @BuildingId INT = NULL,
    @ProjectId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT b.BuildingId, b.ProjectId, p.ProjectName, b.BuildingName, b.BuildingType, b.FloorCount, b.FloorsBuilt,
           b.Status, b.CreatedAt,
           ISNULL(u.UnitCount, 0) AS UnitCount,
           ISNULL(u.AvailableCount, 0) AS AvailableCount,
           ISNULL(u.BookedCount, 0) AS BookedCount,
           ISNULL(u.SoldCount, 0) AS SoldCount,
           ISNULL(u.TotalAreaSqFt, 0) AS TotalAreaSqFt
    FROM dbo.Buildings b
    JOIN dbo.Projects p ON p.ProjectId = b.ProjectId
    LEFT JOIN (SELECT BuildingId, COUNT(*) AS UnitCount,
                      SUM(CASE WHEN Status = 'Available' THEN 1 ELSE 0 END) AS AvailableCount,
                      SUM(CASE WHEN Status = 'Booked' THEN 1 ELSE 0 END) AS BookedCount,
                      SUM(CASE WHEN Status = 'Sold' THEN 1 ELSE 0 END) AS SoldCount,
                      SUM(AreaSqFt) AS TotalAreaSqFt
               FROM dbo.Units GROUP BY BuildingId) u ON u.BuildingId = b.BuildingId
    WHERE p.BuilderId = @BuilderId
      AND (@BuildingId IS NULL OR b.BuildingId = @BuildingId)
      AND (@ProjectId IS NULL OR b.ProjectId = @ProjectId)
    ORDER BY p.ProjectName, b.BuildingName;
END
