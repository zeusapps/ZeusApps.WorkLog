using WorkLog.Configuration;

namespace WorkLog.Dashboard;

// The default launch: the dashboard in its own window, held until the window is closed.
internal static class DashboardApp
{
    // fromShortcut: started by the Start menu entry, which has no console to print a failure to.
    public static async Task RunAsync(string? dataDirectory, string? repository, int port, bool fromShortcut,
        DashboardEnvironment environment, CancellationToken token)
    {
        AppWindowLog? log = null;
        try
        {
            var settings = new LocalSettings(dataDirectory);
            log = new AppWindowLog(settings.DataDirectory);
            log.Write("app mode starting");
            if (!environment.RuntimeAvailable())
            {
                // A server started by the entry would be a hidden process that nothing stops, so this is a failed start.
                if (fromShortcut)
                    throw new InvalidOperationException(WebViewRuntime.MissingForShortcutMessage);
                log.Write("web view runtime missing: running without a window");
                environment.Print(WebViewRuntime.MissingMessage);
                await DashboardHost.RunAsync(settings, repository, port, noOpen: false, token, environment);
            }
            else
            {
                var icon = AppIcon.Ensure(settings.DataDirectory);
                try
                {
                    environment.SetApplicationId(StartMenuEntry.ApplicationId);
                }
                catch (Exception e) when (e is not OutOfMemoryException)
                {
                    // Only the taskbar grouping depends on it.
                    log.Write($"application id not set: {e.GetType().Name}: {e.Message}");
                }
                var window = environment.CreateWindow(settings.DataDirectory, icon, log.Write);
                // The Start menu entry has no checkout, and its own folder must not count as one.
                await DashboardHost.RunAsync(settings, repository ?? (fromShortcut ? "" : null), port, noOpen: false, token, environment, window, log.Write,
                    ready: () => StartMenuEntry.Offer(environment.Executable, environment.StartMenuDirectory, icon, log.Write));
            }
            log.Write("app mode stopped");
        }
        catch (Exception e) when (e is not OutOfMemoryException && !token.IsCancellationRequested)
        {
            log?.Write($"app mode failed: {e.GetType().Name}: {e.Message}");
            if (fromShortcut)
                environment.ShowFailure("The WorkLog dashboard could not run.\n\n" + e.Message + (log is null ? "" : "\n\nLog: " + log.Path));
            // The program prints the failure.
            throw;
        }
    }
}
