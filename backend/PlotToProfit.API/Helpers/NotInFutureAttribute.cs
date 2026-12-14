using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Helpers;

// Refuses a date after today, e.g. attendance or an expense dated next week.
public class NotInFutureAttribute : ValidationAttribute
{
    protected override ValidationResult? IsValid(object? value, ValidationContext context) =>
        value is DateOnly date && date > AppClock.Today
            ? new ValidationResult("The date can't be in the future.", [context.MemberName!])
            : ValidationResult.Success;
}
