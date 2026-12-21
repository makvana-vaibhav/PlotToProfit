-- Purchases with the project, unit and material names. All filters are optional.
CREATE OR ALTER PROCEDURE dbo.spMaterialPurchasesGet
    @BuilderId INT,
    @PurchaseId INT = NULL,
    @ProjectId INT = NULL,
    @UnitId INT = NULL,
    @MaterialId INT = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT mp.PurchaseId, mp.ProjectId, p.ProjectName, mp.UnitId, u.UnitNumber,
           mp.MaterialId, m.MaterialName, m.MeasureUnit,
           mp.PurchaseDate, mp.Quantity, mp.Rate, mp.Amount, mp.SupplierName, mp.Notes, mp.CreatedAt
    FROM dbo.MaterialPurchases mp
    JOIN dbo.Projects p ON p.ProjectId = mp.ProjectId
    JOIN dbo.Materials m ON m.MaterialId = mp.MaterialId
    LEFT JOIN dbo.Units u ON u.UnitId = mp.UnitId
    WHERE p.BuilderId = @BuilderId
      AND (@PurchaseId IS NULL OR mp.PurchaseId = @PurchaseId)
      AND (@ProjectId IS NULL OR mp.ProjectId = @ProjectId)
      AND (@UnitId IS NULL OR mp.UnitId = @UnitId)
      AND (@MaterialId IS NULL OR mp.MaterialId = @MaterialId)
      AND (@FromDate IS NULL OR mp.PurchaseDate >= @FromDate)
      AND (@ToDate IS NULL OR mp.PurchaseDate <= @ToDate)
    ORDER BY mp.PurchaseDate DESC, mp.PurchaseId DESC;
END
