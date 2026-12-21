-- Payments with the worker's name. All filters are optional.
CREATE OR ALTER PROCEDURE dbo.spWorkerPaymentsGet
    @BuilderId INT,
    @PaymentId INT = NULL,
    @WorkerId INT = NULL,
    @PaymentType NVARCHAR(10) = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT wp.PaymentId, wp.WorkerId, w.FullName, w.Skill, wp.PaymentDate, wp.PaymentType,
           wp.Amount, wp.Notes, wp.CreatedAt
    FROM dbo.WorkerPayments wp
    JOIN dbo.Workers w ON w.WorkerId = wp.WorkerId
    WHERE w.BuilderId = @BuilderId
      AND (@PaymentId IS NULL OR wp.PaymentId = @PaymentId)
      AND (@WorkerId IS NULL OR wp.WorkerId = @WorkerId)
      AND (@PaymentType IS NULL OR wp.PaymentType = @PaymentType)
      AND (@FromDate IS NULL OR wp.PaymentDate >= @FromDate)
      AND (@ToDate IS NULL OR wp.PaymentDate <= @ToDate)
    ORDER BY wp.PaymentDate DESC, wp.PaymentId DESC;
END
