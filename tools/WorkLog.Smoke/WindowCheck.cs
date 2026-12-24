using System.Collections.Concurrent;
using System.Diagnostics;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using System.Text.RegularExpressions;
using WorkLog.Dashboard;
using WorkLog.Infrastructure;
using WorkLog.Repositories;

namespace WorkLog.Smoke;

// The packaged window check. It OPENS A REAL WINDOW: run it only as the profile's "Visible checks" say.
// Exit codes: 0 passed, 1 failed or wrong arguments, 2 not run because this machine has no WebView2 runtime.
[SupportedOSPlatform("windows")]
internal sealed partial class WindowCheck
{
    private static readonly TimeSpan Limit = TimeSpan.FromMinutes(3);
    private const string FrontMessage = "Brought the running dashboard window to the front.";

    private readonly string executable;
    private readonly string root;
    private readonly string data;
    private readonly string menu;
    private readonly int port;
    private readonly ConcurrentQueue<string> output = new();
    private string step = "setup";

    // Every place is the check's own: a new fixture folder and a free port.
    private WindowCheck(string packaged)
    {
        root = Path.GetFullPath(Path.Combine("artifacts", "window-check", Guid.NewGuid().ToString("N")));
        executable = Path.GetFullPath(packaged);
        data = Path.Combine(root, "data");
        menu = Path.Combine(root, "start-menu");
        port = FreePort();
    }

    private string Installation => Path.Combine(root, "installation");
    private string Repository => Path.Combine(root, "repository");
    private string AppLog => Path.Combine(data, "app-window.log");

    public static async Task<int> RunAsync(IReadOnlyList<string> arguments)
    {
        var dryRun = arguments is [_, "--dry-run"] or ["--dry-run", _];
        var named = arguments.Where(argument => !argument.StartsWith('-')).ToList();
        if (named is not [var packaged] || arguments.Count != (dryRun ? 2 : 1))
        {
            Console.Error.WriteLine("WINDOW CHECK NOT STARTED: Usage: --window-check <packaged worklog.exe> [--dry-run]");
            return 1;
        }
        var check = new WindowCheck(packaged);
        var runtime = WebViewRuntime.IsAvailable();
        if (dryRun)
        {
            Console.WriteLine("WINDOW CHECK DRY RUN: nothing was started or written.");
            Console.WriteLine("executable: " + check.executable);
            Console.WriteLine("fixture: " + check.root);
            Console.WriteLine("data directory: " + check.data);
            Console.WriteLine("Start menu folder: " + check.menu);
            Console.WriteLine("port: " + check.port);
            Console.WriteLine("WebView2 runtime: " + (runtime ? "available" : "missing"));
            return 0;
        }
        // Without the runtime the program would open the default browser, so nothing is started.
        if (!runtime)
        {
            Console.WriteLine("WINDOW CHECK SKIPPED: the Microsoft Edge WebView2 runtime is not installed on this machine.");
            return 2;
        }
        return await check.ExecuteAsync();
    }

    private async Task<int> ExecuteAsync()
    {
        Directory.CreateDirectory(root);
        var launches = new List<Process>();
        using var job = new WindowCheckJob();
        using var timeout = new CancellationTokenSource(Limit);
        try
        {
            await Task.Run(() => StepsAsync(job, launches, timeout.Token)).WaitAsync(Limit);
            Console.WriteLine("WINDOW CHECK PASSED. Logs: " + root);
            return 0;
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            var reason = e is OperationCanceledException or TimeoutException && timeout.IsCancellationRequested
                ? $"the whole check took longer than {Limit.TotalMinutes} minutes"
                : e.Message;
            Console.Error.WriteLine($"WINDOW CHECK FAILED at \"{step}\": {reason}");
            Console.Error.WriteLine("App log:" + Environment.NewLine + ReadShared(AppLog));
            Console.Error.WriteLine("Program output:" + Environment.NewLine + string.Join(Environment.NewLine, output));
            Console.Error.WriteLine("Logs: " + root);
            return 1;
        }
        finally
        {
            job.Dispose();
            foreach (var launch in launches)
            {
                launch.WaitForExit(5000);
                launch.Dispose();
            }
            File.WriteAllLines(Path.Combine(root, "output.log"), output);
            if (File.Exists(AppLog))
                File.Copy(AppLog, Path.Combine(root, "app-window.log"), overwrite: true);
            // The copy of the package is large and says nothing that the logs do not.
            try
            {
                if (Directory.Exists(Installation))
                    Directory.Delete(Installation, recursive: true);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { Console.Error.WriteLine("Left in place: " + Installation); }
        }
    }

    private async Task StepsAsync(WindowCheckJob job, List<Process> launches, CancellationToken token)
    {
        Begin("copy the package");
        // A copy, so that the marker of the Start menu entry is not written into the package, and each run is a first run.
        CopyInstallation(Path.GetDirectoryName(executable)!, Installation);
        Directory.CreateDirectory(Repository);
        GitRepository.Run(Repository, "init");
        var userEntries = UserEntries();

        Begin("default launch");
        var first = Launch(job, launches);
        await WaitAsync(() => PageLoaded().IsMatch(ReadShared(AppLog)), "the interface was not ready", 90, token, first);
        var instance = Json.Decode<DashboardLock>(File.ReadAllText(Path.Combine(data, "dashboard.lock")));
        Require(instance.Window && instance.Port == port, "the lock does not record a window on the chosen port");
        using var program = Process.GetProcessById(instance.Pid);
        Require(job.Contains(program), "the dashboard process is not one that this check started");

        Begin("Start menu entry");
        await WaitAsync(() => ReadShared(AppLog).Contains("start menu entry added", StringComparison.Ordinal),
            "the entry was not added", 30, token, first);
        CheckEntry();

        Begin("second launch");
        var second = Launch(job, launches);
        using (var limit = CancellationTokenSource.CreateLinkedTokenSource(token))
        {
            limit.CancelAfter(TimeSpan.FromSeconds(30));
            await second.WaitForExitAsync(limit.Token);
        }
        second.WaitForExit();
        Require(second.ExitCode == 0, $"the second launch exited with {second.ExitCode}");
        await WaitAsync(() => output.Any(line => line.Contains(FrontMessage, StringComparison.Ordinal)),
            "the second launch did not front the window", 5, token);
        Require(!first.HasExited, "the first launch ended");

        Begin("close the window");
        program.Refresh();
        var window = program.MainWindowHandle;
        Require(window != 0, "the dashboard process has no window");
        // Reported only: whether another program may take the foreground depends on the desktop.
        Console.WriteLine("foreground window is the dashboard: " + (GetForegroundWindow() == window));
        Require(program.CloseMainWindow(), "the window did not accept the close request");
        await WaitAsync(() => first.HasExited, "the launch did not end after the close", 30, token);
        first.WaitForExit();
        Require(first.ExitCode == 0, $"the launch exited with {first.ExitCode}");

        Begin("after the close");
        await WaitAsync(() => job.Running() == 0, "processes that the check started are still running", 20, token);
        Require(!File.Exists(Path.Combine(data, "dashboard.lock")), "dashboard.lock is still there");
        using (new FileStream(Path.Combine(data, "dashboard.lock.lease"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None))
        {
        }
        var listener = new TcpListener(IPAddress.Loopback, port);
        listener.Start();
        listener.Stop();
        var log = ReadShared(AppLog);
        Require(log.Contains("window closed", StringComparison.Ordinal) && log.Contains("app mode stopped", StringComparison.Ordinal),
            "the app log does not record the close");
        Require(userEntries.SequenceEqual(UserEntries()), "a WorkLog entry of the real Start menu was added or changed");
        var written = Directory.GetFiles(root, "*.lnk", SearchOption.AllDirectories);
        Require(written.All(path => path.StartsWith(menu + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)),
            "a shortcut was written outside the override folder");
    }

    private Process Launch(WindowCheckJob job, List<Process> launches)
    {
        var start = new ProcessStartInfo(Path.Combine(Installation, "worklog.exe"))
        {
            WorkingDirectory = Repository,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };
        foreach (var argument in new[] { "dashboard", "--repository", Repository, "--data-dir", data, "--port", port.ToString(System.Globalization.CultureInfo.InvariantCulture) })
            start.ArgumentList.Add(argument);
        start.Environment["WORKLOG_DATA_DIR"] = data;
        start.Environment[StartMenuEntry.DirectoryVariable] = menu;
        var process = new Process { StartInfo = start };
        var name = "launch " + (launches.Count + 1);
        DataReceivedEventHandler record = (_, line) =>
        {
            // A connect address signs a browser in, so it never reaches a log.
            if (line.Data is not null)
                output.Enqueue($"{name}: {ConnectFragment().Replace(line.Data, "#<redacted>")}");
        };
        process.OutputDataReceived += record;
        process.ErrorDataReceived += record;
        process.Start();
        launches.Add(process);
        // At once: the launcher starts the program only after its own checks, and the program inherits the job.
        job.Add(process);
        process.StandardInput.Close();
        process.BeginOutputReadLine();
        process.BeginErrorReadLine();
        return process;
    }

    private void CheckEntry()
    {
        var path = Path.Combine(menu, StartMenuEntry.FileName);
        Require(File.Exists(path), "the entry is not in the override folder");
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")!)!;
        var arguments = (string)shell.CreateShortcut(path).Arguments;
        Require(arguments.Contains(Path.Combine(Installation, "worklog.exe"), StringComparison.OrdinalIgnoreCase),
            "the entry does not start the copied installation");
        dynamic application = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application")!)!;
        var identity = (string?)application.NameSpace(menu).ParseName(StartMenuEntry.FileName).ExtendedProperty("System.AppUserModel.ID");
        Require(identity == StartMenuEntry.ApplicationId, "the entry does not carry the application ID");
    }

    private void Begin(string name)
    {
        step = name;
        output.Enqueue("check: " + name);
        Console.WriteLine("window check: " + name);
    }

    private async Task WaitAsync(Func<bool> done, string failure, int seconds, CancellationToken token, Process? mustRun = null)
    {
        var clock = Stopwatch.StartNew();
        while (!done())
        {
            Require(mustRun is null || !mustRun.HasExited, failure + ": the program ended");
            Require(clock.Elapsed < TimeSpan.FromSeconds(seconds), $"{failure} within {seconds} seconds");
            await Task.Delay(100, token);
        }
    }

    private static void Require(bool condition, string message)
    {
        if (!condition)
            throw new InvalidOperationException(message);
    }

    private static string ReadShared(string path)
    {
        if (!File.Exists(path))
            return "";
        try
        {
            using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            return new StreamReader(stream).ReadToEnd();
        }
        catch (IOException)
        {
            return "";
        }
    }

    private static void CopyInstallation(string source, string target)
    {
        Require(File.Exists(Path.Combine(source, "worklog.exe")) && File.Exists(Path.Combine(source, "current.json"))
            && Directory.Exists(Path.Combine(source, "versions")), "the executable is not the top-level worklog.exe of a packaged build");
        Directory.CreateDirectory(target);
        foreach (var file in Directory.GetFiles(source, "*", SearchOption.AllDirectories))
        {
            var relative = Path.GetRelativePath(source, file);
            if (relative == StartMenuEntry.MarkerName)
                continue;
            var copy = Path.Combine(target, relative);
            Directory.CreateDirectory(Path.GetDirectoryName(copy)!);
            File.Copy(file, copy);
        }
    }

    private static string[] UserStartMenus() =>
    [
        Environment.GetFolderPath(Environment.SpecialFolder.StartMenu),
        Environment.GetFolderPath(Environment.SpecialFolder.Programs),
        Environment.GetFolderPath(Environment.SpecialFolder.CommonStartMenu),
        Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms)
    ];

    // Read only: the state of every WorkLog entry of the real Start menu.
    private static List<string> UserEntries()
    {
        var options = new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true };
        return [.. UserStartMenus().Where(Directory.Exists)
            .SelectMany(folder => Directory.EnumerateFiles(folder, "*WorkLog*.lnk", options))
            .Distinct(StringComparer.OrdinalIgnoreCase).Order(StringComparer.OrdinalIgnoreCase)
            .Select(path => new FileInfo(path))
            .Select(file => $"{file.FullName}|{file.Length}|{file.LastWriteTimeUtc.Ticks}")];
    }

    private static int FreePort()
    {
        while (true)
        {
            using var listener = new TcpListener(IPAddress.Loopback, 0);
            listener.Start();
            var free = ((IPEndPoint)listener.LocalEndpoint).Port;
            if (free != 47831 /* the user's dashboard */)
                return free;
        }
    }

    [GeneratedRegex(@"page loaded \(first authorized request [^)]*\): [23]\d\d")]
    private static partial Regex PageLoaded();

    [GeneratedRegex(@"#connect=\S*")]
    private static partial Regex ConnectFragment();

    [DllImport("user32.dll")]
    private static extern nint GetForegroundWindow();
}
