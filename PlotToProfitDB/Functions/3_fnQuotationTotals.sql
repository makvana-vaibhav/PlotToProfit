-- The totals of one quotation. This is the only place the estimate formula is written;
-- spQuotationsGet and spQuotationUnitsGet read it from here (the screen's live preview,
-- frontend/src/lib/estimate.js, does the same sums while the builder types).
--
--   Construction cost  = Material + Labour + Contractor lines
--   Other expenses     = Other lines
--   Contingency        = (Construction cost + Other expenses) x ContingencyPercent / 100
--   Total investment   = Land price + Construction cost + Other expenses + Contingency
--   Expected revenue   = for every unit group: UnitCount x SalePrice (each)
--   Expected profit    = Expected revenue - Total investment (negative = a loss)
-- Each line's amount is Quantity x Rate, rounded to paise.
--
-- These are estimates only: they are never mixed with the actual costs in dbo.fnUnitCosts.
CREATE OR ALTER FUNCTION dbo.fnQuotationTotals
(
    @QuotationId INT
)
RETURNS TABLE
AS
RETURN
    SELECT q.QuotationId, q.LandPrice, q.ContingencyPercent,
           c.MaterialCost, c.LabourCost, c.ContractorCost, c.OtherCost,
           s.ConstructionCost, s.Contingency,
           CAST(q.LandPrice + s.ConstructionCost + c.OtherCost + s.Contingency AS DECIMAL(14,2)) AS TotalInvestment,
           u.UnitCount, u.TotalAreaSqFt, u.ExpectedRevenue,
           CAST(u.ExpectedRevenue - (q.LandPrice + s.ConstructionCost + c.OtherCost + s.Contingency) AS DECIMAL(14,2)) AS ExpectedProfit
    FROM dbo.Quotations q
    CROSS APPLY (
        SELECT CAST(ISNULL(SUM(CASE WHEN Category = 'Material'   THEN ROUND(Quantity * Rate, 2) END), 0) AS DECIMAL(14,2)) AS MaterialCost,
               CAST(ISNULL(SUM(CASE WHEN Category = 'Labour'     THEN ROUND(Quantity * Rate, 2) END), 0) AS DECIMAL(14,2)) AS LabourCost,
               CAST(ISNULL(SUM(CASE WHEN Category = 'Contractor' THEN ROUND(Quantity * Rate, 2) END), 0) AS DECIMAL(14,2)) AS ContractorCost,
               CAST(ISNULL(SUM(CASE WHEN Category = 'Other'      THEN ROUND(Quantity * Rate, 2) END), 0) AS DECIMAL(14,2)) AS OtherCost
        FROM dbo.QuotationItems WHERE QuotationId = q.QuotationId
    ) c
    CROSS APPLY (
        SELECT CAST(c.MaterialCost + c.LabourCost + c.ContractorCost AS DECIMAL(14,2)) AS ConstructionCost,
               CAST(ROUND((c.MaterialCost + c.LabourCost + c.ContractorCost + c.OtherCost) * q.ContingencyPercent / 100, 2) AS DECIMAL(14,2)) AS Contingency
    ) s
    CROSS APPLY (
        SELECT ISNULL(SUM(UnitCount), 0) AS UnitCount,
               CAST(ISNULL(SUM(UnitCount * AreaSqFt), 0) AS DECIMAL(14,2)) AS TotalAreaSqFt,
               CAST(ISNULL(SUM(UnitCount * SalePrice), 0) AS DECIMAL(14,2)) AS ExpectedRevenue
        FROM dbo.QuotationUnits WHERE QuotationId = q.QuotationId
    ) u
    WHERE q.QuotationId = @QuotationId;
