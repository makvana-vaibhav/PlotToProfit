using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// The builder sets a new password for an accountant or supervisor who forgot theirs.
public class ResetPasswordRequest
{
    [Required, MinLength(6)]
    public string NewPassword { get; set; } = string.Empty;
}
