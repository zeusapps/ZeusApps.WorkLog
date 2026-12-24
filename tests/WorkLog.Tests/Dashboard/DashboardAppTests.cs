using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using WorkLog.Configuration;
using WorkLog.Dashboard;
using WorkLog.Tests.Testing;
using Xunit;
using LockJson = WorkLog.Infrastructure.Json;

namespace WorkLog.Tests.Dashboard;

// The launch flow with a fake window, runtime check, browser and message box: nothing here shows anything.
public sealed class DashboardAppTests
{
    private static readonly TimeSpan Limit = TimeSpan.FromSeconds(30);

    [Fact]
    public async Task ClosingTheWindowStopsTheDashboardAndCanBeRepeated()
    {
        using var workspace = new TestWorkspace();
        for (var launch = 0; launch < 2; launch++)
        {
            var fake = new Fake();
            var running = fake.Launch(workspace);
            var shown = new Uri(await fake.Window.Shown.Task.WaitAsync(Limit));

            Assert.StartsWith("#connect=", shown.Fragment);
            Assert.True(ReadLock(workspace).Window);
            Assert.Equal(["application id ZeusApps.WorkLog", "window"], fake.Steps);
            fake.Window.Close();
            await running.WaitAsync(Limit);

            await AssertStopped(workspace, shown.Port);
            Assert.Empty(fake.Failures);
            Assert.Empty(fake.Browsed);
            Assert.DoesNotContain(fake.Printed, line => line.Contains("#connect=", StringComparison.Ordinal));
        }
        var log = File.ReadAllText(new AppWindowLog(workspace.Data).Path);
        Assert.Contains("app mode stopped", log);
        Assert.DoesNotContain("#connect=", log);
    }

    [Fact]
    public async Task CancellationClosesTheWindow()
    {
        using var workspace = new TestWorkspace();
        using var stop = new CancellationTokenSource();
        var fake = new Fake();
        var running = fake.Launch(workspace, token: stop.Token);
        var shown = new Uri(await fake.Window.Shown.Task.WaitAsync(Limit));

        stop.Cancel();
        await running.WaitAsync(Limit);

        Assert.True(fake.Window.Closed.Task.IsCompleted);
        await AssertStopped(workspace, shown.Port);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task FailedWindowReleasesTheDashboardAndReportsOnlyForTheShortcut(bool fromShortcut)
    {
        using var workspace = new TestWorkspace();
        var fake = new Fake();
        fake.Window.Failure = new InvalidOperationException("window broke");

        var failure = await Assert.ThrowsAsync<InvalidOperationException>(() => fake.Launch(workspace, fromShortcut: fromShortcut));

        Assert.Equal("window broke", failure.Message);
        await AssertStopped(workspace, new Uri(await fake.Window.Shown.Task).Port);
        var path = new AppWindowLog(workspace.Data).Path;
        Assert.Contains("app mode failed: InvalidOperationException: window broke", File.ReadAllText(path));
        if (fromShortcut)
        {
            var message = Assert.Single(fake.Failures);
            Assert.Contains("window broke", message);
            Assert.Contains(path, message);
        }
        else
            Assert.Empty(fake.Failures);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task OccupiedPortFailsWithoutShowingTheWindow(bool fromShortcut)
    {
        using var workspace = new TestWorkspace();
        using var other = new TcpListener(IPAddress.Loopback, 0);
        other.Start();
        var fake = new Fake();

        var failure = await Assert.ThrowsAsync<IOException>(() =>
            fake.Launch(workspace, fromShortcut: fromShortcut, port: ((IPEndPoint)other.LocalEndpoint).Port));

        Assert.Contains("--port", failure.Message);
        Assert.False(fake.Window.Shown.Task.IsCompleted);
        Assert.Equal(fromShortcut ? 1 : 0, fake.Failures.Count);
        Assert.False(File.Exists(LockPath(workspace)));
        using var lease = new FileStream(LockPath(workspace) + ".lease", FileMode.Open, FileAccess.ReadWrite, FileShare.None);
    }

    [Fact]
    public async Task MissingRuntimeKeepsAForegroundServerWithTheBrowser()
    {
        using var workspace = new TestWorkspace();
        using var stop = new CancellationTokenSource();
        var fake = new Fake { Runtime = false };
        var running = fake.Launch(workspace, token: stop.Token);
        var url = await fake.Opened.Task.WaitAsync(Limit);

        Assert.Contains("#connect=", url);
        Assert.Contains(fake.Printed, line => line.Contains("WebView2", StringComparison.Ordinal));
        Assert.Contains(url, fake.Printed);
        Assert.Equal(0, fake.WindowsCreated);
        Assert.False(ReadLock(workspace).Window);
        stop.Cancel();
        await running.WaitAsync(Limit);
        await AssertStopped(workspace, new Uri(url).Port);
    }

    [Fact]
    public async Task MissingRuntimeFromTheStartMenuShowsAMessageAndStartsNothing()
    {
        using var workspace = new TestWorkspace();
        var menu = Path.Combine(workspace.Root, "menu");
        var root = Path.Combine(workspace.Root, "install");
        var fake = new Fake { Executable = FakeInstallation.Create(root), Runtime = false };
        int port;
        using (var free = new TcpListener(IPAddress.Loopback, 0))
        {
            free.Start();
            port = ((IPEndPoint)free.LocalEndpoint).Port;
        }

        var failure = await Assert.ThrowsAsync<InvalidOperationException>(() => DashboardApp.RunAsync(workspace.Data, null, port, fromShortcut: true,
            fake.Environment with
            {
                StartMenuDirectory = menu
            }, CancellationToken.None).WaitAsync(Limit));

        var message = Assert.Single(fake.Failures);
        Assert.Contains("WebView2", message);
        Assert.Contains("worklog dashboard --no-open", message);
        Assert.Contains(new AppWindowLog(workspace.Data).Path, message);
        Assert.Contains("app mode failed: InvalidOperationException: " + failure.Message, File.ReadAllText(new AppWindowLog(workspace.Data).Path));
        Assert.Empty(fake.Browsed);
        Assert.Empty(fake.Printed);
        Assert.Equal(0, fake.WindowsCreated);
        Assert.False(File.Exists(LockPath(workspace)));
        Assert.False(File.Exists(LockPath(workspace) + ".lease"));
        using var probe = new TcpClient();
        await Assert.ThrowsAnyAsync<SocketException>(() => probe.ConnectAsync(IPAddress.Loopback, port));
        Assert.False(Directory.Exists(menu));
        Assert.False(File.Exists(Path.Combine(root, StartMenuEntry.MarkerName)));
    }

    [Fact]
    public async Task RepeatLaunchFrontsTheWindowWithoutAConnectToken()
    {
        using var workspace = new TestWorkspace();
        var first = new Fake();
        var running = first.Launch(workspace);
        var shown = new Uri(await first.Window.Shown.Task.WaitAsync(Limit));

        for (var repeat = 1; repeat <= 2; repeat++)
        {
            var second = new Fake();
            await second.Launch(workspace).WaitAsync(Limit);

            Assert.Equal(repeat, first.Window.Fronted);
            Assert.Equal([Environment.ProcessId], second.Allowed);
            Assert.Empty(second.Browsed);
            Assert.False(second.Window.Shown.Task.IsCompleted);
            Assert.DoesNotContain(second.Printed, line => line.Contains("connect=", StringComparison.Ordinal));
        }

        using var client = new HttpClient { BaseAddress = new Uri(shown.GetLeftPart(UriPartial.Authority)) };
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/launch");
        request.Headers.Add("X-WorkLog-Launch", new DashboardAuthorization(workspace.Data).Sign("launch:" + ReadLock(workspace).Instance));
        request.Headers.Add("X-WorkLog-Front", "1");
        using var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsStringAsync());

        // --no-open only prints the address: no window, no browser.
        var quiet = new Fake();
        await DashboardHost.RunAsync(new LocalSettings(workspace.Data), "", 0, noOpen: true, CancellationToken.None, quiet.Environment).WaitAsync(Limit);
        Assert.Contains("#connect=", Assert.Single(quiet.Printed));
        Assert.Equal(3, first.Window.Fronted);
        Assert.Empty(quiet.Browsed);
        Assert.Empty(quiet.Allowed);

        using var health = await client.GetAsync("/health");
        Assert.True((await health.Content.ReadFromJsonAsync<DashboardLock>())!.Window);

        first.Window.Close();
        await running.WaitAsync(Limit);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RepeatLaunchOfAWindowlessDashboardOpensTheBrowser(bool olderLock)
    {
        using var workspace = new TestWorkspace();
        using var stop = new CancellationTokenSource();
        var first = new Fake();
        var running = DashboardHost.RunAsync(new LocalSettings(workspace.Data), "", 0, noOpen: true, stop.Token, first.Environment);
        await first.FirstLine.Task.WaitAsync(Limit);
        var saved = ReadLock(workspace);
        Assert.False(saved.Window);
        Assert.Empty(first.Browsed);
        // An older version writes no window field.
        if (olderLock)
            File.WriteAllText(LockPath(workspace), LockJson.Encode(new
            {
                saved.Pid,
                saved.Port,
                saved.Instance
            }));

        var second = new Fake();
        await second.Launch(workspace).WaitAsync(Limit);

        var url = Assert.Single(second.Browsed);
        Assert.Contains($":{saved.Port}/#connect=", url);
        Assert.Equal([url], second.Printed);
        Assert.Empty(second.Allowed);
        Assert.False(second.Window.Shown.Task.IsCompleted);
        stop.Cancel();
        await running.WaitAsync(Limit);
    }

    [Fact]
    public async Task RepeatLaunchWaitsForAnInstanceThatIsStillStopping()
    {
        using var workspace = new TestWorkspace();
        Directory.CreateDirectory(workspace.Data);
        var time = new ManualTimeProvider();
        var lease = new FileStream(LockPath(workspace) + ".lease", FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.Read);
        var fake = new Fake { Time = time };
        var running = fake.Launch(workspace);
        await AdvanceWhile(time, () => time.GetUtcNow() < DateTimeOffset.UnixEpoch.AddSeconds(1));
        Assert.False(running.IsCompleted);

        lease.Dispose();
        await AdvanceWhile(time, () => !fake.Window.Shown.Task.IsCompleted);

        fake.Window.Close();
        await running.WaitAsync(Limit);
    }

    [Fact]
    public async Task RepeatLaunchGivesUpAfterABoundedWait()
    {
        using var workspace = new TestWorkspace();
        Directory.CreateDirectory(workspace.Data);
        var time = new ManualTimeProvider();
        using var lease = new FileStream(LockPath(workspace) + ".lease", FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.Read);
        var fake = new Fake { Time = time };
        var running = fake.Launch(workspace);

        await AdvanceWhile(time, () => !running.IsCompleted);

        var failure = await Assert.ThrowsAsync<IOException>(() => running);
        Assert.StartsWith("Cannot reuse the running dashboard.", failure.Message);
        Assert.InRange(time.GetUtcNow() - DateTimeOffset.UnixEpoch, TimeSpan.FromSeconds(5), TimeSpan.FromSeconds(10));
    }

    [Fact]
    public async Task EntryIsAddedOnceTheWindowsPageHasLoaded()
    {
        using var workspace = new TestWorkspace();
        var executable = FakeInstallation.Create(Path.Combine(workspace.Root, "install"));
        var marker = Path.Combine(workspace.Root, "install", StartMenuEntry.MarkerName);
        var menu = Path.Combine(workspace.Root, "menu");

        // --no-open, a missing runtime and a window whose page never loads add nothing.
        using (var stop = new CancellationTokenSource())
        {
            var windowless = new Fake { Executable = executable };
            var running = DashboardHost.RunAsync(new LocalSettings(workspace.Data), "", 0, noOpen: true, stop.Token,
                windowless.Environment with
                {
                    StartMenuDirectory = menu
                });
            await windowless.FirstLine.Task.WaitAsync(Limit);
            (await BrowsingWindow.SignIn(new Uri(windowless.Printed[0]))).Dispose();
            stop.Cancel();
            await running.WaitAsync(Limit);
        }
        using (var stop = new CancellationTokenSource())
        {
            var fallback = new Fake { Executable = executable, Runtime = false };
            var running = DashboardApp.RunAsync(workspace.Data, "", 0, false, fallback.Environment with
            {
                StartMenuDirectory = menu
            }, stop.Token);
            (await BrowsingWindow.SignIn(new Uri(await fallback.Opened.Task.WaitAsync(Limit)))).Dispose();
            stop.Cancel();
            await running.WaitAsync(Limit);
        }
        var unloaded = new Fake { Executable = executable };
        var closed = DashboardApp.RunAsync(workspace.Data, "", 0, false, unloaded.Environment with
        {
            StartMenuDirectory = menu
        }, CancellationToken.None);
        await unloaded.Window.Shown.Task.WaitAsync(Limit);
        unloaded.Window.Close();
        await closed.WaitAsync(Limit);
        Assert.False(Directory.Exists(menu));
        Assert.False(File.Exists(marker));

        var first = new Fake { Executable = executable };
        var shown = DashboardApp.RunAsync(workspace.Data, null, 0, true, first.Environment with
        {
            StartMenuDirectory = menu
        }, CancellationToken.None);
        using (var page = await BrowsingWindow.SignIn(new Uri(await first.Window.Shown.Task.WaitAsync(Limit))))
        {
            // The entry has no checkout: its own folder is not one.
            Assert.DoesNotContain("\"source:", await page.GetStringAsync("/api/catalog"));
        }
        first.Window.Close();
        // The command ends only after the entry is written.
        await shown.WaitAsync(Limit);

        Assert.True(File.Exists(Path.Combine(menu, StartMenuEntry.FileName)));
        Assert.True(File.Exists(marker));
        Assert.True(File.Exists(Path.Combine(workspace.Data, AppIcon.FileName)));
        Assert.Contains("start menu entry added", File.ReadAllText(new AppWindowLog(workspace.Data).Path));
    }

    [Fact]
    public async Task AFailedFirstRequestDoesNotUseUpTheReadyEvent()
    {
        using var workspace = new TestWorkspace();
        var root = Path.Combine(workspace.Root, "install");
        var menu = Path.Combine(workspace.Root, "menu");
        var fake = new Fake { Executable = FakeInstallation.Create(root) };
        var running = DashboardApp.RunAsync(workspace.Data, "", 0, false, fake.Environment with
        {
            StartMenuDirectory = menu
        }, CancellationToken.None);
        using (var page = await BrowsingWindow.SignIn(new Uri(await fake.Window.Shown.Task.WaitAsync(Limit)), load: false))
        {
            using var refused = await page.PostAsJsonAsync("/api/open-external", new
            {
                url = "file:///C:/x"
            });
            Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
            Assert.DoesNotContain("page loaded", File.ReadAllText(new AppWindowLog(workspace.Data).Path));
            using var info = await page.GetAsync("/api/info");
            info.EnsureSuccessStatusCode();
        }
        fake.Window.Close();
        await running.WaitAsync(Limit);

        Assert.True(File.Exists(Path.Combine(menu, StartMenuEntry.FileName)));
        Assert.Contains("page loaded (first authorized request /api/info): 200", File.ReadAllText(new AppWindowLog(workspace.Data).Path));
    }

    private static async Task AdvanceWhile(ManualTimeProvider time, Func<bool> condition)
    {
        using var limit = new CancellationTokenSource(Limit);
        while (condition())
        {
            if (time.ScheduledDueTimes.Length > 0)
                time.Advance(TimeSpan.FromMilliseconds(200));
            await Task.Delay(5, limit.Token);
        }
    }

    private static string LockPath(TestWorkspace workspace) => Path.Combine(workspace.Data, "dashboard.lock");
    private static DashboardLock ReadLock(TestWorkspace workspace) => LockJson.Decode<DashboardLock>(File.ReadAllText(LockPath(workspace)));

    private static async Task AssertStopped(TestWorkspace workspace, int port)
    {
        Assert.False(File.Exists(LockPath(workspace)));
        using var lease = new FileStream(LockPath(workspace) + ".lease", FileMode.Open, FileAccess.ReadWrite, FileShare.None);
        using var probe = new TcpClient();
        await Assert.ThrowsAnyAsync<SocketException>(() => probe.ConnectAsync(IPAddress.Loopback, port));
    }

    private sealed class Fake
    {
        public BrowsingWindow Window { get; } = new();
        public bool Runtime { get; init; } = true;
        public TimeProvider Time { get; init; } = TimeProvider.System;
        public string? Executable
        {
            get; init;
        }
        public int WindowsCreated;
        public List<string> Printed { get; } = [];
        public List<string> Browsed { get; } = [];
        public List<string> Failures { get; } = [];
        public List<int> Allowed { get; } = [];
        public List<string> Steps { get; } = [];
        public TaskCompletionSource<string> Opened { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource FirstLine { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public DashboardEnvironment Environment => new()
        {
            Print = line => { Printed.Add(line); FirstLine.TrySetResult(); },
            OpenBrowser = url => { Browsed.Add(url); Opened.TrySetResult(url); },
            RuntimeAvailable = () => Runtime,
            SetApplicationId = id => Steps.Add("application id " + id),
            CreateWindow = (_, _, _) => { Steps.Add("window"); WindowsCreated++; return Window; },
            AllowForeground = Allowed.Add,
            ShowFailure = Failures.Add,
            OpenAddress = _ => Assert.Fail("No address is opened here."),
            Executable = Executable,
            Time = Time
        };

        public Task Launch(TestWorkspace workspace, bool fromShortcut = false, int port = 0, CancellationToken token = default) =>
            // No checkout: no server here leaves a Git process in the folder that the test deletes.
            DashboardApp.RunAsync(workspace.Data, "", port, fromShortcut, Environment, token);
    }
}
