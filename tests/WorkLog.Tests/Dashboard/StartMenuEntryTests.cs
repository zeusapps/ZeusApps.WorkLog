using System.Runtime.Versioning;
using WorkLog.Dashboard;
using WorkLog.Tests.Testing;
using Xunit;

namespace WorkLog.Tests.Dashboard;

[SupportedOSPlatform("windows")]
public sealed class StartMenuEntryTests
{
    [Fact]
    public void FirstLaunchWritesTheEntryForTheStableEntryPoint()
    {
        using var workspace = new TestWorkspace();
        // Spaces in both paths.
        var root = Path.Combine(workspace.Root, "Program Files", "Work Log");
        var menu = Path.Combine(workspace.Root, "Start Menu");
        var icon = AppIcon.Ensure(workspace.Data);

        StartMenuEntry.Offer(FakeInstallation.Create(root), menu, icon, _ => { });

        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell")!)!;
        dynamic link = shell.CreateShortcut(Path.Combine(menu, "WorkLog.lnk"));
        Assert.Equal(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "conhost.exe"), (string)link.TargetPath, ignoreCase: true);
        Assert.Equal($"--headless \"{Path.Combine(root, "worklog.exe")}\" dashboard --from-shortcut", (string)link.Arguments);
        Assert.Equal(root, (string)link.WorkingDirectory, ignoreCase: true);
        Assert.Equal(icon + ",0", (string)link.IconLocation, ignoreCase: true);
        Assert.Equal("Open the WorkLog dashboard", (string)link.Description);
        Assert.True(File.Exists(Path.Combine(root, StartMenuEntry.MarkerName)));
        // Read by the shell itself, not by the code that wrote it.
        Assert.Equal("ZeusApps.WorkLog", ApplicationIdOf(menu, "WorkLog.lnk"));
    }

    private static string? ApplicationIdOf(string folder, string name)
    {
        dynamic application = Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application")!)!;
        dynamic item = application.NameSpace(folder).ParseName(name);
        return (string?)item.ExtendedProperty("System.AppUserModel.ID");
    }

    [Fact]
    public void DeletedEntryStaysDeletedAlsoAfterAnUpdate()
    {
        using var workspace = new TestWorkspace();
        var root = Path.Combine(workspace.Root, "install");
        var menu = Path.Combine(workspace.Root, "menu");
        StartMenuEntry.Offer(FakeInstallation.Create(root), menu, null, _ => { });
        var entry = Path.Combine(menu, "WorkLog.lnk");
        Assert.True(File.Exists(entry));
        File.Delete(entry);

        StartMenuEntry.Offer(FakeInstallation.Create(root), menu, null, _ => { });
        StartMenuEntry.Offer(FakeInstallation.Create(root, "1.1.0"), menu, null, _ => { });

        Assert.False(File.Exists(entry));
    }

    [Fact]
    public void ExistingEntryOfThatNameIsLeftAlone()
    {
        using var workspace = new TestWorkspace();
        var root = Path.Combine(workspace.Root, "install");
        var menu = Path.Combine(workspace.Root, "menu");
        Directory.CreateDirectory(menu);
        var entry = Path.Combine(menu, "WorkLog.lnk");
        File.WriteAllText(entry, "the user's own");

        StartMenuEntry.Offer(FakeInstallation.Create(root), menu, null, _ => { });

        Assert.Equal("the user's own", File.ReadAllText(entry));
        Assert.True(File.Exists(Path.Combine(root, StartMenuEntry.MarkerName)));
    }

    [Fact]
    public void ProgramOutsideAVersionedInstallationAddsNothing()
    {
        using var workspace = new TestWorkspace();
        var menu = Path.Combine(workspace.Root, "menu");
        var executable = Path.Combine(workspace.Root, "bin", "Release", "worklog.exe");
        Directory.CreateDirectory(Path.GetDirectoryName(executable)!);
        File.WriteAllText(executable, "build output");
        var log = new List<string>();

        StartMenuEntry.Offer(executable, menu, null, log.Add);
        StartMenuEntry.Offer(null, menu, null, log.Add);

        Assert.False(Directory.Exists(menu));
        Assert.Empty(log);
    }

    [Fact]
    public void FailedWriteIsReportedAndTriedAgain()
    {
        using var workspace = new TestWorkspace();
        var root = Path.Combine(workspace.Root, "install");
        var menu = Path.Combine(workspace.Root, "menu");
        File.WriteAllText(menu, "a file where the folder should be");
        var log = new List<string>();
        var executable = FakeInstallation.Create(root);

        StartMenuEntry.Offer(executable, menu, null, log.Add);
        Assert.StartsWith("start menu entry not added:", Assert.Single(log));
        Assert.False(File.Exists(Path.Combine(root, StartMenuEntry.MarkerName)));

        File.Delete(menu);
        StartMenuEntry.Offer(executable, menu, null, log.Add);
        Assert.True(File.Exists(Path.Combine(menu, "WorkLog.lnk")));
    }

    [Fact]
    public void TestsNeverSeeTheUsersStartMenu()
    {
        Assert.Equal(StartMenuGuard.Directory, new DashboardEnvironment().StartMenuDirectory);
    }

    [Fact]
    public void IconIsWrittenWhenMissingWithTheSizesWindowsUses()
    {
        using var workspace = new TestWorkspace();
        var path = AppIcon.Ensure(workspace.Data)!;
        var bytes = File.ReadAllBytes(path);
        var sizes = Enumerable.Range(0, BitConverter.ToUInt16(bytes, 4)).Select(i => bytes[6 + (16 * i)] is var width && width == 0 ? 256 : width).ToArray();
        Assert.Superset(new HashSet<int> { 16, 32, 48, 256 }, sizes.ToHashSet());

        File.WriteAllText(path, "kept");
        Assert.Equal(path, AppIcon.Ensure(workspace.Data));
        Assert.Equal("kept", File.ReadAllText(path));
    }
}
