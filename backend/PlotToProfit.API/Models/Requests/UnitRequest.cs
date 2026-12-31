using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// One unit with its building. The project comes from the building.
public class UnitRequest : NewUnit
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a building.")]
    public int BuildingId { get; set; }
}
