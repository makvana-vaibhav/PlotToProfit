namespace PlotToProfit.API.Helpers;

// The kinds of file a paper can be. The kind is read from the first bytes of the file itself, because its
// name and the type the browser sends can say anything: "bill.pdf" may well be a web page or a program.
public record FileType(string ContentType, string[] Extensions);

public static class FileTypes
{
    public const int MaxBytes = 5 * 1024 * 1024;

    // The largest request the upload address reads at all. Above 5 MB the answer is still a clear message;
    // only far above it the server stops reading. The same limit is in frontend/nginx.conf.
    public const int MaxRequestBytes = 20 * 1024 * 1024;

    public const string TooLarge = "This file is larger than 5 MB. Scan it at a lower quality, or split it.";

    private static readonly FileType Pdf = new("application/pdf", [".pdf"]);
    private static readonly FileType Jpg = new("image/jpeg", [".jpg", ".jpeg"]);
    private static readonly FileType Png = new("image/png", [".png"]);
    private static readonly FileType WebP = new("image/webp", [".webp"]);

    // Null when it is none of the four.
    public static async Task<FileType?> DetectAsync(Stream file)
    {
        var start = new byte[12];
        var read = await file.ReadAtLeastAsync(start, start.Length, throwOnEndOfStream: false);
        file.Position = 0;
        if (read < start.Length) return null;

        if (start.AsSpan().StartsWith("%PDF-"u8)) return Pdf;
        if (start.AsSpan().StartsWith(new byte[] { 0xFF, 0xD8, 0xFF })) return Jpg;
        if (start.AsSpan().StartsWith(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A })) return Png;
        if (start.AsSpan().StartsWith("RIFF"u8) && start.AsSpan(8).StartsWith("WEBP"u8)) return WebP;   // bytes 4 to 7 are the size
        return null;
    }

    // The name to show and to download with: no folders, no control characters, at most 200 characters, and an
    // ending that fits what the file really is ("photo.html" that is a PNG becomes "photo.html.png").
    public static string CleanName(string? name, FileType type)
    {
        name = (name ?? "").Split('/', '\\')[^1];
        name = new string(name.Where(c => !char.IsControl(c)).ToArray()).Trim();
        if (name.Length == 0) name = "paper";

        var ending = Path.GetExtension(name);
        if (type.Extensions.Contains(ending, StringComparer.OrdinalIgnoreCase)) name = name[..^ending.Length];
        else ending = type.Extensions[0];

        return (name.Length > 200 - ending.Length ? name[..(200 - ending.Length)] : name) + ending;
    }
}
