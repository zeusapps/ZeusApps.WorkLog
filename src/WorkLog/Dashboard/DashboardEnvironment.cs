namespace WorkLog.Dashboard;

// What a dashboard launch does outside the server. Tests replace each of these.
internal sealed record DashboardEnvironment
{
    public Action<string> Print { get; init; } = Console.WriteLine;
    public Action<string> OpenBrowser { get; init; } = OpenDefaultBrowser;
    public Func<bool> RuntimeAvailable { get; init; } = WebViewRuntime.IsAvailable;
    public Func<string, string?, Action<string>, IWindowHost> CreateWindow { get; init; } = (data, icon, log) => new PhotinoWindowHost(data, icon, log);
    public Action<string> SetApplicationId { get; init; } = WindowsNative.SetApplicationId;
    public Action<int> AllowForeground { get; init; } = WindowsNative.AllowForeground;
    public Action<string> ShowFailure { get; init; } = WindowsNative.ShowError;
    public TimeProvider Time { get; init; } = TimeProvider.System;
    // Opens an outside address from the window; fails so that the interface can say so.
    public Action<string> OpenAddress { get; init; } = OpenWithShell;
    // The running program, from which a versioned installation is detected.
    public string? Executable { get; init; } = Environment.ProcessPath;
    public string? StartMenuDirectory { get; init; } = StartMenuEntry.DefaultDirectory();

    private static void OpenDefaultBrowser(string url)
    {
        try
        {
            OpenWithShell(url);
        }
        catch (InvalidOperationException e)
        {
            Console.Error.WriteLine("Could not open the browser. Open the printed local URL. " + e.Message);
        }
    }

    private static void OpenWithShell(string url)
    {
        try
        {
            ShellOpener.Open(url);
        }
        catch (System.ComponentModel.Win32Exception e)
        {
            throw new InvalidOperationException("Could not open the default browser. " + e.Message, e);
        }
    }
}
