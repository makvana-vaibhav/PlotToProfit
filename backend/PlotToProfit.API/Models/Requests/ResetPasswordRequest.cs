using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// The builder sets a new password for a supervisor who forgot theirs.
public class ResetPasswordRequest
{
    [Required, MinLength(6)]
    public string NewPassword { get; set; } = string.Empty;
}
