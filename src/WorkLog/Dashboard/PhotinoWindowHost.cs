using System.Drawing;
using Photino.NET;

namespace WorkLog.Dashboard;

// The only code that uses the window library. Only the app mode creates it, and Photino types stay in its own members,
// so `serve` and the other commands never load the library.
internal sealed class PhotinoWindowHost(string dataDirectory, string? iconPath, Action<string> log) : IWindowHost
{
    private readonly Lock gate = new();
    private readonly WindowPlacementStore placements = new(dataDirectory);
    private readonly NormalBoundsTracker tracker = new();
    private PhotinoWindow? window;
    private nint handle;
    private bool closeRequested;

    public Task RunAsync(string startUrl)
    {
        if (!OperatingSystem.IsWindows())
            throw new PlatformNotSupportedException("The dashboard window requires Windows.");
        var closed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        // The window library needs a single-threaded apartment.
        var thread = new Thread(() =>
        {
            try
            {
                Run(startUrl);
                closed.SetResult();
            }
            catch (Exception e)
            {
                closed.SetException(e);
            }
        })
        {
            Name = "WorkLog window"
        };
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();
        return closed.Task;
    }

    public void BringToFront()
    {
        lock (gate)
        {
            if (handle != 0)
                WindowsNative.BringToFront(handle);
        }
    }

    public void Close()
    {
        lock (gate)
        {
            closeRequested = true;
            if (handle != 0)
                WindowsNative.PostClose(handle);
        }
    }

    private void Run(string startUrl)
    {
        var webViewDirectory = Path.Combine(Path.GetFullPath(dataDirectory), "webview");
        // The library copies this path into a buffer of 256 characters.
        if (webViewDirectory.Length >= 256)
            throw new InvalidOperationException("The data directory path is too long for the dashboard window. Choose a shorter --data-dir, or use --no-open.");
        Directory.CreateDirectory(webViewDirectory);
        var saved = placements.Load();
        // Without a window there are no screens to ask, so this is an estimate that is corrected once the window exists.
        var estimate = WindowPlacementRules.Resolve(saved, []);

        // The library's own log prints the connect address.
        var created = new PhotinoWindow { LogVerbosity = 0 };
        created.SetTitle("WorkLog")
            .SetTemporaryFilesPath(webViewDirectory)
            // On by default, and it registers the program in the user's Start menu.
            .SetNotificationsEnabled(false)
            .SetIgnoreCertificateErrorsEnabled(false)
            .SetGrantBrowserPermissions(false)
            .SetSize(estimate.Bounds.Width, estimate.Bounds.Height)
            .SetMinSize(estimate.MinimumWidth, estimate.MinimumHeight)
            .RegisterSizeChangedHandler((_, _) => Observe())
            .RegisterLocationChangedHandler((_, _) => Observe())
            .RegisterWindowClosingHandler((_, _) => Closing())
            .RegisterWindowCreatedHandler((_, _) => Created(saved));
        if (iconPath is not null)
            created.SetIconFile(iconPath);
        created.Load(new Uri(startUrl));
        window = created;
        try
        {
            created.WaitForClose();
        }
        finally
        {
            lock (gate)
                handle = 0;
        }
        log("window closed");
    }

    // The native window, and with it the screens, exists from here on.
    private void Created(SavedWindow? saved)
    {
        var created = window!;
        log("window created");
        var placement = WindowPlacementRules.Resolve(saved, Screens(created));
        // The position first: a move to a screen with another scale rescales the size.
        created.SetLocation(new Point(placement.Bounds.X, placement.Bounds.Y));
        created.SetSize(placement.Bounds.Width, placement.Bounds.Height);
        created.SetMinSize(placement.MinimumWidth, placement.MinimumHeight);
        tracker.Observe(placement.Bounds, maximized: false, minimized: false);
        if (placement.Maximized)
        {
            // Told here: the window's own report of it comes before the handle is known and is not observed.
            tracker.Observe(placement.Bounds, maximized: true, minimized: false);
            created.SetMaximized(true);
        }
        lock (gate)
        {
            handle = created.WindowHandle;
            if (closeRequested)
                WindowsNative.PostClose(handle);
        }
    }

    private void Observe()
    {
        // The library raises these also while it creates the window, when there is nothing to ask yet.
        if (handle == 0)
            return;
        var current = window!;
        var location = current.Location;
        var size = current.Size;
        // Full screen is a passing state too: what was seen before it is kept.
        tracker.Observe(new Bounds(location.X, location.Y, size.Width, size.Height), current.Maximized,
            WindowsNative.IsMinimized(handle) || current.FullScreen);
    }

    // Returns false: closing is never cancelled.
    private bool Closing()
    {
        log("window closing");
        var current = window!;
        // A last look; a window that is closed while minimized keeps what was observed before.
        Observe();
        if (tracker.Snapshot(Screens(current)) is { } snapshot && !placements.Save(snapshot))
            log("window placement could not be saved");
        return false;
    }

    private static List<Screen> Screens(PhotinoWindow source)
    {
        var main = source.MainMonitor.MonitorArea;
        return [.. source.Monitors.Select(monitor => new Screen(
            new Bounds(monitor.WorkArea.X, monitor.WorkArea.Y, monitor.WorkArea.Width, monitor.WorkArea.Height),
            monitor.Scale > 0 ? monitor.Scale : 1.0,
            monitor.MonitorArea == main))];
    }
}
