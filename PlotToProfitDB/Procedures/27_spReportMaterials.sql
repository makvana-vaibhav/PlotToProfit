-- Report R3: materials bought, per material, for one project (or all) in a date range.
-- Dates are optional. NULL = all time.
-- A purchase still waiting for its rate counts in the quantity, but its amount is 0. It is left out of the
-- average rate, which would otherwise come out too low; with no rates at all the average is empty.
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
           SUM(ISNULL(mp.Amount, 0)) AS TotalAmount,
           CAST(SUM(ISNULL(mp.Amount, 0)) / NULLIF(SUM(CASE WHEN mp.Rate IS NOT NULL THEN mp.Quantity ELSE 0 END), 0) AS DECIMAL(10,2)) AS AverageRate,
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
