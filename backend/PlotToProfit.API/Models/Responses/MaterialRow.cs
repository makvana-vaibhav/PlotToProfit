namespace PlotToProfit.API.Models.Responses;

// PurchaseCount > 0 means the material has been bought and can't be deleted.
public class MaterialRow
{
    public int MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public string MeasureUnit { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int PurchaseCount { get; set; }
}
