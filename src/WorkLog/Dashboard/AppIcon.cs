namespace WorkLog.Dashboard;

// The window library and a shortcut take an icon as a file, so the embedded icon is written to the data directory.
internal static class AppIcon
{
    public const string FileName = "worklog.ico";

    // Writes the file when it is missing. Returns its path, or null when it could not be written: the icon is not worth
    // failing a launch for.
    public static string? Ensure(string dataDirectory)
    {
        var path = Path.Combine(dataDirectory, FileName);
        try
        {
            if (File.Exists(path))
                return path;
            using var resource = typeof(AppIcon).Assembly.GetManifestResourceStream("WorkLog.Dashboard.worklog.ico")!;
            using var content = new MemoryStream();
            resource.CopyTo(content);
            Directory.CreateDirectory(dataDirectory);
            var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
            File.WriteAllBytes(temporary, content.ToArray());
            File.Move(temporary, path, overwrite: true);
            return path;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }
}
