-- Report R3: materials bought, per material, for one project (or all) in a date range.
-- Dates are optional. NULL = all time.
CREATE OR ALTER PROCEDURE dbo.spReportMaterials
    @BuilderId INT,
    @ProjectId INT = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT m.MaterialId, m.MaterialName, m.MeasureUnit,
           COUNT(*) AS PurchaseCount,
           SUM(mp.Quantity) AS TotalQuantity,
           SUM(mp.Amount) AS TotalAmount,
           CAST(SUM(mp.Amount) / SUM(mp.Quantity) AS DECIMAL(10,2)) AS AverageRate,
           MIN(mp.PurchaseDate) AS FirstPurchase,
           MAX(mp.PurchaseDate) AS LastPurchase
    FROM dbo.MaterialPurchases mp
    JOIN dbo.Materials m ON m.MaterialId = mp.MaterialId
    WHERE m.BuilderId = @BuilderId
      AND (@ProjectId IS NULL OR mp.ProjectId = @ProjectId)
      AND (@FromDate IS NULL OR mp.PurchaseDate >= @FromDate)
      AND (@ToDate IS NULL OR mp.PurchaseDate <= @ToDate)
    GROUP BY m.MaterialId, m.MaterialName, m.MeasureUnit
    ORDER BY TotalAmount DESC;
END
