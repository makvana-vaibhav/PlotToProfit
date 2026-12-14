using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// "Mark as sold" (or back to Booked). A unit becomes Available only when its sale is deleted.
public class UnitStatusRequest
{
    [AllowedValues("Booked", "Sold", ErrorMessage = "Status must be Booked or Sold.")]
    public string Status { get; set; } = "Sold";
}
