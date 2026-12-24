using WorkLog.Installation;

namespace WorkLog.Dashboard;

internal sealed record ShortcutFields(string Target, string Arguments, string WorkingDirectory, string? Icon, string Description, string ApplicationId);

// The "WorkLog" Start menu entry of a versioned installation: offered once, so a deleted entry stays deleted, and a file
// of that name that is already there is left alone.
internal static class StartMenuEntry
{
    public const string FileName = "WorkLog.lnk";
    // The window's process and the entry carry the same identity, so the running window groups under the entry and
    // pinning it pins the entry, not one version's payload.
    public const string ApplicationId = "ZeusApps.WorkLog";
    // In the installation root, which updates keep.
    public const string MarkerName = "start-menu.offered";
    // Replaces the user's Start menu folder: for tests and packaged checks.
    public const string DirectoryVariable = "WORKLOG_START_MENU_DIR";

    public static string? DefaultDirectory() => Environment.GetEnvironmentVariable(DirectoryVariable) is { Length: > 0 } directory
        ? directory
        : Environment.GetFolderPath(Environment.SpecialFolder.Programs);

    // Never throws: the entry is a convenience, and the dashboard is already running.
    public static void Offer(string? executable, string? directory, string? icon, Action<string> log)
    {
        if (!OperatingSystem.IsWindows() || executable is null || string.IsNullOrEmpty(directory))
            return;
        try
        {
            // The marker is read first: validating an installation hashes its files.
            var candidate = Path.GetDirectoryName(Path.GetDirectoryName(Path.GetDirectoryName(Path.GetFullPath(executable))));
            if (candidate is null || File.Exists(Path.Combine(candidate, MarkerName)))
                return;
            if (InstallationLayout.FindRoot(executable) is not { } root)
                return;
            var entry = Path.Combine(directory, FileName);
            if (!File.Exists(entry))
            {
                Directory.CreateDirectory(directory);
                ShellLink.Create(entry, Fields(root, icon));
                log("start menu entry added");
            }
            else
                log("start menu entry already there: left as it was");
            // Written last, so that a failed write is tried again at the next launch.
            File.WriteAllText(Path.Combine(root, MarkerName), "The WorkLog Start menu entry was offered. Delete this file to have it offered again.\n");
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            log($"start menu entry not added: {e.GetType().Name}: {e.Message}");
        }
    }

    // The console host without a window, so that the console program behind it shows none. The launcher path follows updates.
    internal static ShortcutFields Fields(string root, string? icon) => new(
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "conhost.exe"),
        $"--headless \"{Path.Combine(root, "worklog.exe")}\" dashboard --from-shortcut",
        root, icon, "Open the WorkLog dashboard", ApplicationId);
}
