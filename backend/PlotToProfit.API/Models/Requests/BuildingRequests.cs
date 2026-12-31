using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// One building: Block A, or a line of row houses.
public class BuildingRequest : IValidatableObject
{
    // Needed for a new building. A building can't move to another project afterwards.
    public int? ProjectId { get; set; }

    [Required, MaxLength(50)]
    public string BuildingName { get; set; } = string.Empty;

    [AllowedValues("Residential Block", "Commercial Block", "Commercial + Residential", "Row Houses",
        ErrorMessage = "Building type must be Residential Block, Commercial Block, Commercial + Residential or Row Houses.")]
    public string BuildingType { get; set; } = "Residential Block";

    // Counts the ground floor: G+4 is 5. For row houses, the storeys of each house.
    [Range(1, 200, ErrorMessage = "Enter the number of floors, from 1 to 200 (count the ground floor too).")]
    public int FloorCount { get; set; } = 1;

    [Range(0, 200, ErrorMessage = "Floors built must be between 0 and the number of floors.")]
    public int FloorsBuilt { get; set; }

    [AllowedValues("Planned", "Under Construction", "Completed", ErrorMessage = "Status must be Planned, Under Construction or Completed.")]
    public string Status { get; set; } = "Planned";

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (FloorsBuilt > FloorCount)
            yield return new ValidationResult("Floors built can't be more than the number of floors.", [nameof(FloorsBuilt)]);
    }
}

// A new building together with its units: everything is saved, or nothing.
public class NewBuildingRequest : BuildingRequest
{
    [MaxLength(500, ErrorMessage = "You can add up to 500 units at a time.")]
    public List<NewUnit>? Units { get; set; }
}
