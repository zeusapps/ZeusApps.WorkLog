using System.ComponentModel;
using System.Runtime.Versioning;
using WorkLog.Dashboard;
using Xunit;

namespace WorkLog.Tests.Dashboard;

// The choice between the two routes, with fakes: nothing is opened.
[SupportedOSPlatform("windows")]
public sealed class ShellOpenerTests
{
    private const string Address = "https://example.com/";
    private static readonly TimeSpan Limit = TimeSpan.FromSeconds(30);

    [Fact]
    public void ATargetWithAProgramGoesToExplorerAlone()
    {
        var explorer = new List<string>();

        Assert.True(ShellOpener.Open(Address, _ => true, explorer.Add, _ => Assert.Fail("Not needed."), Limit));

        Assert.Equal([Address], explorer);
    }

    [Fact]
    public void ATargetWithNoProgramGoesToTheDirectStartAndItsFailureReachesTheCaller()
    {
        // Recorded, not failed: the helper catches what this route throws and goes on to the direct start.
        var explorer = new List<string>();

        var failure = Assert.Throws<Win32Exception>(() => ShellOpener.Open("cursor://file/x", _ => false,
            explorer.Add, _ => throw new Win32Exception("No program."), Limit));

        Assert.Equal("No program.", failure.Message);
        Assert.Empty(explorer);
    }

    [Fact]
    public void WhenTheExplorerRouteFailsTheDirectStartOpensTheTarget()
    {
        var direct = new List<string>();

        Assert.False(ShellOpener.Open(Address, _ => true, _ => throw new InvalidOperationException("No Explorer."), direct.Add, Limit));

        Assert.Equal([Address], direct);
    }

    [Fact]
    public void AnExplorerThatDoesNotAnswerFailsWithinTheLimitAndStartsNothingElse()
    {
        using var release = new ManualResetEventSlim();
        var background = false;
        try
        {
            Assert.Throws<InvalidOperationException>(() => ShellOpener.Open(Address, _ => true, _ =>
            {
                background = Thread.CurrentThread.IsBackground;
                release.Wait(Limit);
            }, _ => Assert.Fail("The address could open twice."), TimeSpan.FromMilliseconds(500)));

            // A foreground thread would keep the program alive after its window is gone.
            Assert.True(background);
        }
        finally
        {
            release.Set();
        }
    }

    // Reads the registry only.
    [Theory]
    [InlineData("https://example.com/", true)]
    [InlineData("worklog-test-no-such-scheme://file/x", false)]
    [InlineData(@"C:\notes\design.md", true)]
    [InlineData(@"\\server\share\design.md", true)]
    public void OnlyAnAddressWithAnUnregisteredSchemeHasNoProgram(string target, bool expected) =>
        Assert.Equal(expected, ShellOpener.HasProgram(target));
}
