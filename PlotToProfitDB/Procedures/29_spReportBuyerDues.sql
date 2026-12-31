-- Report R5: what each buyer has paid and still owes, biggest dues first.
-- @OnlyDue = 1 leaves out buyers who have paid in full.
CREATE OR ALTER PROCEDURE dbo.spReportBuyerDues
    @BuilderId INT,
    @ProjectId INT = NULL,
    @OnlyDue BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SELECT s.SaleId, p.ProjectId, p.ProjectName, u.UnitId, u.UnitNumber, u.Status AS UnitStatus,
           s.BuyerName, s.BuyerPhone, s.SaleDate, s.SalePrice,
           ISNULL(r.Received, 0) AS Received,
           s.SalePrice - ISNULL(r.Received, 0) AS Balance,
           r.LastPaymentDate
    FROM dbo.Sales s
    JOIN dbo.Units u ON u.UnitId = s.UnitId
    JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
    LEFT JOIN (SELECT SaleId, SUM(Amount) AS Received, MAX(PaymentDate) AS LastPaymentDate
               FROM dbo.SalePayments GROUP BY SaleId) r ON r.SaleId = s.SaleId
    WHERE p.BuilderId = @BuilderId
      AND (@ProjectId IS NULL OR u.ProjectId = @ProjectId)
      AND (@OnlyDue = 0 OR s.SalePrice - ISNULL(r.Received, 0) > 0)
    ORDER BY Balance DESC, s.SaleDate, s.SaleId;
END
