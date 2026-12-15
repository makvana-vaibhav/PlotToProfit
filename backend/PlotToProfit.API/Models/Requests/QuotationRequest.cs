using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// A whole quotation, saved from one form: the planned project and land, its unit groups
// and its estimated cost lines. The totals are worked out by the database (dbo.fnQuotationTotals).
public class QuotationRequest : IValidatableObject
{
    [Required(ErrorMessage = "Enter a name for the quotation."), MaxLength(150)]
    public string QuotationName { get; set; } = string.Empty;

    [AllowedValues("Row Houses", "Apartments", "Mixed", ErrorMessage = "Project type must be Row Houses, Apartments or Mixed.")]
    public string ProjectType { get; set; } = "Row Houses";

    [MaxLength(300)]
    public string? Location { get; set; }

    [Range(0.01, Limits.Amount, ErrorMessage = "Enter the land area in square yards.")]
    public decimal? LandAreaSqYd { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter a land cost between ₹0 and ₹99,99,99,999.")]
    public decimal LandPrice { get; set; }

    [Range(0, 50, ErrorMessage = "Contingency must be between 0% and 50%.")]
    public decimal ContingencyPercent { get; set; } = 5;

    [MaxLength(500)]
    public string? Notes { get; set; }

    [AllowedValues("Draft", "Approved", ErrorMessage = "Status must be Draft or Approved.")]
    public string Status { get; set; } = "Draft";

    [Required, MinLength(1, ErrorMessage = "Add at least one group of units."), MaxLength(50, ErrorMessage = "A quotation can have up to 50 unit groups.")]
    public List<QuotationUnitLine> Units { get; set; } = [];

    [MaxLength(200, ErrorMessage = "A quotation can have up to 200 cost lines.")]
    public List<QuotationCostLine> Items { get; set; } = [];

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        // Converting makes every planned unit a real one, so keep it to a size a project can have.
        if (Units.Sum(u => (long)u.UnitCount) > 1000)
            yield return new ValidationResult("A quotation can plan up to 1,000 units in all.", [nameof(Units)]);
    }
}

// "A-01 to A-09, Flat, 1,000 sq ft, ₹30,00,000 each": Prefix "A-", FromNumber 1, UnitCount 9.
public class QuotationUnitLine
{
    [AllowedValues("Row House", "Flat", "Shop", ErrorMessage = "Unit type must be Row House, Flat or Shop.")]
    public string UnitType { get; set; } = "Row House";

    [MaxLength(15)]
    public string? Prefix { get; set; }

    [Range(0, 99999, ErrorMessage = "Enter the first unit number.")]
    public int FromNumber { get; set; } = 1;

    [Range(1, 500, ErrorMessage = "Enter how many units, from 1 to 500 in a group.")]
    public int UnitCount { get; set; }

    [Range(1, Limits.Area, ErrorMessage = "Enter each unit's area in sq ft.")]
    public decimal AreaSqFt { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter an expected price between ₹0 and ₹99,99,99,999 for each unit.")]
    public decimal SalePrice { get; set; }
}

// One estimated cost: Quantity x Rate, e.g. "Cement, 4,000 Bag x ₹400".
public class QuotationCostLine : IValidatableObject
{
    [AllowedValues("Material", "Labour", "Contractor", "Other", ErrorMessage = "Cost type must be Material, Labour, Contractor or Other.")]
    public string Category { get; set; } = "Material";

    [Required(ErrorMessage = "Describe each cost line."), MaxLength(200)]
    public string Description { get; set; } = string.Empty;

    [Range(0.01, Limits.Quantity, ErrorMessage = "Enter a quantity more than 0.")]
    public decimal Quantity { get; set; } = 1;

    [MaxLength(20)]
    public string? MeasureUnit { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter a rate between ₹0 and ₹99,99,99,999.")]
    public decimal Rate { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Quantity * Rate > (decimal)Limits.Amount)
            yield return new ValidationResult($"{Description}: the amount can be at most ₹99,99,99,999.", [nameof(Rate)]);
    }
}
