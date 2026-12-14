namespace PlotToProfit.API.Models.Responses;

// One row returned by every ...Manage procedure. Id is the new id after an INSERT.
public class ManageResult
{
    public int Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public int? Id { get; set; }
}
