namespace PlotToProfit.API.Models.Responses;

// Returned by spEmailCodeCreate. Only used inside the API: Send = false means there is no account
// for this email, which the person asking must not find out.
public class EmailCodeResult
{
    public int Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public bool Send { get; set; }
}
