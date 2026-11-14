# application-distribution Specification

## Purpose

Distribute a versioned Windows application that can be installed and upgraded while preserving the user's local work journal.

## Requirements

### Requirement: Windows executable release
The project SHALL provide a self-contained Windows x64 release that runs without a separately installed .NET runtime and supports init, serve, update, dashboard, and --version. The dashboard's web assets SHALL be embedded in the payload executable so the release file allowlist is unchanged and no Node.js or other web runtime is required at runtime. Release packages SHALL include installation and upgrade instructions and checksums. Data SHALL be stored separately from the application installation.

#### Scenario: New Windows machine
- **WHEN** the release is extracted on a supported Windows machine without .NET installed
- **THEN** version reporting and stdio MCP startup work

#### Scenario: Discover update commands
- **WHEN** the user requests application help
- **THEN** help describes checking for and explicitly installing an update

#### Scenario: Dashboard without a web runtime
- **WHEN** the release is extracted on a supported Windows machine without Node.js or internet access and the user launches the dashboard
- **THEN** the dashboard interface loads from assets embedded in the payload and the package contains no additional release files

### Requirement: Preserve journal during upgrades
The application SHALL use versioned transactional journal migrations, preserve entries and configuration during supported upgrades, and reject newer unsupported journal schemas without modifying them. Before schema-changing upgrades it SHALL create a consistent recoverable backup and document restore-based rollback.

#### Scenario: Upgrade existing journal
- **WHEN** a supported older journal is opened by a newer application
- **THEN** migration completes atomically with entries preserved and a recoverable pre-migration backup

### Requirement: GitHub validation and release pipelines
The repository SHALL include GitHub Actions validation on pull requests and primary-branch pushes and a version-tag release workflow. Validation SHALL build and test on Windows. Release publication SHALL depend on successful validation, use matching application/tag versions, and attach the self-contained package and checksums. Repository creation and remote publication SHALL remain separate operational actions.

In validation on CI, a failed packaged browser acceptance run SHALL be rerun once in full from a fresh fixture; local runs SHALL NOT rerun. A test that failed in the first run and passed in the rerun SHALL be reported as flaky by name in the validation job summary and the uploaded test results, and SHALL NOT fail validation. A rerun that fails SHALL fail validation, and its failing tests SHALL be reported by name. Release documentation SHALL require the packaged browser acceptance suite to pass locally, without a Node.js runtime, before a release tag is created.

#### Scenario: Failed release checks
- **WHEN** validation fails for a release tag
- **THEN** no release package is published

#### Scenario: Version mismatch
- **WHEN** a release tag differs from the packaged application version
- **THEN** publication fails with a version mismatch

#### Scenario: Flaky browser test on CI
- **WHEN** a packaged browser acceptance test fails on CI and the fresh rerun passes
- **THEN** validation passes and the job summary and uploaded results name that test as flaky

#### Scenario: Consistently failing browser test on CI
- **WHEN** the fresh rerun of a failed packaged browser acceptance run also fails
- **THEN** validation fails and the job summary names the failing tests

#### Scenario: Local browser run
- **WHEN** a maintainer runs a browser acceptance suite outside CI and a test fails
- **THEN** nothing is rerun and the run fails

#### Scenario: Pre-tag release check
- **WHEN** a maintainer follows the release procedure
- **THEN** it requires a passing local packaged browser acceptance run without Node.js before the version tag is created

### Requirement: Public release source
The project's source and versioned Windows release packages SHALL be published in the public personal-account repository `zeusapps/ZeusApps.WorkLog`. Its primary branch SHALL be `main`, consistent with push validation. Release tags SHALL match application versions and publication SHALL retain the existing validation gates. Repository creation and publication SHALL be explicit operational actions separate from application startup, initialization, and update checks. Adding the remote SHALL NOT rewrite an already saved local journal repository identity or historical observations.

#### Scenario: First publication
- **WHEN** the prepared source is published and a matching version tag passes release validation
- **THEN** the public repository contains the source and the release exposes the Windows ZIP and checksum for that version

#### Scenario: Existing local journal
- **WHEN** the GitHub remote is added to an already initialized checkout
- **THEN** its saved repository identity and existing journal observations remain unchanged

### Requirement: Non-blocking stable release discovery
The application SHALL detect strictly newer stable semantic versions from the fixed public release source without requiring user credentials. For versioned installations, offered versions SHALL be newer than both the running payload and the currently selected payload. When the running or selected payload is a development build, its base version SHALL be used for that comparison; an unmarked development-range payload SHALL count as `MAJOR.MINOR.0`. Drafts, prereleases, development-range versions, malformed versions, and releases lacking the supported Windows ZIP or checksum SHALL NOT be offered. Automatic checks SHALL run independently of journal operations, use a shared machine-local cache to limit checks across repository processes sharing the selected data directory to at most one attempt per 24 hours, and support disabling automatic network checks. Requests SHALL have bounded durations and SHALL NOT transmit journal entries, project identities, branch names, tickets, or private configuration. Available release metadata SHALL NOT by itself establish package or shared-data compatibility; activation SHALL perform those checks separately.

#### Scenario: Newer compatible release
- **WHEN** the published stable version is greater than the running and selected versions and has both required assets
- **THEN** discovery makes its version and release link available as a candidate for explicit verified installation

#### Scenario: Equal, older, or unsuitable release
- **WHEN** the release is not newer than both versions, is malformed, is a prerelease, is in the development range, or lacks a required asset
- **THEN** no installation offer is emitted

#### Scenario: Stable release over a development build
- **WHEN** development build `0.3.9001` with base `0.3.0` is selected and stable `0.3.1` is published
- **THEN** discovery offers `0.3.1`

#### Scenario: Existing server after activation
- **WHEN** a running older server sees a cached release already selected for new processes
- **THEN** it suppresses the redundant installation offer without requiring a network request or restarting the server

#### Scenario: GitHub unavailable
- **WHEN** a release request times out, is rate limited, or returns invalid metadata
- **THEN** journal logging, querying, startup, and shutdown continue without waiting for that request and no successful update check is falsely reported

#### Scenario: Multiple repository servers
- **WHEN** several WorkLog servers share the same local update cache during a 24-hour interval
- **THEN** they coordinate to perform at most one automatic release request attempt in that interval

#### Scenario: Automatic checking disabled
- **WHEN** automatic checking is disabled
- **THEN** the server sends no automatic release requests and emits no automatic update notices

### Requirement: Bounded MCP update hints
Successful log_work and query_work responses SHALL support optional structured update-hint metadata containing the running version, available version, release link, and explicit stable-entry-point update command. Versioned installations SHALL also identify the selected version when a hint is returned; the existing installedVersion field SHALL continue to represent the running process version. The advertised output schemas and JSON text fallback SHALL agree with the returned payload. Hints SHALL remain separate from recorded work and SHALL NOT modify observation identity, idempotency behavior, report contents, cursor matching, or report schema version. The complete structured report including a hint SHALL remain within its existing byte budget. Tool calls SHALL use locally available discovery and installation-selection results without waiting for network access, and MCP stdout SHALL contain protocol traffic only.

#### Scenario: Offer update during normal work
- **WHEN** a tool succeeds and a usable cached release is newer than both running and selected versions with automatic notices enabled
- **THEN** the result includes a bounded hint alongside the unchanged work result unless the report byte budget requires omission

#### Scenario: Report close to byte limit
- **WHEN** including a hint would exceed the report byte budget
- **THEN** the hint is omitted while valid pagination and the bounded report are preserved

#### Scenario: Logging replay
- **WHEN** an idempotent logging retry receives an update hint
- **THEN** the returned observation still has its original ID and timestamps and no extra journal observation is created

#### Scenario: Activated release in an older conversation
- **WHEN** the advertised release is already selected while this conversation uses an older running payload
- **THEN** the tool emits no installation hint for that release and continues serving the conversation normally

### Requirement: Explicit verified Windows update
The application SHALL provide `worklog update --check` to perform a fresh release check without downloading or installing a package, and `worklog update` to explicitly stage and activate a strictly newer supported release for a versioned installation. When the running or selected payload is a development build, "newer" SHALL be decided against its base version, so a stable release newer than that base is not refused as a downgrade. An explicit command SHALL work when automatic checking is disabled. Checks SHALL distinguish up-to-date, available, and failed states and report the running and selected versions. Installation SHALL verify the package checksum, reject archive paths escaping staging and unsafe links, validate the packaged version, runtime and compatibility declarations, and preserve the stable executable path, private configuration, journal files, and client registrations. Verified payloads SHALL be installed into separate immutable version directories; ordinary activation SHALL NOT overwrite the launcher or an existing published payload. Source-driven, pre-launcher, or unsupported installations SHALL receive actionable manual-install guidance rather than being overwritten. A checksum, metadata, extraction, or compatibility failure SHALL leave the selected version and existing payloads unchanged.

#### Scenario: Explicit check
- **WHEN** the user runs `worklog update --check`
- **THEN** the command reports running, selected, and available versions or a check failure without downloading a release package or changing application selection

#### Scenario: Verified package
- **WHEN** an explicit update retrieves a valid newer Windows package with compatible declarations and a verified executable
- **THEN** it publishes a new payload and selects it for subsequent invocations through the unchanged stable launcher

#### Scenario: Stable update over a development build
- **WHEN** development build `0.3.9001` with base `0.3.0` is selected and the user explicitly updates to verified stable `0.3.1`
- **THEN** `0.3.1` is published and selected, and the development payload is recorded as previous

#### Scenario: Invalid package
- **WHEN** checksum, version, runtime, manifest, archive containment, or compatibility validation fails
- **THEN** activation fails before selection changes and preserves existing payloads, journal, and settings

#### Scenario: Source invocation
- **WHEN** the updater is invoked from a source build, legacy layout, or unsupported installation
- **THEN** it declines activation and explains the supported manual installation or maintenance path

#### Scenario: Existing version directory
- **WHEN** an update encounters an existing directory for the candidate version
- **THEN** it verifies that directory before reuse or refuses it without overwriting it, and never treats a partial directory as a published payload

### Requirement: Recoverable Windows payload activation
Compatible payload activation SHALL succeed while existing MCP servers and other clients use retained payloads. The updater SHALL NOT terminate agent sessions, transfer live MCP connections, or require all installation processes to exit for ordinary activation. Publishers SHALL serialize selection changes and recheck the current selection before committing so stale operations cannot downgrade it. The application SHALL distinguish staged, activated-for-new-processes, and failed outcomes, expose local offline status through `worklog update --status`, and report running and selected versions. Existing connections SHALL retain their original payload and remain usable after activation; subsequent launches SHALL select the complete old or complete new payload. Failed validation or activation SHALL preserve or recover a valid selection and retain actionable recovery information without altering journal data. Successful activation SHALL explain that existing clients adopt the selected payload at their next normal reconnect or restart and that instruction refresh is a separate init operation.

#### Scenario: Active MCP process
- **WHEN** a compatible update activates while a packaged MCP server remains connected
- **THEN** that server retains its PID, version, and connection, continues logging and querying, and a new server launched through the same entry point uses the activated version

#### Scenario: Package only staged
- **WHEN** a verified package exists but selection has not committed
- **THEN** the command reports staged rather than activated and leaves new launches on the prior selected payload

#### Scenario: Activation succeeds
- **WHEN** the new payload passes validation and selection commits
- **THEN** status reports activation for new processes without claiming all existing clients have adopted it

#### Scenario: Status overlaps activation
- **WHEN** installed `update --status` processes overlap publishing and selection
- **THEN** they report a consistent local outcome or a bounded actionable read error, do not block activation solely by running, and never require stopping an existing MCP server

#### Scenario: Concurrent stale updater
- **WHEN** another updater has already selected a version equal to or newer than a stale candidate
- **THEN** the stale operation leaves the selection unchanged and reports that candidate as already selected or superseded

#### Scenario: Activation interruption
- **WHEN** publishing or selection is interrupted before completion
- **THEN** subsequent launches resolve a complete valid selection or fail with recovery guidance, never execute a partial payload, and preserve prior application payloads and journal data

### Requirement: Stable launcher and immutable payload selection
The self-contained Windows package SHALL provide a stable launcher entry point, validated selection metadata, and versioned application payloads. Launching through that entry point SHALL preserve argument boundaries, working directory, environment, stdin, stdout, stderr, and exit status. Stdio MCP stdout SHALL remain protocol-only. Selection resolution SHALL reject malformed, unsupported, missing, or out-of-installation targets and unsafe links with diagnostics on stderr. Ordinary updates SHALL retain all published payloads, including those used by live processes and prior selections; automatic deletion is outside this release.

#### Scenario: Launch after selection changes
- **WHEN** the selected payload changes between two invocations
- **THEN** the same entry point launches the selected complete payload for each invocation without changing existing processes

#### Scenario: Transparent command forwarding
- **WHEN** a command contains spaced or non-ASCII arguments and uses redirected standard streams
- **THEN** the payload receives the original arguments, directory and environment, bidirectional stream delivery and EOF work, and its exit status reaches the caller

#### Scenario: Invalid selection
- **WHEN** selection metadata is corrupt, incompatible with the launcher, points outside the installation, or references a missing or unverifiable payload
- **THEN** startup fails with actionable stderr guidance without executing that target or emitting non-protocol stdout

#### Scenario: Retained live and prior versions
- **WHEN** multiple updates succeed or activation fails
- **THEN** published payloads remain available, including the payload of a live server and the prior rollback selection, with no automatic cleanup race

### Requirement: Explicit mixed-version compatibility gate
Release metadata SHALL declare the supported launcher contract, shared-data contract, and journal schema independently of semantic application version. The first versioned release SHALL retain journal schema 2. Ordinary activation SHALL require the candidate to match the installation's supported launcher and shared-data contracts and to retain the supported journal schema and interoperable journal, configuration, retry, report-continuation, discovery-cache, and update-outcome formats. Missing or incompatible declarations SHALL cause refusal before selection changes or private data is migrated, even if no old process is observed. The supported concurrent-version baseline SHALL begin with the first launcher-based release; pre-launcher releases are excluded. Compatibility SHALL be supported by packaged tests using genuinely different application versions.

#### Scenario: Compatible old and new payloads
- **WHEN** two retained payload versions declare the same supported contracts and journal schema
- **THEN** supported concurrent logging, querying, settings writes, and retry behavior preserve shared local data and historical observations

#### Scenario: Incompatible candidate
- **WHEN** a candidate lacks declarations, changes the journal schema, or requires another launcher or shared-data contract
- **THEN** ordinary activation refuses it with maintenance instructions before changing selection or data

#### Scenario: Older supported payload remains running
- **WHEN** the selected version changes while an earlier supported payload is active
- **THEN** both processes continue operating within the declared shared-data contract and a stale update request cannot regress the selection

### Requirement: Explicit maintenance and selection rollback
Migration from the pre-launcher installation SHALL use documented manual stop, verified reinstall, owned-integration refresh, and restart steps that preserve the separate private data directory and repository identity. Updating the launcher or changing the shared-data contract SHALL remain explicit maintenance work. A local explicit rollback operation SHALL permit selecting the retained previous verified compatible payload, report adoption semantics, and leave journal/configuration data intact. Rollback SHALL NOT silently cross data-contract boundaries or restore a database backup. Initial installation and maintenance SHALL NOT be triggered by MCP hints.

#### Scenario: One-time legacy migration
- **WHEN** the user follows the documented maintenance procedure for a legacy installation
- **THEN** the launcher layout and owned registrations are established without replacing journal data, changing repository identities, or claiming existing conversations survived that migration

#### Scenario: Compatible selection rollback
- **WHEN** the user explicitly requests rollback and the previous payload is present, verified, and compatible
- **THEN** new launches select that payload, existing servers continue, and journal entries and configuration are not reverted

#### Scenario: Unsafe rollback
- **WHEN** the previous payload is absent, corrupt, or incompatible with the current contracts
- **THEN** rollback refuses selection changes and explains recovery or maintenance requirements

### Requirement: Development builds
The application SHALL treat a version whose PATCH component is 9000 or higher as a development build of base `MAJOR.MINOR` and SHALL keep the strict `MAJOR.MINOR.PATCH` format used by launchers and payload directories. Stable packaging SHALL refuse versions in that range. A development payload's manifest MAY carry a `build` marker naming the dev channel, source commit, dirty state, build time, and base version; the marker SHALL be optional and additive to package format 2. The running and selected versions SHALL be displayed with one development label (version, `dev`, short commit, `dirty` when applicable, and build time in UTC) by `worklog --version`, `worklog update --status`, and the dashboard, and a development-range payload without a marker SHALL be labeled `dev (unmarked)`. Stable builds SHALL display their plain version.

Maintainer tooling SHALL package the next unused development version from the current checkout and SHALL install it into a versioned installation only through the product's verification, immutable publication, and atomic selection path, recording the previously selected payload for rollback. Preflight SHALL be read-only toward the installation and SHALL refuse unmarked or stale packages (package commit different from the checkout, or sources newer than the built package). Switching SHALL NOT stop or restart MCP servers, dashboards, or agent sessions; it SHALL report that running processes adopt the selection at their next normal restart. Rollback SHALL restore only the selection from immediately before the switch and SHALL refuse when the selection changed since. Retiring SHALL remove only a development-range payload that is not selected, not recorded as previous, not in use by a running process, and not referenced by an unfinished update, and SHALL never remove a stable payload. Switch, rollback, and retire SHALL require the user's explicit authorization for each operation. The procedure SHALL be available to Claude Code and Codex as the same agent skill text.

#### Scenario: Package a development build
- **WHEN** the maintainer packages a development build from a checkout whose base version is `0.3.0`
- **THEN** the package version is the next unused `0.3.9001`-or-higher version above existing dev packages and installed payloads, and its manifest records the dev channel, commit, dirty state, build time, and base version

#### Scenario: Stable packaging refuses the range
- **WHEN** stable packaging is asked for version `0.3.9001`
- **THEN** it refuses before building

#### Scenario: Switch to a development build
- **WHEN** the maintainer authorizes a switch to a fresh, marked development package
- **THEN** the payload is verified, published beside existing payloads, and selected for new processes with the original selection recorded as previous, while running servers and the dashboard keep their current payload

#### Scenario: Stale package
- **WHEN** the package commit differs from the checkout or sources are newer than the build
- **THEN** preflight refuses and the installation is unchanged

#### Scenario: Development label
- **WHEN** a marked development build is running
- **THEN** `worklog --version` prints its version followed by `dev`, the short commit, and the UTC build time

#### Scenario: Roll back a switch
- **WHEN** the maintainer authorizes rollback and the selection is still the one the switch produced
- **THEN** the original selection is restored for new processes and journal, configuration, and data are unchanged

#### Scenario: Retire a development payload
- **WHEN** the maintainer authorizes retiring a development payload that is selected, recorded as previous, or in use
- **THEN** retire refuses and removes nothing; when none of these holds, it removes only that payload directory

#### Scenario: Skill parity
- **WHEN** the Claude Code and Codex copies of the development-build skill differ
- **THEN** the repository test suite fails
