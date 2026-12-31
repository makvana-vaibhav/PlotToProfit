-- Purchases with the project, building, unit and material names. All filters are optional.
-- BuildingId is the building the purchase was for, or the building of the unit it was for; the filter
-- @BuildingId works the same way.
-- @NeedsRate = 1 gives only the ones still waiting for their rate.
-- @ShowMoney = 0 is used for a supervisor: Rate and Amount come back empty.
CREATE OR ALTER PROCEDURE dbo.spMaterialPurchasesGet
    @BuilderId INT,
    @PurchaseId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingId INT = NULL,
    @UnitId INT = NULL,
    @MaterialId INT = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL,
    @NeedsRate BIT = 0,
    @ShowMoney BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SELECT mp.PurchaseId, mp.ProjectId, p.ProjectName, b.BuildingId, b.BuildingName, mp.UnitId, u.UnitNumber,
           mp.MaterialId, m.MaterialName, m.MeasureUnit,
           mp.PurchaseDate, mp.Quantity,
           CASE WHEN @ShowMoney = 1 THEN mp.Rate END AS Rate,
           CASE WHEN @ShowMoney = 1 THEN mp.Amount END AS Amount,
           mp.SupplierName, mp.Notes, mp.CreatedAt
    FROM dbo.MaterialPurchases mp
    JOIN dbo.Projects p ON p.ProjectId = mp.ProjectId
    JOIN dbo.Materials m ON m.MaterialId = mp.MaterialId
    LEFT JOIN dbo.Units u ON u.UnitId = mp.UnitId
    LEFT JOIN dbo.Buildings b ON b.BuildingId = ISNULL(mp.BuildingId, u.BuildingId)
    WHERE p.BuilderId = @BuilderId
      AND (@PurchaseId IS NULL OR mp.PurchaseId = @PurchaseId)
      AND (@ProjectId IS NULL OR mp.ProjectId = @ProjectId)
      AND (@BuildingId IS NULL OR b.BuildingId = @BuildingId)
      AND (@UnitId IS NULL OR mp.UnitId = @UnitId)
      AND (@MaterialId IS NULL OR mp.MaterialId = @MaterialId)
      AND (@FromDate IS NULL OR mp.PurchaseDate >= @FromDate)
      AND (@ToDate IS NULL OR mp.PurchaseDate <= @ToDate)
      AND (@NeedsRate = 0 OR mp.Rate IS NULL)
    ORDER BY mp.PurchaseDate DESC, mp.PurchaseId DESC;
END
