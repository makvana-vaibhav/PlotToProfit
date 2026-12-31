using Microsoft.Extensions.Options;
using PlotToProfit.API.Configuration;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Services;

// Keeps the files of the papers in one folder. A file gets a random name here; the name it had on the
// person's computer is only stored in the database, and is never part of a path.
public interface IFileStore
{
    // Returns the random name.
    Task<string> SaveAsync(Stream content, string extension);
    // Null when the file is not there.
    Stream? Open(string storedName);
    void Delete(string storedName);
    // Deletes the files a procedure says nobody needs any more, and gives the result back.
    ManageFilesResult? DeleteOld(ManageFilesResult? result);
}

public class FileStore : IFileStore
{
    private readonly string _folder;
    private readonly ILogger<FileStore> _logger;

    public FileStore(IOptions<UploadSettings> settings, IWebHostEnvironment environment, ILogger<FileStore> logger)
    {
        _logger = logger;
        _folder = Path.GetFullPath(Path.Combine(environment.ContentRootPath, settings.Value.Folder));
        Directory.CreateDirectory(_folder);
    }

    public async Task<string> SaveAsync(Stream content, string extension)
    {
        var storedName = Guid.NewGuid().ToString("N") + extension;
        await using var file = new FileStream(PathOf(storedName), FileMode.CreateNew, FileAccess.Write);
        await content.CopyToAsync(file);
        return storedName;
    }

    public Stream? Open(string storedName)
    {
        var path = PathOf(storedName);
        return File.Exists(path) ? File.OpenRead(path) : null;
    }

    // The database no longer points at this file, so a problem here is only logged: at worst a file
    // stays on the disk that nobody can open.
    public void Delete(string storedName)
    {
        try
        {
            File.Delete(PathOf(storedName));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            _logger.LogWarning(ex, "The old file {StoredName} could not be deleted", storedName);
        }
    }

    public ManageFilesResult? DeleteOld(ManageFilesResult? result)
    {
        if (result?.Success == 1 && !string.IsNullOrEmpty(result.OldFiles))
            foreach (var storedName in result.OldFiles.Split('|')) Delete(storedName);
        return result;
    }

    // GetFileName drops any folder, so nothing outside the uploads folder can be reached.
    private string PathOf(string storedName) => Path.Combine(_folder, Path.GetFileName(storedName));
}
