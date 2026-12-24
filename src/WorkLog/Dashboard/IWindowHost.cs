namespace WorkLog.Dashboard;

// The application window, as far as the launch flow needs it.
internal interface IWindowHost
{
    // Shows the address in the window. The task completes when the window has been closed.
    Task RunAsync(string startUrl);

    // Restores a minimized window and brings it in front of other programs. Safe from any thread; does nothing without a window.
    void BringToFront();

    // Closes the window. Safe from any thread, also before the window exists.
    void Close();
}
