using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

public class MaterialRequest
{
    [Required, MaxLength(100)]
    public string MaterialName { get; set; } = string.Empty;

    // How it is counted: Bag, Piece, Brass, Kg, Box, Sq Ft, Litre...
    [Required, MaxLength(15)]
    public string MeasureUnit { get; set; } = string.Empty;
}
