using System.Runtime.InteropServices;

namespace WorkLog.Dashboard;

// The Windows calls of the application window. All are safe from any thread.
internal static class WindowsNative
{
    public static void PostClose(nint window) => PostMessage(window, 0x0010 /* WM_CLOSE */, 0, 0);

    public static bool IsMinimized(nint window) => IsIconic(window);

    public static void BringToFront(nint window)
    {
        if (IsIconic(window))
            ShowWindowAsync(window, 9 /* SW_RESTORE */);
        SetForegroundWindow(window);
    }

    // Called by the process that was started last, which may take the foreground, to pass that right on.
    public static void AllowForeground(int processId) => AllowSetForegroundWindow(processId);

    // Must run before the process shows its first window.
    public static void SetApplicationId(string applicationId) =>
        Marshal.ThrowExceptionForHR(SetCurrentProcessExplicitAppUserModelID(applicationId));

    public static void ShowError(string message) => MessageBox(0, message, "WorkLog", 0x00010010 /* error icon, set foreground */);

    [DllImport("user32.dll", EntryPoint = "PostMessageW")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool PostMessage(nint window, uint message, nint wParam, nint lParam);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool IsIconic(nint window);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool ShowWindowAsync(nint window, int command);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool SetForegroundWindow(nint window);

    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool AllowSetForegroundWindow(int processId);

    [DllImport("shell32.dll")]
    private static extern int SetCurrentProcessExplicitAppUserModelID([MarshalAs(UnmanagedType.LPWStr)] string applicationId);

    [DllImport("user32.dll", EntryPoint = "MessageBoxW", CharSet = CharSet.Unicode)]
    private static extern int MessageBox(nint owner, string text, string caption, uint type);
}
