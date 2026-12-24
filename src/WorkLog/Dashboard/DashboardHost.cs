using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using WorkLog.Configuration;
using WorkLog.Infrastructure;
using WorkLog.Persistence;

namespace WorkLog.Dashboard;

internal sealed record DashboardLock(int Pid, int Port, string Instance, bool Window = false);
internal sealed record ObservationRequest(TimelineQuery Query, string Id, int Offset = 0, string? Day = null);
internal sealed record LinkRequest(DocumentRequest Document, string Target);
internal sealed record BootstrapRequest(string Token);
internal sealed record ActivityRequest(string[]? Repositories = null);
internal sealed record ExternalRequest(string? Url);

internal static class DashboardHost
{
    private const string FrontHeader = "X-WorkLog-Front";

    // A repeat launch waits this long for an instance that is still starting or stopping.
    private static readonly TimeSpan ReuseWait = TimeSpan.FromSeconds(5);

    // With a window, the address goes to it instead of the console or browser, and the server stops when it is closed.
    // ready runs once, after the page first loaded data, and observe receives the line that records it.
    public static async Task RunAsync(LocalSettings settings, string? repository, int port, bool noOpen, CancellationToken token,
        DashboardEnvironment? environment = null, IWindowHost? window = null, Action<string>? observe = null, Action? ready = null)
    {
        environment ??= new DashboardEnvironment();
        Directory.CreateDirectory(settings.DataDirectory);
        var lockPath = Path.Combine(settings.DataDirectory, "dashboard.lock");
        var authorization = new DashboardAuthorization(settings.DataDirectory);
        FileStream lease;
        var deadline = environment.Time.GetUtcNow() + ReuseWait;
        while (true)
        {
            try
            {
                lease = new FileStream(lockPath + ".lease", FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.Read);
                break;
            }
            catch (IOException)
            {
                try
                {
                    await ReuseAsync(lockPath, authorization, noOpen, environment, token);
                    return;
                }
                catch (IOException) when (!noOpen && environment.Time.GetUtcNow() < deadline)
                {
                    await Task.Delay(TimeSpan.FromMilliseconds(200), environment.Time, token);
                }
            }
        }
        using (lease)
        {
            var instance = Guid.NewGuid().ToString("N");
            await using var app = Create(settings, repository, port, instance, authorization, bringToFront: window is null ? null : window.BringToFront,
                openAddress: window is null ? null : environment.OpenAddress);
            var offered = Task.CompletedTask;
            try
            {
                if (observe is not null) Observe(app, observe, ready is null ? null : () => offered = Task.Run(ready, CancellationToken.None));
                try { await app.StartAsync(token); }
                catch (IOException e) { throw new IOException($"Dashboard port {port} is unavailable. Choose another with --port. No process was adopted.", e); }
                var address = Address(app);
                var actualPort = new Uri(address).Port;
                AtomicFile.Write(lockPath, Json.Encode(new DashboardLock(Environment.ProcessId, actualPort, instance, window is not null)));
                if (window is null)
                {
                    OpenOrPrint(address + "/#connect=" + authorization.Bootstrap(), noOpen, environment);
                    await app.WaitForShutdownAsync(token);
                }
                else
                {
                    environment.Print("The dashboard is open in its own window. Close the window to stop it.");
                    using var stop = CancellationTokenSource.CreateLinkedTokenSource(token, app.Lifetime.ApplicationStopping);
                    var closed = window.RunAsync(address + "/#connect=" + authorization.Bootstrap());
                    using (stop.Token.Register(window.Close)) await closed;
                }
            }
            finally
            {
                await app.StopAsync(CancellationToken.None);
                await offered;
                try { if (File.Exists(lockPath) && Json.Decode<DashboardLock>(File.ReadAllText(lockPath)).Instance == instance) File.Delete(lockPath); }
                catch (Exception e) when (e is IOException or JsonException) { }
            }
        }
    }

    // Runs after the authorization check, so a logged API request is an authorized one. The first one that succeeds is logged
    // once and runs ready: the page has loaded data.
    private static void Observe(WebApplication app, Action<string> observe, Action? ready)
    {
        var loaded = 0;
        app.Use(async (context, next) =>
        {
            await next(context);
            var path = context.Request.Path.Value ?? "/";
            var status = context.Response.StatusCode;
            if (path.StartsWith("/api/", StringComparison.Ordinal) && path is not ("/api/bootstrap" or "/api/launch")
                && status < 400 && Interlocked.Exchange(ref loaded, 1) == 0)
            {
                observe($"page loaded (first authorized request {path}): {status}");
                ready?.Invoke();
            }
        });
    }

    private static async Task ReuseAsync(string lockPath, DashboardAuthorization authorization, bool noOpen,
        DashboardEnvironment environment, CancellationToken token)
    {
        try
        {
            var saved = Json.Decode<DashboardLock>(await File.ReadAllTextAsync(lockPath, token));
            using var process = Process.GetProcessById(saved.Pid);
            if (process.HasExited || saved.Port is < 1 or > 65535) throw new IOException("Dashboard lock is stale.");
            using var client = new HttpClient { BaseAddress = new Uri($"http://127.0.0.1:{saved.Port}"), Timeout = TimeSpan.FromSeconds(5) };
            var health = await client.GetFromJsonAsync<DashboardLock>("/health", token);
            if (health?.Instance != saved.Instance || health.Pid != saved.Pid) throw new IOException("The port does not belong to the recorded dashboard.");
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/launch");
            request.Headers.Add("X-WorkLog-Launch", authorization.Sign("launch:" + saved.Instance));
            var front = saved.Window && !noOpen;
            if (front)
            {
                environment.AllowForeground(saved.Pid);
                request.Headers.Add(FrontHeader, "1");
            }
            using var response = await client.SendAsync(request, token);
            response.EnsureSuccessStatusCode();
            if (front)
            {
                environment.Print("Brought the running dashboard window to the front.");
                return;
            }
            var value = await response.Content.ReadFromJsonAsync<BootstrapRequest>(token) ?? throw new IOException("Invalid dashboard launch response.");
            OpenOrPrint(client.BaseAddress.ToString().TrimEnd('/') + "/#connect=" + value.Token, noOpen, environment);
        }
        catch (Exception e) when (e is IOException or HttpRequestException or JsonException or ArgumentException or InvalidOperationException)
        { throw new IOException("Cannot reuse the running dashboard. Check its process or choose another data directory. " + e.Message, e); }
    }

    internal static string Address(WebApplication app) => app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();

    internal static WebApplication Create(LocalSettings settings, string? repository, int port, string instance, DashboardAuthorization authorization,
        LocalCommand? commands = null, IEditorLauncher? launcher = null, IDashboardChangeSource? changeSource = null, TimeProvider? timeProvider = null,
        Action? bringToFront = null, Action<string>? openAddress = null)
    {
        var builder = WebApplication.CreateSlimBuilder(new WebApplicationOptions { Args = [], ApplicationName = typeof(DashboardHost).Assembly.FullName });
        builder.Logging.ClearProviders();
        builder.Services.AddSignalR();
        var clock = timeProvider ?? TimeProvider.System;
        var source = changeSource ?? new FileSystemDashboardChangeSource();
        var journal = new DashboardJournal(settings.DataDirectory);
        var digests = new DigestStore(settings.DataDirectory);
        var daily = new DailyService(journal, digests);
        var catalog = new SourceCatalog(settings, journal, commands ?? new LocalCommand(), repository ?? Environment.CurrentDirectory, digests: digests);
        var documents = new DocumentService(catalog);
        var state = new DashboardState(settings.DataDirectory);
        var reads = new ReadBaselineService(catalog, documents, new ReadBaselineStore(settings.DataDirectory));
        builder.Services.AddSingleton(settings);
        builder.Services.AddSingleton(authorization);
        builder.Services.AddSingleton(journal);
        builder.Services.AddSingleton(digests);
        builder.Services.AddSingleton(catalog);
        builder.Services.AddSingleton(documents);
        builder.Services.AddSingleton(state);
        builder.Services.AddSingleton(reads);
        builder.Services.AddSingleton(clock);
        builder.Services.AddSingleton(new DashboardLiveOptions(instance));
        builder.Services.AddSingleton<IDashboardChangeSource>(source);
        builder.Services.AddSingleton<DashboardLiveConnections>();
        builder.Services.AddHostedService(services => services.GetRequiredService<DashboardLiveConnections>());
        builder.Services.AddSingleton<DashboardLiveCoordinator>();
        builder.Services.AddHostedService(services => services.GetRequiredService<DashboardLiveCoordinator>());
        builder.WebHost.ConfigureKestrel(options =>
        {
            options.Listen(IPAddress.Loopback, port);
            options.Limits.MaxRequestBodySize = DocumentService.MaximumBytes + 131_072;
        });
        var app = builder.Build();
        var timeline = new TimelineService(journal);
        var opener = new EditorOpener(documents, launcher ?? RecordingEditorLauncher.FromEnvironment());
        var liveConnections = app.Services.GetRequiredService<DashboardLiveConnections>();
        app.Use(async (context, next) =>
        {
            var host = context.Request.Host;
            var origin = context.Request.Headers.Origin.ToString();
            var site = context.Request.Headers["Sec-Fetch-Site"].ToString();
            var expectedOrigin = $"http://127.0.0.1:{context.Connection.LocalPort}";
            if (host.Host != "127.0.0.1" || host.Port != context.Connection.LocalPort
                || (origin.Length > 0 && origin != expectedOrigin) || (site.Length > 0 && site is not ("same-origin" or "none")))
            { context.Response.StatusCode = 403; return; }
            context.Response.Headers["X-Content-Type-Options"] = "nosniff";
            context.Response.Headers["Referrer-Policy"] = "no-referrer";
            context.Response.Headers["Cache-Control"] = "no-store";
            context.Response.Headers["Content-Security-Policy"] = $"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws://127.0.0.1:{context.Connection.LocalPort}; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
            var path = context.Request.Path.Value ?? "/";
            if (liveConnections.StopRequested && path.StartsWith("/api/live", StringComparison.Ordinal))
            { context.Response.StatusCode = 503; return; }
            if (path.StartsWith("/api/", StringComparison.Ordinal) && path is not ("/api/bootstrap" or "/api/launch")
                && !authorization.Valid(context.Request.Cookies[authorization.CookieName]))
            { context.Response.StatusCode = 401; await context.Response.WriteAsJsonAsync(new { error = "Launch worklog dashboard to authorize this browser." }, context.RequestAborted); return; }
            try { await next(context); }
            catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested) { }
            catch (Exception e) when (e is ArgumentException or FileNotFoundException or DashboardConflictException or DashboardPayloadTooLargeException or IOException or UnauthorizedAccessException or JsonException or Microsoft.Data.Sqlite.SqliteException or InvalidOperationException)
            {
                if (context.Response.HasStarted) throw;
                context.Response.StatusCode = e switch { DashboardConflictException => 409, DashboardPayloadTooLargeException => 413, FileNotFoundException => 404, UnauthorizedAccessException => 403,
                    IOException or Microsoft.Data.Sqlite.SqliteException or InvalidOperationException => 503, _ => 400 };
                await context.Response.WriteAsJsonAsync(new { error = e.Message }, context.RequestAborted);
            }
        });
        app.MapGet("/health", (HttpContext context) => new DashboardLock(Environment.ProcessId, context.Connection.LocalPort, instance, bringToFront is not null));
        app.MapPost("/api/launch", (HttpContext context) =>
        {
            if (!authorization.ValidLaunch(context.Request.Headers["X-WorkLog-Launch"], instance)) return Results.StatusCode(403);
            // A front request shows the running window and issues no connect token.
            if (bringToFront is not null && context.Request.Headers[FrontHeader] == "1")
            {
                bringToFront();
                return Results.Ok();
            }
            return Results.Json(new BootstrapRequest(authorization.Bootstrap()));
        });
        app.MapPost("/api/bootstrap", (BootstrapRequest request, HttpContext context) =>
        {
            if (!authorization.Exchange(request.Token)) return Results.StatusCode(401);
            context.Response.Cookies.Append(authorization.CookieName, authorization.Cookie, new CookieOptions
            { HttpOnly = true, SameSite = SameSiteMode.Strict, IsEssential = true, Path = "/", MaxAge = TimeSpan.FromDays(365) });
            return Results.Ok();
        });
        app.MapHub<DashboardLiveHub>("/api/live", options =>
        {
            options.Transports = HttpTransportType.WebSockets | HttpTransportType.ServerSentEvents;
        });
        app.MapGet("/api/info", () => new { timezone = TimeZoneInfo.TryConvertWindowsIdToIanaId(TimeZoneInfo.Local.Id, out var iana) ? iana : TimeZoneInfo.Local.Id,
            version = Cli.ApplicationInfo.DisplayVersion });
        app.MapGet("/api/catalog", (CancellationToken ct) => catalog.GetAsync(ct));
        app.MapGet("/api/state", () => state.Read());
        app.MapPut("/api/state", (JsonObject value) => { state.Write(value); return Results.NoContent(); });
        app.MapPost("/api/timeline", (TimelineQuery query, CancellationToken ct) => timeline.Query(query, ct));
        app.MapPost("/api/daily", (DailyRequest request, CancellationToken ct) => daily.Query(request, ct));
        app.MapPost("/api/ongoing/unlinked", (UnlinkedQuery query, CancellationToken ct) => timeline.Unlinked(query, ct));
        app.MapPost("/api/observations", (ObservationRequest request, CancellationToken ct) => timeline.Observations(request.Query, request.Id, request.Offset, ct, request.Day));
        app.MapPost("/api/document", (DocumentRequest request, CancellationToken ct) => documents.ReadAsync(request, ct));
        app.MapPost("/api/comments", (CommentRequest request, CancellationToken ct) => documents.CommentAsync(request, ct));
        app.MapPost("/api/comments/edit", (ReviewMutationRequest request, CancellationToken ct) => documents.MutateCommentAsync(request, delete: false, ct));
        app.MapPost("/api/comments/delete", (ReviewMutationRequest request, CancellationToken ct) => documents.MutateCommentAsync(request, delete: true, ct));
        app.MapPost("/api/reviews", (ReviewsRequest request, CancellationToken ct) => documents.ReviewsAsync(request, ct));
        app.MapPost("/api/reads/get", async (ReadDocumentRequest request, CancellationToken ct) =>
            await reads.GetAsync(request, ct) is { } baseline ? Results.Json(baseline) : Results.Text("null", "application/json"));
        app.MapPost("/api/reads/mark", (ReadMarkRequest request, CancellationToken ct) => reads.MarkAsync(request, ct));
        app.MapGet("/api/reads/summary", (CancellationToken ct) => reads.SummaryAsync(ct));
        app.MapPost("/api/activity/changes", (ActivityRequest request, CancellationToken ct) => journal.Activity(request.Repositories ?? [], ct));
        app.MapPost("/api/open", async (OpenRequest request, CancellationToken ct) => { await opener.OpenAsync(request, ct); return Results.NoContent(); });
        // Only the application window needs this: a browser tab opens its own links.
        app.MapPost("/api/open-external", (ExternalRequest request) =>
        {
            if (openAddress is null) return Results.Json(new { error = "This dashboard has no application window." }, statusCode: 403);
            if (ExternalAddress.Accept(request.Url) is not { } address) return Results.Json(new { error = "Only http and https addresses can be opened." }, statusCode: 400);
            openAddress(address);
            return Results.NoContent();
        });
        app.MapPost("/api/search", (SearchRequest request, CancellationToken ct) => documents.SearchAsync(request, ct));
        app.MapPost("/api/link", (LinkRequest request, CancellationToken ct) => documents.LinkAsync(request.Document, request.Target, ct));
        app.MapFallback("/{**path}", (HttpContext context) => Asset(context.Request.Path.Value ?? "/"));
        return app;
    }

    private static IResult Asset(string path)
    {
        var assembly = Assembly.GetExecutingAssembly();
        var name = path.TrimStart('/');
        if (name.Length == 0 || !Path.HasExtension(name)) name = "index.html";
        if (name.Contains("..", StringComparison.Ordinal) || name.Contains('\\')) return Results.NotFound();
        var stream = assembly.GetManifestResourceStream("WorkLog.Dashboard.Assets." + name);
        if (stream is null) return Results.NotFound();
        var type = Path.GetExtension(name) switch { ".html" => "text/html; charset=utf-8", ".js" => "text/javascript; charset=utf-8", ".css" => "text/css; charset=utf-8", ".svg" => "image/svg+xml", ".txt" => "text/plain; charset=utf-8", _ => "application/octet-stream" };
        return Results.Stream(stream, type);
    }

    private static void OpenOrPrint(string url, bool noOpen, DashboardEnvironment environment)
    {
        environment.Print(url);
        if (!noOpen) environment.OpenBrowser(url);
    }
}
