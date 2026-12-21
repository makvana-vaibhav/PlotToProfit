-- The unit groups of one quotation, with the estimate for EACH unit of the group.
-- Like the actual unit cost (dbo.fnUnitCosts), the whole estimated investment is shared by size:
--   EstimatedCost   = TotalInvestment x AreaSqFt / the total area of all planned units
--   EstimatedProfit = SalePrice - EstimatedCost
CREATE OR ALTER PROCEDURE dbo.spQuotationUnitsGet
    @BuilderId INT,
    @QuotationId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT qu.QuotationUnitId, qu.QuotationId, qu.UnitType, qu.Prefix, qu.FromNumber, qu.UnitCount,
           qu.AreaSqFt, qu.SalePrice, n.FirstNumber, n.LastNumber,
           CAST(qu.UnitCount * qu.AreaSqFt AS DECIMAL(14,2)) AS GroupAreaSqFt,
           CAST(qu.UnitCount * qu.SalePrice AS DECIMAL(14,2)) AS GroupRevenue,
           c.EstimatedCost,
           CAST(qu.SalePrice - c.EstimatedCost AS DECIMAL(14,2)) AS EstimatedProfit
    FROM dbo.QuotationUnits qu
    JOIN dbo.Quotations q ON q.QuotationId = qu.QuotationId AND q.BuilderId = @BuilderId
    CROSS APPLY dbo.fnQuotationTotals(qu.QuotationId) t
    CROSS APPLY (SELECT CAST(ROUND(CASE WHEN t.TotalAreaSqFt > 0 THEN t.TotalInvestment * qu.AreaSqFt / t.TotalAreaSqFt ELSE 0 END, 2)
                             AS DECIMAL(14,2)) AS EstimatedCost) c
    CROSS APPLY (SELECT MIN(f.UnitNumber) AS FirstNumber, MAX(f.UnitNumber) AS LastNumber
                 FROM dbo.fnQuotationUnitNumbers(qu.QuotationId) f WHERE f.QuotationUnitId = qu.QuotationUnitId) n
    WHERE qu.QuotationId = @QuotationId
    ORDER BY qu.QuotationUnitId;
END
