-- The builder's dashboard: one row per project (one card each). The screen adds the rows up
-- for the totals at the top. Worker dues are not per project (workers are paid as people, not
-- per site), so the dashboard reads them from spReportWorkerDues.
--   Spent  = the project's land cost (dbo.fnProjectLandCost) + all purchases + all expenses + all wages earned
--   Profit = sale price - unit cost, for every unit that has a sale (Booked or Sold)
CREATE OR ALTER PROCEDURE dbo.spDashboardGet
    @BuilderId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT p.ProjectId, p.ProjectName, p.ProjectType, p.Location, p.Status,
           ISNULL(un.UnitCount, 0) AS UnitCount,
           ISNULL(un.AvailableCount, 0) AS AvailableCount,
           ISNULL(un.BookedCount, 0) AS BookedCount,
           ISNULL(un.SoldCount, 0) AS SoldCount,
           lc.LandCost + ISNULL(mp.Total, 0) + ISNULL(e.Total, 0) + ISNULL(a.Total, 0) AS Spent,
           ISNULL(sa.SalesValue, 0) AS SalesValue,
           ISNULL(sa.Received, 0) AS Received,
           ISNULL(sa.SalesValue, 0) - ISNULL(sa.Received, 0) AS BuyerDues,
           ISNULL(pr.Profit, 0) AS Profit
    FROM dbo.Projects p
    CROSS APPLY dbo.fnProjectLandCost(p.ProjectId) lc
    LEFT JOIN (SELECT ProjectId, COUNT(*) AS UnitCount,
                      SUM(CASE WHEN Status = 'Available' THEN 1 ELSE 0 END) AS AvailableCount,
                      SUM(CASE WHEN Status = 'Booked' THEN 1 ELSE 0 END) AS BookedCount,
                      SUM(CASE WHEN Status = 'Sold' THEN 1 ELSE 0 END) AS SoldCount
               FROM dbo.Units GROUP BY ProjectId) un ON un.ProjectId = p.ProjectId
    LEFT JOIN (SELECT ProjectId, SUM(Amount) AS Total FROM dbo.MaterialPurchases GROUP BY ProjectId) mp
           ON mp.ProjectId = p.ProjectId
    LEFT JOIN (SELECT ProjectId, SUM(Amount) AS Total FROM dbo.Expenses GROUP BY ProjectId) e
           ON e.ProjectId = p.ProjectId
    LEFT JOIN (SELECT ProjectId, SUM(WageEarned) AS Total FROM dbo.Attendance GROUP BY ProjectId) a
           ON a.ProjectId = p.ProjectId
    LEFT JOIN (SELECT u.ProjectId, SUM(s.SalePrice) AS SalesValue, SUM(ISNULL(r.Received, 0)) AS Received
               FROM dbo.Sales s
               JOIN dbo.Units u ON u.UnitId = s.UnitId
               LEFT JOIN (SELECT SaleId, SUM(Amount) AS Received FROM dbo.SalePayments GROUP BY SaleId) r
                      ON r.SaleId = s.SaleId
               GROUP BY u.ProjectId) sa ON sa.ProjectId = p.ProjectId
    OUTER APPLY (SELECT SUM(s.SalePrice - c.TotalCost) AS Profit
                 FROM dbo.fnUnitCosts(p.ProjectId) c
                 JOIN dbo.Sales s ON s.UnitId = c.UnitId) pr
    WHERE p.BuilderId = @BuilderId
    ORDER BY p.ProjectName;
END
