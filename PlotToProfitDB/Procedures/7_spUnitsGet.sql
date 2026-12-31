-- Units with what they cost (from dbo.fnUnitCosts), their sale and their profit.
-- Profit is shown only for a unit that has a sale (Booked or Sold).
-- @ShowMoney = 0 is used for a supervisor: every cost, price and buyer column comes back empty.
-- @ShowProfit = 0 is used for an accountant: only the profit comes back empty.
CREATE OR ALTER PROCEDURE dbo.spUnitsGet
    @BuilderId INT,
    @UnitId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingId INT = NULL,
    @Status NVARCHAR(10) = NULL,
    @ShowMoney BIT = 1,
    @ShowProfit BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UnitId, u.ProjectId, p.ProjectName, u.BuildingId, b.BuildingName, u.UnitNumber, u.UnitType,
           u.Configuration, u.FloorNumber, u.AreaSqFt, u.Status, u.CreatedAt,
           CASE WHEN @ShowMoney = 1 THEN u.AskingPrice END AS AskingPrice,
           CASE WHEN @ShowMoney = 1 THEN c.LandCost END AS LandCost,
           CASE WHEN @ShowMoney = 1 THEN c.MaterialCost END AS MaterialCost,
           CASE WHEN @ShowMoney = 1 THEN c.LabourCost END AS LabourCost,
           CASE WHEN @ShowMoney = 1 THEN c.OtherCost END AS OtherCost,
           CASE WHEN @ShowMoney = 1 THEN c.OwnCost END AS OwnCost,
           CASE WHEN @ShowMoney = 1 THEN c.BuildingShare END AS BuildingShare,
           CASE WHEN @ShowMoney = 1 THEN c.CommonShare END AS CommonShare,
           CASE WHEN @ShowMoney = 1 THEN c.TotalCost END AS TotalCost,
           CASE WHEN @ShowMoney = 1 THEN s.SaleId END AS SaleId,
           CASE WHEN @ShowMoney = 1 THEN s.BuyerName END AS BuyerName,
           CASE WHEN @ShowMoney = 1 THEN s.SaleDate END AS SaleDate,
           CASE WHEN @ShowMoney = 1 THEN s.SalePrice END AS SalePrice,
           CASE WHEN @ShowMoney = 1 AND s.SaleId IS NOT NULL THEN ISNULL(r.Received, 0) END AS Received,
           CASE WHEN @ShowMoney = 1 AND @ShowProfit = 1 THEN s.SalePrice - c.TotalCost END AS Profit
    FROM dbo.Projects p
    CROSS APPLY dbo.fnUnitCosts(p.ProjectId) c   -- one row for each unit; once per project, which is much faster than once per unit
    JOIN dbo.Units u ON u.UnitId = c.UnitId
    JOIN dbo.Buildings b ON b.BuildingId = u.BuildingId
    LEFT JOIN dbo.Sales s ON s.UnitId = u.UnitId
    LEFT JOIN (SELECT SaleId, SUM(Amount) AS Received FROM dbo.SalePayments GROUP BY SaleId) r
           ON r.SaleId = s.SaleId
    WHERE p.BuilderId = @BuilderId
      AND (@UnitId IS NULL OR u.UnitId = @UnitId)
      AND (@ProjectId IS NULL OR u.ProjectId = @ProjectId)
      AND (@BuildingId IS NULL OR u.BuildingId = @BuildingId)
      AND (@Status IS NULL OR u.Status = @Status)
    ORDER BY p.ProjectName, b.BuildingName, u.FloorNumber, u.UnitNumber;
END
