using System.Text.Json;
using WorkLog.Infrastructure;

namespace WorkLog.Dashboard;

// Placement rules adapted from ZeusApps.Git. Windows works in physical pixels, so sizes follow the display scale.
internal readonly record struct Bounds(int X, int Y, int Width, int Height);

// WorkArea excludes taskbars. Scale is 1.0 at 96 dpi.
internal sealed record Screen(Bounds WorkArea, double Scale, bool IsPrimary);

internal sealed record SavedWindow(int X, int Y, int Width, int Height, bool Maximized, double Scale);

internal sealed record StartPlacement(Bounds Bounds, bool Maximized, int MinimumWidth, int MinimumHeight);

internal static class WindowPlacementRules
{
    public const int DefaultWidth = 1280;
    public const int DefaultHeight = 800;
    public const int MinimumWidth = 800;
    public const int MinimumHeight = 500;

    // A window counts as on a screen when at least this much of it is inside the screen's work area.
    public const int MinimumVisibleWidth = 160;
    public const int MinimumVisibleHeight = 80;

    // A remembered position is kept when enough of the window is on some screen. Otherwise the window is centered on the
    // primary screen. The size is raised to the minimum and made to fit the screen it opens on.
    public static StartPlacement Resolve(SavedWindow? saved, IReadOnlyList<Screen> screens)
    {
        var primary = screens.FirstOrDefault(screen => screen.IsPrimary) ?? screens.FirstOrDefault();
        if (primary is null)
        {
            return saved is null
                ? new StartPlacement(new Bounds(0, 0, DefaultWidth, DefaultHeight), false, MinimumWidth, MinimumHeight)
                : new StartPlacement(new Bounds(saved.X, saved.Y, saved.Width, saved.Height), saved.Maximized, MinimumWidth, MinimumHeight);
        }

        if (saved is null)
            return CenteredOn(primary, Scaled(DefaultWidth, DefaultHeight, primary.Scale), maximized: false);

        var bounds = new Bounds(saved.X, saved.Y, saved.Width, saved.Height);
        var target = screens
            .Select(screen => (Screen: screen, Overlap: Overlap(bounds, screen.WorkArea)))
            .Where(candidate => candidate.Overlap.Width >= MinimumVisibleWidth && candidate.Overlap.Height >= MinimumVisibleHeight)
            .OrderByDescending(candidate => (long)candidate.Overlap.Width * candidate.Overlap.Height)
            .Select(candidate => candidate.Screen)
            .FirstOrDefault();

        var destination = target ?? primary;
        var size = saved.Scale > 0
            ? Scaled(saved.Width, saved.Height, destination.Scale / saved.Scale)
            : (saved.Width, saved.Height);
        if (target is null)
            return CenteredOn(primary, size, saved.Maximized);

        var (width, height) = Fit(size, target);
        var minimum = Minimum(target);
        return new StartPlacement(bounds with
        {
            Width = width,
            Height = height
        }, saved.Maximized, minimum.Width, minimum.Height);
    }

    // The screen that holds most of the bounds, or null when they are on none.
    public static Screen? ScreenOf(Bounds bounds, IReadOnlyList<Screen> screens) => screens
        .Select(screen => (Screen: screen, Area: Overlap(bounds, screen.WorkArea)))
        .Where(candidate => candidate.Area.Width > 0 && candidate.Area.Height > 0)
        .OrderByDescending(candidate => (long)candidate.Area.Width * candidate.Area.Height)
        .Select(candidate => candidate.Screen)
        .FirstOrDefault();

    // The Windows message that holds a dragged border to the minimum counts physical pixels.
    private static (int Width, int Height) Minimum(Screen screen) => Scaled(MinimumWidth, MinimumHeight, screen.Scale);

    private static (int Width, int Height) Scaled(int width, int height, double scale) =>
        ((int)Math.Round(width * scale), (int)Math.Round(height * scale));

    private static StartPlacement CenteredOn(Screen screen, (int Width, int Height) size, bool maximized)
    {
        var (width, height) = Fit(size, screen);
        var area = screen.WorkArea;
        var minimum = Minimum(screen);
        return new StartPlacement(new Bounds(area.X + ((area.Width - width) / 2), area.Y + ((area.Height - height) / 2), width, height),
            maximized, minimum.Width, minimum.Height);
    }

    // Raises the size to the minimum, then limits it to the screen. A screen smaller than the minimum wins.
    private static (int Width, int Height) Fit((int Width, int Height) size, Screen screen)
    {
        var minimum = Minimum(screen);
        return (Math.Min(Math.Max(size.Width, minimum.Width), screen.WorkArea.Width),
            Math.Min(Math.Max(size.Height, minimum.Height), screen.WorkArea.Height));
    }

    private static (int Width, int Height) Overlap(Bounds bounds, Bounds area) =>
        (Math.Min(bounds.X + bounds.Width, area.X + area.Width) - Math.Max(bounds.X, area.X),
            Math.Min(bounds.Y + bounds.Height, area.Y + area.Height) - Math.Max(bounds.Y, area.Y));
}

// What to remember of the window as the user last saw it: whether it was maximized, and its size and position while it
// was not, so that a maximized window keeps the size it returns to when restored.
internal sealed class NormalBoundsTracker
{
    private Bounds? normal;
    private bool maximized;

    // A minimized window says nothing: it sits off screen and no longer counts as maximized.
    public void Observe(Bounds bounds, bool maximized, bool minimized)
    {
        if (minimized)
            return;
        this.maximized = maximized;
        if (!maximized)
            normal = bounds;
    }

    public SavedWindow? Snapshot(IReadOnlyList<Screen> screens)
    {
        if (normal is not { } bounds)
            return null;
        var scale = WindowPlacementRules.ScreenOf(bounds, screens)?.Scale ?? 1.0;
        return new SavedWindow(bounds.X, bounds.Y, bounds.Width, bounds.Height, maximized, scale);
    }
}

// The window's own small file. The dashboard's state file belongs to the interface.
internal sealed class WindowPlacementStore(string dataDirectory)
{
    private readonly string path = Path.Combine(dataDirectory, "window-placement.json");

    // A missing, unreadable or meaningless file means there is no saved placement.
    public SavedWindow? Load()
    {
        try
        {
            if (!File.Exists(path))
                return null;
            var saved = Json.Decode<SavedWindow>(File.ReadAllText(path));
            return saved is { Width: > 0, Height: > 0 } ? saved : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException or ArgumentException)
        {
            return null;
        }
    }

    public bool Save(SavedWindow window)
    {
        try
        {
            AtomicFile.Write(path, Json.Encode(window));
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }
}
