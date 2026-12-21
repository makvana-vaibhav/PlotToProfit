using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Options;
using PlotToProfit.API.Configuration;

namespace PlotToProfit.API.Services;

// Sends plain text emails through the mail account in the settings (see EmailSettings).
public class EmailSender(IOptions<EmailSettings> options, IWebHostEnvironment environment, ILogger<EmailSender> logger) : IEmailSender
{
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(20);
    private readonly EmailSettings _settings = options.Value;

    public async Task SendAsync(string to, string subject, string body)
    {
        if (string.IsNullOrWhiteSpace(_settings.Host))
        {
            if (!environment.IsDevelopment())
                throw new InvalidOperationException("Email is not set up: fill in the Email settings (EMAIL_HOST and the others in .env).");
            await SaveToFileAsync(to, subject, body);
            return;
        }

        var from = string.IsNullOrWhiteSpace(_settings.FromAddress) ? _settings.Username : _settings.FromAddress;
        using var message = new MailMessage(new MailAddress(from, _settings.FromName), new MailAddress(to))
        {
            Subject = subject,
            Body = body.ReplaceLineEndings("\r\n")   // the line endings emails use
        };
        using var client = new SmtpClient(_settings.Host, _settings.Port)
        {
            EnableSsl = true,
            Credentials = new NetworkCredential(_settings.Username, _settings.Password)
        };
        using var timeout = new CancellationTokenSource(Timeout);
        await client.SendMailAsync(message, timeout.Token);
    }

    // Local testing without a mail account. The tests read the codes from here too.
    private async Task SaveToFileAsync(string to, string subject, string body)
    {
        var folder = Path.Combine(environment.ContentRootPath, "dev-mail");
        Directory.CreateDirectory(folder);
        // The address is never part of the file name: it is whatever somebody typed.
        var file = Path.Combine(folder, $"{DateTime.UtcNow:yyyyMMdd-HHmmss-fff}-{Guid.NewGuid():N}.txt");
        await File.WriteAllTextAsync(file, $"To: {to}\nSubject: {subject}\n\n{body}\n");
        logger.LogInformation("Email is not set up, so this one was saved to {File}. {Subject}", file, subject);
    }
}
