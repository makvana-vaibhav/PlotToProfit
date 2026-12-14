using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

public class ChangePasswordRequest : IValidatableObject
{
    [Required]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required, MinLength(6)]
    public string NewPassword { get; set; } = string.Empty;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (NewPassword == CurrentPassword)
            yield return new ValidationResult("The new password must be different from the current one.", [nameof(NewPassword)]);
    }
}
