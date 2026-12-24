using System.Text.Json;
using WorkLog.Installation;

namespace WorkLog.Tests.Testing;

// The layout of a versioned installation, with placeholder programs.
internal static class FakeInstallation
{
    // Returns the payload program of the version.
    public static string Create(string root, string version = "1.0.0")
    {
        var payload = Path.Combine(root, "versions", version);
        Directory.CreateDirectory(payload);
        File.WriteAllText(Path.Combine(root, "worklog.exe"), "launcher");
        File.WriteAllText(Path.Combine(root, "launcher.json"),
            JsonSerializer.Serialize(new LauncherManifest("1.0.0", 1, 1, 2), InstallationLayout.JsonOptions));
        var files = new Dictionary<string, string>();
        foreach (var name in InstallationLayout.PayloadFiles.Take(3))
        {
            File.WriteAllText(Path.Combine(payload, name), name + " " + version);
            files[name] = InstallationLayout.Hash(Path.Combine(payload, name));
        }
        File.WriteAllText(Path.Combine(payload, "release.json"),
            JsonSerializer.Serialize(new PayloadManifest(version, "win-x64", true, 2, 1, 1, 2, files), InstallationLayout.JsonOptions));
        return Path.Combine(payload, "worklog.exe");
    }
}
