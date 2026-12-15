-- The estimated cost lines of one quotation: Material, Labour, Contractor, then Other,
-- in the order they were entered. Amount = Quantity x Rate.
CREATE OR ALTER PROCEDURE dbo.spQuotationItemsGet
    @QuotationId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT QuotationItemId, QuotationId, Category, Description, Quantity, MeasureUnit, Rate,
           CAST(ROUND(Quantity * Rate, 2) AS DECIMAL(14,2)) AS Amount
    FROM dbo.QuotationItems
    WHERE QuotationId = @QuotationId
    ORDER BY CASE Category WHEN 'Material' THEN 1 WHEN 'Labour' THEN 2 WHEN 'Contractor' THEN 3 ELSE 4 END,
             QuotationItemId;
END
