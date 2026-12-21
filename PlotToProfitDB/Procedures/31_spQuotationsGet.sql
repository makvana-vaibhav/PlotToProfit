-- Quotations, newest first, with their totals worked out by dbo.fnQuotationTotals.
-- ProjectName is the project a converted quotation was made into; @ProjectId finds the quotation
-- a project was made from (shown on the project's page).
-- Builder only (checked in the API): supervisors never see prices.
CREATE OR ALTER PROCEDURE dbo.spQuotationsGet
    @BuilderId INT,
    @QuotationId INT = NULL,
    @Status NVARCHAR(10) = NULL,
    @ProjectId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT q.QuotationId, q.QuotationName, q.ProjectType, q.Location, q.LandAreaSqYd, q.LandPrice,
           q.ContingencyPercent, q.Notes, q.Status, q.ProjectId, p.ProjectName, q.CreatedAt, q.UpdatedAt,
           t.MaterialCost, t.LabourCost, t.ContractorCost, t.OtherCost, t.ConstructionCost, t.Contingency,
           t.TotalInvestment, t.UnitCount, t.TotalAreaSqFt, t.ExpectedRevenue, t.ExpectedProfit
    FROM dbo.Quotations q
    CROSS APPLY dbo.fnQuotationTotals(q.QuotationId) t
    LEFT JOIN dbo.Projects p ON p.ProjectId = q.ProjectId
    WHERE q.BuilderId = @BuilderId
      AND (@QuotationId IS NULL OR q.QuotationId = @QuotationId)
      AND (@Status IS NULL OR q.Status = @Status)
      AND (@ProjectId IS NULL OR q.ProjectId = @ProjectId)
    ORDER BY q.CreatedAt DESC, q.QuotationId DESC;
END
