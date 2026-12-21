-- PurchaseCount lets the screen hide Delete for a material that has been bought.
CREATE OR ALTER PROCEDURE dbo.spMaterialsGet
    @BuilderId INT,
    @MaterialId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT m.MaterialId, m.MaterialName, m.MeasureUnit, m.CreatedAt,
           (SELECT COUNT(*) FROM dbo.MaterialPurchases mp WHERE mp.MaterialId = m.MaterialId) AS PurchaseCount
    FROM dbo.Materials m
    WHERE m.BuilderId = @BuilderId
      AND (@MaterialId IS NULL OR m.MaterialId = @MaterialId)
    ORDER BY m.MaterialName;
END
