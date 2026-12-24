using System.Diagnostics;
using System.Runtime.Versioning;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace WorkLog.Dashboard;

// Opens an address or a file with its registered program. The launcher ends, with itself, every process that this one
// starts, so a browser or editor that was not running yet would end with WorkLog. The running Explorer is asked to start
// it instead, which keeps it outside.
internal static partial class ShellOpener
{
    // Explorer can hang or wait on its own error box; a request and the end of the program must not wait with it.
    private static readonly TimeSpan Limit = TimeSpan.FromSeconds(10);

    public static void Open(string target) => Open(target, HasProgram, ThroughExplorer, Directly, Limit);

    // Returns whether Explorer took the target. It gives no result of the start, so a target that has no program goes
    // to the direct start, which reports that. The direct start also opens the target when the Explorer route fails.
    // When Explorer does not answer in time, it may still open the target, so nothing else is started.
    internal static bool Open(string target, Func<string, bool> hasProgram, Action<string> explorer, Action<string> direct, TimeSpan limit)
    {
        if (hasProgram(target))
        {
            Exception? failure = null;
            var thread = new Thread(() =>
            {
                try
                {
                    explorer(target);
                }
                catch (Exception e) when (e is not OutOfMemoryException)
                {
                    failure = e;
                }
            })
            {
                IsBackground = true
            };
            // The shell's objects need a single-threaded apartment.
            if (OperatingSystem.IsWindows())
                thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
            if (!thread.Join(limit))
                throw new InvalidOperationException("Explorer did not answer in time, so it is not known whether the program opened.");
            if (failure is null)
                return true;
        }
        direct(target);
        return false;
    }

    // An address needs a registered handler for its scheme. A file path is left to Explorer.
    internal static bool HasProgram(string target)
    {
        var scheme = Scheme().Match(target);
        if (!scheme.Success || !OperatingSystem.IsWindows())
            return true;
        using var key = Registry.ClassesRoot.OpenSubKey(scheme.Groups[1].Value);
        return key is not null;
    }

    // Two characters or more, so that a drive letter is not a scheme.
    [GeneratedRegex("^([A-Za-z][A-Za-z0-9+.-]+):")]
    private static partial Regex Scheme();

    private static void Directly(string target) => Process.Start(new ProcessStartInfo(target) { UseShellExecute = true })?.Dispose();

    private static void ThroughExplorer(string target)
    {
        if (!OperatingSystem.IsWindows())
            throw new PlatformNotSupportedException();
        AskDesktop(target);
    }

    // ShellExecute of the desktop's shell object, which runs inside Explorer.
    [SupportedOSPlatform("windows")]
    private static void AskDesktop(string target)
    {
        // The browser may take the foreground.
        WindowsNative.AllowForeground(-1 /* any process */);
        dynamic windows = Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("9BA05972-F6A8-11CF-A442-00A0C90A8F39"))!)!;
        object location = 0 /* desktop */;
        object root = null!;
        var handle = 0;
        dynamic desktop = windows.FindWindowSW(ref location, ref root, 8 /* desktop window */, ref handle, 1 /* with its object */);
        desktop.Document.Application.ShellExecute(target);
    }
}
