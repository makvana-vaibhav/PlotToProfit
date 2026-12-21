using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;
using PlotToProfit.API.Configuration;

namespace PlotToProfit.API.Services;

public class EmailCodes(IEmailSender sender, IOptions<JwtSettings> jwt) : IEmailCodes
{
    public string NewCode() => RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");

    // There are only a million codes, so a plain hash could be undone by trying them all. This one also
    // needs the API's secret key. The purpose and email are part of it, so a code works only for those.
    public string Hash(string purpose, string email, string code) =>
        Convert.ToHexString(HMACSHA256.HashData(
            Encoding.UTF8.GetBytes(jwt.Value.SecretKey), Encoding.UTF8.GetBytes($"{purpose}|{email}|{code}")));

    public Task SendAsync(string purpose, string email, string code)
    {
        var why = purpose switch
        {
            CodePurpose.SignUp => "to create your PlotToProfit account",
            CodePurpose.ResetPassword => "to set a new password for PlotToProfit",
            _ => "to use this email with your PlotToProfit account"
        };
        return sender.SendAsync(email, $"{code} is your PlotToProfit code", $"""
            Your code is {code}

            Type it in {why}. It works for 10 minutes.

            Nobody from PlotToProfit will ever ask you for this code, so don't share it.
            If you didn't ask for it, you can ignore this email.
            """);
    }
}
