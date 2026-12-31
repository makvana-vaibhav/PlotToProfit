-- Report R6: cash in hand, for the whole business. One row.
--   Cash in hand = own money in - out + loans received - repaid - interest + received from buyers
--                - land - purchases - expenses - worker payments
-- It assumes that everything bought has been paid for. Worker PAYMENTS count here (cash given), not wages
-- earned: that is the opposite of the unit cost. A purchase without a rate yet counts as 0.
-- Land counts in full (price + other charges), also the part no project uses yet: it was all paid for.
CREATE OR ALTER PROCEDURE dbo.spReportCash
    @BuilderId INT
AS
BEGIN
    SET NOCOUNT ON;

    -- Step 1: add up each kind of money
    WITH Totals AS (
        SELECT
            ISNULL((SELECT SUM(Amount) FROM dbo.Funds WHERE BuilderId = @BuilderId AND EntryType = 'Own Money In'), 0) AS OwnMoneyIn,
            ISNULL((SELECT SUM(Amount) FROM dbo.Funds WHERE BuilderId = @BuilderId AND EntryType = 'Own Money Out'), 0) AS OwnMoneyOut,
            ISNULL((SELECT SUM(Amount) FROM dbo.Funds WHERE BuilderId = @BuilderId AND EntryType = 'Loan Received'), 0) AS LoansReceived,
            ISNULL((SELECT SUM(Amount) FROM dbo.Funds WHERE BuilderId = @BuilderId AND EntryType = 'Loan Repaid'), 0) AS LoansRepaid,
            ISNULL((SELECT SUM(Amount) FROM dbo.Funds WHERE BuilderId = @BuilderId AND EntryType = 'Loan Interest'), 0) AS LoanInterest,
            ISNULL((SELECT SUM(sp.Amount) FROM dbo.SalePayments sp
                    JOIN dbo.Sales s ON s.SaleId = sp.SaleId
                    JOIN dbo.Units u ON u.UnitId = s.UnitId
                    JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
                    WHERE p.BuilderId = @BuilderId), 0) AS BuyerReceipts,
            ISNULL((SELECT SUM(Price + OtherCharges) FROM dbo.Lands WHERE BuilderId = @BuilderId), 0) AS LandPaid,
            ISNULL((SELECT SUM(mp.Amount) FROM dbo.MaterialPurchases mp
                    JOIN dbo.Projects p ON p.ProjectId = mp.ProjectId WHERE p.BuilderId = @BuilderId), 0) AS Purchases,
            ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                    JOIN dbo.Projects p ON p.ProjectId = e.ProjectId WHERE p.BuilderId = @BuilderId), 0) AS Expenses,
            ISNULL((SELECT SUM(wp.Amount) FROM dbo.WorkerPayments wp
                    JOIN dbo.Workers w ON w.WorkerId = wp.WorkerId WHERE w.BuilderId = @BuilderId), 0) AS WorkerPayments
    )
    -- Step 2: put them together
    SELECT OwnMoneyIn, OwnMoneyOut, LoansReceived, LoansRepaid, LoanInterest, BuyerReceipts,
           LandPaid, Purchases, Expenses, WorkerPayments,
           OwnMoneyIn - OwnMoneyOut + LoansReceived - LoansRepaid - LoanInterest + BuyerReceipts
             - LandPaid - Purchases - Expenses - WorkerPayments AS CashInHand,
           LoansReceived - LoansRepaid AS LoanBalance
    FROM Totals;
END
