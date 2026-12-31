-- Report R1: project cost summary.
-- Cost groups, the same way dbo.fnUnitCosts splits them (so the units add up to the project):
--   Land      = the project's land cost (dbo.fnProjectLandCost) + all 'Land Charges' expenses
--   Materials = all purchases
--   Labour    = all wages earned (attendance)
--   Other     = all other expenses
-- Profit is only for units that have a sale: their sale price - their unit cost.
-- Leave @ProjectId empty for every project.
CREATE OR ALTER PROCEDURE dbo.spReportProjectCost
    @BuilderId INT,
    @ProjectId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Step 1: the cost of each project, in four groups
    WITH Costs AS (
        SELECT p.ProjectId,
               lc.LandCost + ISNULL((SELECT SUM(Amount) FROM dbo.Expenses
                                     WHERE ProjectId = p.ProjectId AND Category = 'Land Charges'), 0) AS LandCost,
               ISNULL((SELECT SUM(Amount) FROM dbo.MaterialPurchases WHERE ProjectId = p.ProjectId), 0) AS MaterialCost,
               ISNULL((SELECT SUM(WageEarned) FROM dbo.Attendance WHERE ProjectId = p.ProjectId), 0) AS LabourCost,
               ISNULL((SELECT SUM(Amount) FROM dbo.Expenses
                       WHERE ProjectId = p.ProjectId AND Category <> 'Land Charges'), 0) AS OtherCost
        FROM dbo.Projects p
        CROSS APPLY dbo.fnProjectLandCost(p.ProjectId) lc
        WHERE p.BuilderId = @BuilderId
          AND (@ProjectId IS NULL OR p.ProjectId = @ProjectId)
    ),
    -- Step 2: units by status, and their total size
    UnitCounts AS (
        SELECT ProjectId, COUNT(*) AS UnitCount, SUM(AreaSqFt) AS TotalAreaSqFt,
               SUM(CASE WHEN Status = 'Available' THEN 1 ELSE 0 END) AS AvailableCount,
               SUM(CASE WHEN Status = 'Booked' THEN 1 ELSE 0 END) AS BookedCount,
               SUM(CASE WHEN Status = 'Sold' THEN 1 ELSE 0 END) AS SoldCount
        FROM dbo.Units GROUP BY ProjectId
    ),
    -- Step 3: sales and money received
    Sold AS (
        SELECT u.ProjectId, SUM(s.SalePrice) AS SalesValue, SUM(ISNULL(r.Received, 0)) AS Received
        FROM dbo.Sales s
        JOIN dbo.Units u ON u.UnitId = s.UnitId
        LEFT JOIN (SELECT SaleId, SUM(Amount) AS Received FROM dbo.SalePayments GROUP BY SaleId) r
               ON r.SaleId = s.SaleId
        GROUP BY u.ProjectId
    )
    -- Step 4: put it together
    SELECT p.ProjectId, p.ProjectName, p.ProjectType, p.Status,
           c.LandCost, c.MaterialCost, c.LabourCost, c.OtherCost,
           c.LandCost + c.MaterialCost + c.LabourCost + c.OtherCost AS TotalCost,
           ISNULL(u.TotalAreaSqFt, 0) AS TotalAreaSqFt,
           CAST((c.LandCost + c.MaterialCost + c.LabourCost + c.OtherCost) / NULLIF(u.TotalAreaSqFt, 0)
                AS DECIMAL(12,2)) AS CostPerSqFt,
           ISNULL(u.UnitCount, 0) AS UnitCount,
           ISNULL(u.AvailableCount, 0) AS AvailableCount,
           ISNULL(u.BookedCount, 0) AS BookedCount,
           ISNULL(u.SoldCount, 0) AS SoldCount,
           ISNULL(sd.SalesValue, 0) AS SalesValue,
           ISNULL(sd.Received, 0) AS Received,
           ISNULL(sd.SalesValue, 0) - ISNULL(sd.Received, 0) AS BuyerDues,
           ISNULL(pr.CostOfUnitsSold, 0) AS CostOfUnitsSold,
           ISNULL(pr.Profit, 0) AS Profit
    FROM Costs c
    JOIN dbo.Projects p ON p.ProjectId = c.ProjectId
    LEFT JOIN UnitCounts u ON u.ProjectId = c.ProjectId
    LEFT JOIN Sold sd ON sd.ProjectId = c.ProjectId
    OUTER APPLY (SELECT SUM(f.TotalCost) AS CostOfUnitsSold, SUM(s.SalePrice - f.TotalCost) AS Profit
                 FROM dbo.fnUnitCosts(c.ProjectId) f
                 JOIN dbo.Sales s ON s.UnitId = f.UnitId) pr
    ORDER BY p.ProjectName;
END
