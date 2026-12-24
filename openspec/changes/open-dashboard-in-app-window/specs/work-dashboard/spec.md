# Spec Delta

## MODIFIED Requirements

### Requirement: Local dashboard lifecycle
The application SHALL provide `worklog dashboard` with repository, data-directory, port, and no-open options. It SHALL serve bundled assets and journal-backed views on a loopback address and release its listener when it ends. The packaged Windows dashboard SHALL work without internet access, Node.js, or a separately installed .NET runtime. Dashboard startup SHALL NOT launch, replace, or terminate stdio MCP servers or write activity observations.

#### Scenario: Launch offline
- **WHEN** the user launches the packaged dashboard with network access unavailable
- **THEN** its interface and available local data load, and an existing MCP conversation remains usable

#### Scenario: Manual browser opening and shutdown
- **WHEN** the user launches with --no-open and later cancels the command
- **THEN** the command displays the local URL without opening a window or a browser and releases its listener on cancellation

#### Scenario: Port or browser failure
- **WHEN** the requested port is occupied by a process that is not this data directory's running dashboard, or a windowless dashboard cannot open the default browser
- **THEN** the command reports an actionable port error with no window left open, or retains a working server with a copyable URL, respectively

#### Scenario: Launch while already running
- **WHEN** the user runs the dashboard command without --no-open while the application window for the same data directory is open
- **THEN** that window comes to the front and the second command exits successfully without another window or listener

#### Scenario: Reuse without opening a browser
- **WHEN** the user runs the dashboard command with --no-open while a dashboard for the same data directory is running
- **THEN** the command prints the running dashboard's local URL and exits successfully without opening or fronting a window, opening a browser, or starting another listener

#### Scenario: Restart keeps the browser authorized
- **WHEN** the dashboard is stopped and started again at the same endpoint
- **THEN** a previously authorized browser can open copied dashboard links without a new launch URL

## ADDED Requirements

### Requirement: Dashboard launch modes
By default `worklog dashboard` SHALL open the dashboard in its own application window and run until that window is closed; closing the window SHALL stop the dashboard, release its listener and end the command. With --no-open the command SHALL run in the foreground without a window or browser, print its local URL, and release its listener on cancellation. Without the web view runtime a launch from a terminal SHALL say so and run in the foreground with the default browser.

#### Scenario: Open in the application window
- **WHEN** the user runs the dashboard command without --no-open and no dashboard for the data directory is running
- **THEN** the dashboard appears in its own application window and keeps running until that window is closed

#### Scenario: Closing the window stops the dashboard
- **WHEN** the user closes the application window
- **THEN** its dashboard stops, its listener is released, the command that opened it exits successfully, and a later launch starts a new dashboard

#### Scenario: Web view runtime missing
- **WHEN** the user runs the dashboard command from a terminal without --no-open on a computer without the web view runtime
- **THEN** the command names the missing runtime, keeps a working foreground server, and opens the default browser or shows a copyable URL when the browser cannot be opened

### Requirement: Repeat dashboard launch
Launching while a dashboard for the same data directory is running SHALL reuse it and exit successfully without another listener: it SHALL front the running application window, or print the URL of a windowless dashboard and open the default browser. With --no-open a repeat launch SHALL only print the URL. A port held by any other process SHALL produce an actionable error and SHALL NOT be trusted. Browser authorization SHALL persist across restarts for the same data directory.

#### Scenario: Launch while a windowless dashboard is running
- **WHEN** the user runs the dashboard command without --no-open while a dashboard started with --no-open is running for the same data directory
- **THEN** the default browser opens on the running dashboard and the second command exits successfully without starting another listener

### Requirement: Dashboard application window
The application window SHALL show only the local dashboard under the WorkLog name and icon and SHALL be authorized for it on every launch without user action. It SHALL reopen with its previous size, position and maximized state when that placement is still on a connected screen, and otherwise at a default placement on the primary screen. The window SHALL NOT expose the launch token in its title, logs or process arguments.

#### Scenario: Authorized on launch
- **WHEN** the application window opens for a data directory, including one never opened in any browser
- **THEN** the dashboard loads its data without an authorization prompt or error

#### Scenario: Placement restored
- **WHEN** the user resizes and moves the window, closes it and launches the dashboard again
- **THEN** the window reopens with the same size, position and maximized state

#### Scenario: Saved screen no longer connected
- **WHEN** the saved placement lies on a screen that is no longer connected
- **THEN** the window opens fully visible at a default placement on the primary screen

### Requirement: Navigation out of the application window
Links to addresses outside the dashboard, such as ticket, repository and branch links, SHALL open in the user's default browser, and the application window SHALL keep showing the dashboard. Only http and https addresses SHALL be opened this way. Copy actions SHALL work in the window as they do in a browser, including their existing fallback when the clipboard is unavailable.

#### Scenario: Ticket link
- **WHEN** the user activates a ticket link in the application window
- **THEN** the ticket opens in the default browser and the window still shows the same dashboard view

#### Scenario: Unsupported address
- **WHEN** a link in dashboard content points to an address that is neither http nor https, or would replace the dashboard page with an outside address
- **THEN** nothing is opened and the window keeps showing the dashboard

#### Scenario: Copy in the window
- **WHEN** the user copies a ticket ID, a work item or a document link in the application window
- **THEN** the text is on the clipboard and the same confirmation appears as in a browser

### Requirement: Start menu entry
The first default launch from a versioned installation SHALL add one "WorkLog" Start menu entry that opens the application window through the installation's stable entry point, with no console or terminal window. A failed start from the entry SHALL tell the user why in a visible message. The entry SHALL be added once: a deleted entry SHALL NOT be recreated and an existing one SHALL NOT be replaced. Launches with --no-open or outside a versioned installation SHALL NOT add one.

#### Scenario: First launch from an installation
- **WHEN** the user runs the dashboard command without --no-open for the first time from a versioned installation
- **THEN** a "WorkLog" entry exists in the user's Start menu, and choosing it opens the application window with no console or terminal window

#### Scenario: Start from the entry fails
- **WHEN** the user chooses the Start menu entry and the dashboard cannot start
- **THEN** a message names the failure and where its log is, and no process is left running

#### Scenario: Start from the entry without the web view runtime
- **WHEN** the user chooses the Start menu entry on a computer without the web view runtime
- **THEN** a message names the missing runtime and the command that opens the dashboard in a browser, no browser opens, and no process is left running

#### Scenario: Entry survives an update
- **WHEN** a newer version is activated and the user chooses the existing Start menu entry
- **THEN** the application window opens with the newly selected version

#### Scenario: Deleted entry stays deleted
- **WHEN** the user deletes the Start menu entry and launches the dashboard again
- **THEN** no entry is created

#### Scenario: Launch that must not add an entry
- **WHEN** the dashboard is launched with --no-open, or from a build output that is not a versioned installation
- **THEN** the user's Start menu is unchanged
