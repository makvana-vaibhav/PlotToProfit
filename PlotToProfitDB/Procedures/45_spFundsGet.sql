-- Own money and loan entries, newest first. All filters are optional.
CREATE OR ALTER PROCEDURE dbo.spFundsGet
    @BuilderId INT,
    @FundId INT = NULL,
    @EntryType NVARCHAR(20) = NULL,
    @FromDate DATE = NULL,
    @ToDate DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT f.FundId, f.EntryDate, f.EntryType, f.PartyName, f.Amount, f.Notes, f.CreatedAt
    FROM dbo.Funds f
    WHERE f.BuilderId = @BuilderId
      AND (@FundId IS NULL OR f.FundId = @FundId)
      AND (@EntryType IS NULL OR f.EntryType = @EntryType)
      AND (@FromDate IS NULL OR f.EntryDate >= @FromDate)
      AND (@ToDate IS NULL OR f.EntryDate <= @ToDate)
    ORDER BY f.EntryDate DESC, f.FundId DESC;
END
