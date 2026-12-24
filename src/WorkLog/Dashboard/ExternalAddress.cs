namespace WorkLog.Dashboard;

// The addresses the window may hand to the shell: anything else could start a program or open a file.
internal static class ExternalAddress
{
    // Returns the canonical, escaped form, or null when the address is not an absolute http or https address.
    public static string? Accept(string? address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri)
        && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps)
        && uri.Host.Length > 0
            ? uri.AbsoluteUri
            : null;
}
