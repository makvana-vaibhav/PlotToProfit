namespace PlotToProfit.API.Services;

public interface IEmailSender
{
    // Throws when the email can't be sent.
    Task SendAsync(string to, string subject, string body);
}
