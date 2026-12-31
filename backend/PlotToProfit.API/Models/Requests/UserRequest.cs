using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// A login for an accountant or a supervisor. Builders make their own login (SignUpRequest).
public class UserRequest : IValidatableObject
{
    [Required, MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Required, RegularExpression("^[0-9]{10}$", ErrorMessage = "Enter a 10-digit mobile number.")]
    public string PhoneNumber { get; set; } = string.Empty;

    // Only used when creating a user. To change it later use PUT /api/users/{id}/password.
    [MinLength(6)]
    public string? Password { get; set; }

    [AllowedValues("Accountant", "Supervisor", ErrorMessage = "Role must be Accountant or Supervisor.")]
    public string Role { get; set; } = "Supervisor";

    // Only for a supervisor. An accountant works on all of the builder's projects.
    public int? ProjectId { get; set; }

    public bool IsActive { get; set; } = true;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Role == "Supervisor" && ProjectId is null or <= 0)
            yield return new ValidationResult("Choose the project this supervisor works on.", [nameof(ProjectId)]);
    }
}
