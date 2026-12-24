using System.CommandLine;
using WorkLog.Configuration;
using WorkLog.Dashboard;

namespace WorkLog.Cli;

internal sealed class DashboardCommand : Command
{
    public DashboardCommand() : base("dashboard", "Open the private local work dashboard and OpenSpec reader in its own window, until the window is closed.")
    {
        var repository = CommonOptions.Repository();
        var data = CommonOptions.DataDirectory();
        var port = new Option<int>("--port") { Description = "Loopback port (default 47831).", DefaultValueFactory = _ => 47831 };
        var noOpen = new Option<bool>("--no-open") { Description = "Run without a window: print the URL, open no browser and stay in the foreground, including repeat launches." };
        // Internal: the Start menu entry passes it, so that a failed start shows a message.
        var fromShortcut = new Option<bool>("--from-shortcut") { Hidden = true };
        Options.Add(repository); Options.Add(data); Options.Add(port); Options.Add(noOpen); Options.Add(fromShortcut);
        SetAction(async (result, cancellationToken) =>
        {
            var value = result.GetValue(port);
            if (value is < 1 or > 65535) throw new ArgumentException("--port must be between 1 and 65535.");
            if (result.GetValue(noOpen))
                await DashboardHost.RunAsync(new LocalSettings(result.GetValue(data)), result.GetValue(repository), value, noOpen: true, cancellationToken);
            else
                await DashboardApp.RunAsync(result.GetValue(data), result.GetValue(repository), value, result.GetValue(fromShortcut), new DashboardEnvironment(), cancellationToken);
        });
    }
}
