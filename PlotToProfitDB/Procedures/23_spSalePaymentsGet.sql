-- Payments received, with the buyer and unit. All filters are optional.
CREATE OR ALTER PROCEDURE dbo.spSalePaymentsGet
    @BuilderId INT,
    @SalePaymentId INT = NULL,
    @SaleId INT = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT sp.SalePaymentId, sp.SaleId, s.BuyerName, u.UnitNumber, p.ProjectName,
           sp.PaymentDate, sp.Amount, sp.PaymentMode, sp.Notes, sp.CreatedAt
    FROM dbo.SalePayments sp
    JOIN dbo.Sales s ON s.SaleId = sp.SaleId
    JOIN dbo.Units u ON u.UnitId = s.UnitId
    JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
    WHERE p.BuilderId = @BuilderId
      AND (@SalePaymentId IS NULL OR sp.SalePaymentId = @SalePaymentId)
      AND (@SaleId IS NULL OR sp.SaleId = @SaleId)
      AND (@FromDate IS NULL OR sp.PaymentDate >= @FromDate)
      AND (@ToDate IS NULL OR sp.PaymentDate <= @ToDate)
    ORDER BY sp.PaymentDate DESC, sp.SalePaymentId DESC;
END
