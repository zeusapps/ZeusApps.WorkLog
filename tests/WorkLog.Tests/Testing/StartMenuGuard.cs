using System.Runtime.CompilerServices;
using WorkLog.Dashboard;

namespace WorkLog.Tests.Testing;

// No test may reach the user's Start menu, also one that forgets to replace the folder: the override applies to the whole run.
internal static class StartMenuGuard
{
    public static string Directory { get; } = Path.Combine(Path.GetTempPath(), "worklog-tests", "start-menu");

#pragma warning disable CA2255 // The initializer is the point: it runs before any test.
    [ModuleInitializer]
    internal static void Redirect() => Environment.SetEnvironmentVariable(StartMenuEntry.DirectoryVariable, Directory);
#pragma warning restore CA2255
}
