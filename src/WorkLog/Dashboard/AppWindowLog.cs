using System.Globalization;
using System.Text.RegularExpressions;

namespace WorkLog.Dashboard;

// The app window has no console, so what it observes goes to a file in the data directory.
internal sealed partial class AppWindowLog(string dataDirectory)
{
    internal const int MaximumBytes = 1_048_576;
    private readonly Lock gate = new();

    public string Path { get; } = System.IO.Path.Combine(dataDirectory, "app-window.log");

    public void Write(string message)
    {
        // A connect address signs a browser in, so it never reaches the file.
        var line = $"{DateTimeOffset.UtcNow.ToString("O", CultureInfo.InvariantCulture)} [{Environment.ProcessId}] {ConnectFragment().Replace(message, "#<redacted>")}";
        lock (gate)
        {
            try
            {
                Directory.CreateDirectory(dataDirectory);
                // A few lines a launch; start over instead of growing without limit.
                if (new FileInfo(Path) is { Exists: true, Length: > MaximumBytes })
                    File.Delete(Path);
                File.AppendAllText(Path, line + Environment.NewLine);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { }
        }
    }

    [GeneratedRegex(@"#connect=\S*")]
    private static partial Regex ConnectFragment();
}
