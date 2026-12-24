using System.Net.Http.Json;
using WorkLog.Dashboard;

namespace WorkLog.Tests.Dashboard;

// A window that shows nothing. SignIn does what its page does with the address: exchanges the token and calls the API.
internal sealed class BrowsingWindow : IWindowHost
{
    public TaskCompletionSource<string> Shown { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
    public TaskCompletionSource Closed { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Exception? Failure
    {
        get; set;
    }
    public int Fronted;

    public Task RunAsync(string startUrl)
    {
        Shown.TrySetResult(startUrl);
        return Failure is null ? Closed.Task : Task.FromException(Failure);
    }

    public void BringToFront() => Interlocked.Increment(ref Fronted);
    public void Close() => Closed.TrySetResult();

    // The client keeps the session cookie. load: false stops before the first call for data.
    public static async Task<HttpClient> SignIn(Uri shown, bool load = true)
    {
        var client = new HttpClient { BaseAddress = new Uri(shown.GetLeftPart(UriPartial.Authority)) };
        using var bootstrap = await client.PostAsJsonAsync("/api/bootstrap", new
        {
            token = shown.Fragment["#connect=".Length..]
        });
        bootstrap.EnsureSuccessStatusCode();
        if (load)
        {
            using var info = await client.GetAsync("/api/info");
            info.EnsureSuccessStatusCode();
        }
        return client;
    }
}
