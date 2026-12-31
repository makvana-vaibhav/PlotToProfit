namespace PlotToProfit.API.Configuration;

// Where the papers are kept ("Uploads" in appsettings, Uploads__Folder on the server). It is outside
// any web root: a file can only be read through GET /api/documents/{id}/file, which checks who is asking.
public class UploadSettings
{
    // A plain name is a folder next to the API. On the server it is a Docker volume, so the files
    // stay when the container is replaced.
    public string Folder { get; set; } = "uploads";
}
