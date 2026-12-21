-- Sales with the unit and project, money received and the buyer's balance.
-- Balance = SalePrice - payments received (worked out, never stored).
CREATE OR ALTER PROCEDURE dbo.spSalesGet
    @BuilderId INT,
    @SaleId INT = NULL,
    @ProjectId INT = NULL,
    @UnitId INT = NULL,
    @Search NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT s.SaleId, s.UnitId, u.UnitNumber, u.UnitType, u.AreaSqFt, u.Status AS UnitStatus,
           u.ProjectId, p.ProjectName,
           s.BuyerName, s.BuyerPhone, s.BuyerAddress, s.SaleDate, s.SalePrice,
           ISNULL(r.Received, 0) AS Received,
           s.SalePrice - ISNULL(r.Received, 0) AS Balance,
           r.LastPaymentDate, s.CreatedAt
    FROM dbo.Sales s
    JOIN dbo.Units u ON u.UnitId = s.UnitId
    JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
    LEFT JOIN (SELECT SaleId, SUM(Amount) AS Received, MAX(PaymentDate) AS LastPaymentDate
               FROM dbo.SalePayments GROUP BY SaleId) r ON r.SaleId = s.SaleId
    WHERE p.BuilderId = @BuilderId
      AND (@SaleId IS NULL OR s.SaleId = @SaleId)
      AND (@ProjectId IS NULL OR u.ProjectId = @ProjectId)
      AND (@UnitId IS NULL OR s.UnitId = @UnitId)
      AND (@Search IS NULL OR s.BuyerName LIKE '%' + @Search + '%' OR s.BuyerPhone LIKE '%' + @Search + '%'
           OR u.UnitNumber LIKE '%' + @Search + '%')
    ORDER BY s.SaleDate DESC, s.SaleId DESC;
END
