using WorkLog.Dashboard;
using Xunit;

namespace WorkLog.Tests.Dashboard;

public sealed class ThirdPartyNoticesTests
{
    [Fact]
    public void TheExecutableCarriesTheNoticesOfTheWindowLibraries()
    {
        using var stream = typeof(DashboardHost).Assembly.GetManifestResourceStream("WorkLog.Dashboard.Assets.third-party-notices.txt");
        Assert.NotNull(stream);
        var notices = new StreamReader(stream).ReadToEnd();

        foreach (var name in new[] { "Photino.NET", "Photino.Native.dll", "WebView2Loader.dll", "Apache License", "Copyright (C) Microsoft Corporation" })
            Assert.Contains(name, notices);
    }
}
