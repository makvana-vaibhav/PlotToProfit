using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

public class WorkerRequest
{
    [Required, MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [MaxLength(15)]
    [RegularExpression(@"^\+?(?:[0-9][ -]?){9,14}[0-9]$", ErrorMessage = "Enter a valid phone number.")]
    public string? PhoneNumber { get; set; }

    [AllowedValues("Mason", "Labourer", "Carpenter", "Plumber", "Electrician", "Tile Fitter", "POP Worker", "Painter",
        ErrorMessage = "Choose a skill from the list.")]
    public string Skill { get; set; } = "Labourer";

    [Range(1, Limits.Wage, ErrorMessage = "Enter a daily wage between ₹1 and ₹99,99,999.")]
    public decimal DailyWage { get; set; }

    public bool IsActive { get; set; } = true;
}
