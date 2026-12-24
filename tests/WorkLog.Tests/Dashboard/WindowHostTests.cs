using WorkLog.Dashboard;
using WorkLog.Tests.Testing;
using Xunit;

namespace WorkLog.Tests.Dashboard;

public sealed class WindowHostTests
{
    private static readonly Screen Primary = new(new Bounds(0, 0, 1920, 1040), 1.0, IsPrimary: true);
    private static readonly Screen Second = new(new Bounds(1920, 0, 2560, 1400), 1.5, IsPrimary: false);

    [Fact]
    public void FirstPlacementIsCenteredOnThePrimaryScreen()
    {
        var placement = WindowPlacementRules.Resolve(null, [Second, Primary]);

        Assert.Equal(new Bounds(320, 120, 1280, 800), placement.Bounds);
        Assert.False(placement.Maximized);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void SavedPlacementAndStateComeBack(bool maximized)
    {
        using var workspace = new TestWorkspace();
        var store = new WindowPlacementStore(workspace.Data);
        var saved = new SavedWindow(2000, 100, 1500, 900, maximized, 1.5);
        Assert.True(store.Save(new SavedWindow(1, 2, 900, 600, false, 1)));
        Assert.True(store.Save(saved));

        var placement = WindowPlacementRules.Resolve(store.Load(), [Primary, Second]);

        Assert.Equal(new Bounds(2000, 100, 1500, 900), placement.Bounds);
        Assert.Equal(maximized, placement.Maximized);
    }

    [Fact]
    public void PlacementOnAScreenThatIsGoneMovesToThePrimaryScreen()
    {
        var placement = WindowPlacementRules.Resolve(new SavedWindow(2000, 100, 1500, 900, true, 1.5), [Primary]);

        Assert.Equal(new Bounds(460, 220, 1000, 600), placement.Bounds);
        Assert.True(placement.Maximized);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not json")]
    [InlineData("null")]
    [InlineData("""{"x":1,"y":1,"width":0,"height":0}""")]
    [InlineData("""{"x":"left"}""")]
    public void UnreadablePlacementFileMeansNoPlacement(string content)
    {
        using var workspace = new TestWorkspace();
        Directory.CreateDirectory(workspace.Data);
        File.WriteAllText(Path.Combine(workspace.Data, "window-placement.json"), content);

        Assert.Null(new WindowPlacementStore(workspace.Data).Load());
    }

    [Fact]
    public void LockedPlacementFileMeansNoPlacementAndNoFailure()
    {
        using var workspace = new TestWorkspace();
        var store = new WindowPlacementStore(workspace.Data);
        Assert.Null(store.Load());
        Assert.True(store.Save(new SavedWindow(1, 2, 900, 600, false, 1)));
        using var held = new FileStream(Path.Combine(workspace.Data, "window-placement.json"), FileMode.Open, FileAccess.Read, FileShare.None);

        Assert.Null(store.Load());
        Assert.False(store.Save(new SavedWindow(1, 2, 900, 600, false, 1)));
    }

    [Fact]
    public void ClosingMaximizedKeepsTheNormalBounds()
    {
        var tracker = new NormalBoundsTracker();
        Assert.Null(tracker.Snapshot([Primary]));
        tracker.Observe(Normal, maximized: false, minimized: false);
        tracker.Observe(Full, maximized: true, minimized: false);

        Assert.Equal(new SavedWindow(10, 20, 900, 700, true, 1.0), tracker.Snapshot([Primary]));
    }

    private static readonly Bounds Normal = new(10, 20, 900, 700);
    private static readonly Bounds Full = new(0, 0, 1920, 1040);
    // Where Windows puts a minimized window.
    private static readonly Bounds Minimized = new(-32000, -32000, 160, 28);

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public void ClosingMinimizedKeepsTheStateSeenBefore(bool wasMaximized)
    {
        var tracker = new NormalBoundsTracker();
        tracker.Observe(Normal, maximized: false, minimized: false);
        if (wasMaximized)
            tracker.Observe(Full, maximized: true, minimized: false);
        // A minimized window does not count as maximized.
        tracker.Observe(Minimized, maximized: false, minimized: true);

        Assert.Equal(new SavedWindow(10, 20, 900, 700, wasMaximized, 1.0), tracker.Snapshot([Primary]));
    }

    [Fact]
    public void RestoringToNormalAfterMaximizedAndMinimizedIsRemembered()
    {
        var tracker = new NormalBoundsTracker();
        tracker.Observe(Normal, maximized: false, minimized: false);
        tracker.Observe(Full, maximized: true, minimized: false);
        tracker.Observe(Minimized, maximized: false, minimized: true);
        tracker.Observe(Full, maximized: true, minimized: false);
        tracker.Observe(Normal, maximized: false, minimized: false);

        Assert.Equal(new SavedWindow(10, 20, 900, 700, false, 1.0), tracker.Snapshot([Primary]));
    }

    [Theory]
    [InlineData(0, "150.0.1", true)]
    [InlineData(0, null, false)]
    [InlineData(0, "", false)]
    [InlineData(unchecked((int)0x80070002), null, false)]
    public void RuntimeIsAvailableOnlyWithAVersion(int result, string? version, bool available)
    {
        Assert.Equal(available, WebViewRuntime.IsAvailable(() => (result, version)));
    }

    // Asks the real loader, which shows nothing. A computer without the runtime still answers.
    [Fact]
    public void RuntimeLoaderShipsWithTheProgram()
    {
        Assert.NotEqual(-1, WebViewRuntime.Query().Result);
    }

    [Fact]
    public void AppLogHoldsNoConnectAddressAndStaysSmall()
    {
        using var workspace = new TestWorkspace();
        var log = new AppWindowLog(workspace.Data);
        log.Write("failed to load http://127.0.0.1:5000/#connect=secret-token now");

        var text = File.ReadAllText(log.Path);
        Assert.Contains("http://127.0.0.1:5000/#<redacted> now", text);
        Assert.DoesNotContain("secret-token", text);

        File.AppendAllText(log.Path, new string('x', AppWindowLog.MaximumBytes));
        log.Write("after");
        Assert.InRange(new FileInfo(log.Path).Length, 1, 200);
    }
}
