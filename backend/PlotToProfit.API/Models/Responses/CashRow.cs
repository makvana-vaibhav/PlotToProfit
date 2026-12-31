namespace PlotToProfit.API.Models.Responses;

// Report R6: cash in hand, and what it is made of (see dbo.spReportCash).
public class CashRow
{
    public decimal OwnMoneyIn { get; set; }
    public decimal OwnMoneyOut { get; set; }
    public decimal LoansReceived { get; set; }
    public decimal LoansRepaid { get; set; }
    public decimal LoanInterest { get; set; }
    public decimal BuyerReceipts { get; set; }
    public decimal LandPaid { get; set; }
    public decimal Purchases { get; set; }
    public decimal Expenses { get; set; }
    public decimal WorkerPayments { get; set; }
    public decimal CashInHand { get; set; }
    public decimal LoanBalance { get; set; }    // received - repaid
}
