-- Report R2: every unit of a project with its cost groups (from dbo.fnUnitCosts),
-- its sale and its profit. Profit is empty for a unit that has no sale yet.
CREATE OR ALTER PROCEDURE dbo.spReportUnitCost
    @BuilderId INT,
    @ProjectId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UnitId, u.BuildingId, b.BuildingName, u.UnitNumber, u.UnitType, u.Configuration, u.FloorNumber, u.AreaSqFt, u.Status,
           c.LandCost, c.MaterialCost, c.LabourCost, c.OtherCost,
           c.OwnCost, c.BuildingShare, c.CommonShare, c.TotalCost,
           CAST(c.TotalCost / u.AreaSqFt AS DECIMAL(12,2)) AS CostPerSqFt,
           s.SaleId, s.BuyerName, s.SalePrice,
           CASE WHEN s.SaleId IS NOT NULL THEN ISNULL(r.Received, 0) END AS Received,
           s.SalePrice - c.TotalCost AS Profit
    FROM dbo.Units u
    JOIN dbo.Projects p ON p.ProjectId = u.ProjectId AND p.BuilderId = @BuilderId
    JOIN dbo.Buildings b ON b.BuildingId = u.BuildingId
    JOIN dbo.fnUnitCosts(@ProjectId) c ON c.UnitId = u.UnitId
    LEFT JOIN dbo.Sales s ON s.UnitId = u.UnitId
    LEFT JOIN (SELECT SaleId, SUM(Amount) AS Received FROM dbo.SalePayments GROUP BY SaleId) r
           ON r.SaleId = s.SaleId
    WHERE u.ProjectId = @ProjectId
    ORDER BY b.BuildingName, u.FloorNumber, u.UnitNumber;
END
