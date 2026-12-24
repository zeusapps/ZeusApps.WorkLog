using System.Runtime.InteropServices;

namespace WorkLog.Dashboard;

// The window library downloads and runs an installer when the WebView2 runtime is missing, so the launch checks first,
// with the same loader function that the library uses.
internal static class WebViewRuntime
{
    public const string MissingMessage = "The Microsoft Edge WebView2 runtime is not installed, so the dashboard opens in your browser instead of its own window.";
    // For the Start menu entry, which has no console to hold a server.
    public const string MissingForShortcutMessage = "The Microsoft Edge WebView2 runtime is not installed, so the dashboard cannot open its own window. "
        + "Install the runtime, or run \"worklog dashboard --no-open\" in a terminal and open the printed address in a browser.";

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetAvailableVersion([MarshalAs(UnmanagedType.LPWStr)] string? browserExecutableFolder, out nint version);

    public static bool IsAvailable() => IsAvailable(Query);

    internal static bool IsAvailable(Func<(int Result, string? Version)> query)
    {
        var (result, version) = query();
        return result == 0 && !string.IsNullOrEmpty(version);
    }

    // Loads the loader by name: a single-file executable extracts it outside its own folder.
    internal static (int Result, string? Version) Query()
    {
        if (!NativeLibrary.TryLoad("WebView2Loader.dll", typeof(WebViewRuntime).Assembly, null, out var library))
            return (-1, null);
        try
        {
            if (!NativeLibrary.TryGetExport(library, "GetAvailableCoreWebView2BrowserVersionString", out var export))
                return (-1, null);
            var result = Marshal.GetDelegateForFunctionPointer<GetAvailableVersion>(export)(null, out var version);
            try
            {
                return (result, Marshal.PtrToStringUni(version));
            }
            finally
            {
                Marshal.FreeCoTaskMem(version);
            }
        }
        finally
        {
            NativeLibrary.Free(library);
        }
    }
}
