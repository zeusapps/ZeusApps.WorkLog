using System.Net;
using System.Net.Http.Json;
using System.Text;
using WorkLog.Configuration;
using WorkLog.Dashboard;
using WorkLog.Tests.Testing;
using Xunit;

namespace WorkLog.Tests.Dashboard;

// The call the window uses to open an outside address. The shell opener is a fake: nothing opens.
public sealed class OpenExternalTests
{
    private static readonly TimeSpan Limit = TimeSpan.FromSeconds(30);

    [Theory]
    [InlineData("https://example.com/a?b=1#c", "https://example.com/a?b=1#c")]
    [InlineData("HTTP://Example.com", "http://example.com/")]
    [InlineData("https://example.com/a b\"c", "https://example.com/a%20b%22c")]
    public void WebAddressesArePassedOnEscaped(string address, string passed)
    {
        Assert.Equal(passed, ExternalAddress.Accept(address));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("example.com")]
    [InlineData("//example.com/a")]
    [InlineData("/path")]
    [InlineData("http://")]
    [InlineData("https:")]
    [InlineData("file:///C:/Windows/System32/calc.exe")]
    [InlineData(@"C:\Windows\System32\calc.exe")]
    [InlineData(@"\\server\share\tool.exe")]
    [InlineData("javascript:alert(1)")]
    [InlineData("data:text/html,x")]
    [InlineData("mailto:someone@example.com")]
    [InlineData("ms-settings:privacy")]
    [InlineData("vscode://file/c:/x")]
    [InlineData("ftp://example.com/")]
    public void EverythingElseIsRefused(string? address)
    {
        Assert.Null(ExternalAddress.Accept(address));
    }

    [Fact]
    public async Task OnlyTheAuthorizedPageOfAWindowInstanceOpensAddresses()
    {
        using var workspace = new TestWorkspace();
        var opened = new List<string>();
        var fail = false;
        var window = new BrowsingWindow();
        var running = Run(workspace, window, noOpen: false, url =>
        {
            if (fail)
                throw new InvalidOperationException("Could not open the default browser.");
            opened.Add(url);
        });
        var shown = new Uri(await window.Shown.Task.WaitAsync(Limit));
        using var page = await BrowsingWindow.SignIn(shown);

        Assert.Equal(HttpStatusCode.NoContent, await Post(page, """{"url":"https://example.com/x"}"""));
        Assert.Equal(["https://example.com/x"], opened);
        Assert.Equal(HttpStatusCode.BadRequest, await Post(page, """{"url":"file:///C:/x"}"""));
        Assert.Equal(HttpStatusCode.BadRequest, await Post(page, "{}"));
        // A body that a plain form could send does not reach the call: the page fallback answers, and nothing opens.
        await Post(page, """{"url":"https://example.com/"}""", type: "text/plain");
        Assert.Single(opened);
        Assert.Equal(HttpStatusCode.Forbidden, await Post(page, """{"url":"https://example.com/"}""", ("Origin", "https://evil.example")));
        Assert.Equal(HttpStatusCode.Forbidden, await Post(page, """{"url":"https://example.com/"}""", ("Sec-Fetch-Site", "cross-site")));
        using var stranger = new HttpClient { BaseAddress = page.BaseAddress };
        Assert.Equal(HttpStatusCode.Unauthorized, await Post(stranger, """{"url":"https://example.com/"}"""));
        Assert.Single(opened);
        fail = true;
        Assert.Equal(HttpStatusCode.ServiceUnavailable, await Post(page, """{"url":"https://example.com/"}"""));

        window.Close();
        await running.WaitAsync(Limit);
    }

    [Fact]
    public async Task AnExplorerThatDoesNotAnswerHoldsNeitherTheRequestNorTheStop()
    {
        using var workspace = new TestWorkspace();
        using var release = new ManualResetEventSlim();
        var window = new BrowsingWindow();
        var running = Run(workspace, window, noOpen: false, url => ShellOpener.Open(url, _ => true, _ => release.Wait(Limit),
            _ => Assert.Fail("The address could open twice."), TimeSpan.FromMilliseconds(500)));
        using var page = await BrowsingWindow.SignIn(new Uri(await window.Shown.Task.WaitAsync(Limit)));
        try
        {
            Assert.Equal(HttpStatusCode.ServiceUnavailable, await Post(page, """{"url":"https://example.com/"}""").WaitAsync(Limit));
            window.Close();
            await running.WaitAsync(TimeSpan.FromSeconds(10));
        }
        finally
        {
            release.Set();
        }
    }

    [Fact]
    public async Task WindowlessInstanceOpensNothing()
    {
        using var workspace = new TestWorkspace();
        var opened = new List<string>();
        using var stop = new CancellationTokenSource();
        var url = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        var running = DashboardHost.RunAsync(new LocalSettings(workspace.Data), "", 0, noOpen: true, stop.Token,
            new DashboardEnvironment { Print = url.SetResult, OpenAddress = opened.Add });
        using var page = await BrowsingWindow.SignIn(new Uri(await url.Task.WaitAsync(Limit)));

        Assert.Equal(HttpStatusCode.Forbidden, await Post(page, """{"url":"https://example.com/"}"""));
        Assert.Empty(opened);
        stop.Cancel();
        await running.WaitAsync(Limit);
    }

    private static Task Run(TestWorkspace workspace, IWindowHost window, bool noOpen, Action<string> open) =>
        DashboardHost.RunAsync(new LocalSettings(workspace.Data), "", 0, noOpen, CancellationToken.None,
            new DashboardEnvironment { Print = _ => { }, OpenAddress = open }, window);

    private static async Task<HttpStatusCode> Post(HttpClient client, string body, (string Name, string Value)? header = null, string type = "application/json")
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/open-external") { Content = new StringContent(body, Encoding.UTF8, type) };
        if (header is { } value)
            request.Headers.Add(value.Name, value.Value);
        using var response = await client.SendAsync(request);
        return response.StatusCode;
    }
}
