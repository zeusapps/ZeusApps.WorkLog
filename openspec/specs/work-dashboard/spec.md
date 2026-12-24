# work-dashboard Specification

## Purpose

Provide a private local dashboard for following ongoing changes and understanding recorded work over time through elapsed spans and activity dates.

## Requirements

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

### Requirement: Ongoing work and history navigation
The dashboard SHALL provide Ongoing work and History views. Ongoing work SHALL present a board that lists discovered active OpenSpec changes even when no activity was logged, plus ticket and ad-hoc work items with an observation within the last 7 days, as defined by the Ongoing board requirement. History SHALL expose recorded activity and associated active or archived documents, and SHALL default to the last 30 days, the configured reporting timezone (or the system timezone when none is configured), and ticket grouping. History SHALL offer relative ranges of the last 7, 30, and 90 days and a custom range. A relative range SHALL be evaluated against the current date in the selected timezone each time History loads or refreshes, including after midnight while the dashboard stays open. A custom range SHALL keep its explicit dates. The selected range kind, grouping, and scale SHALL be remembered. The timezone SHALL be remembered only after the user explicitly changes it. Focusing History on a single activity day SHALL be temporary, SHALL NOT replace the remembered range, and SHALL offer a control that returns to it. Invalid timezones and ranges whose start follows their end SHALL be rejected with an inline explanation, without being remembered or sent as queries. A remembered range saved by an earlier version without a range kind SHALL be treated as the default relative 30-day range. Archive state, task checkbox progress, and latest recorded work status SHALL be presented separately. An unlogged change SHALL NOT acquire activity dots or an inferred elapsed work span from its presence on disk.

#### Scenario: Review an unlogged proposal
- **WHEN** an active OpenSpec change has documents but no journal observations
- **THEN** it appears in Ongoing work with available documents and no fabricated work history

#### Scenario: Recent work without an OpenSpec change
- **WHEN** a ticket has an in_progress observation from three days ago and no associated OpenSpec change
- **THEN** it appears in Ongoing work with its recorded status and no document links

#### Scenario: Default history view
- **WHEN** the user opens History without saved history preferences
- **THEN** it shows the last 30 days in the configured reporting timezone grouped by ticket

#### Scenario: Relative range rolls forward
- **WHEN** the user opened History with the default range on one day and reopens the dashboard three days later
- **THEN** History shows the 30 days ending on the new current date, including observations recorded since the first visit

#### Scenario: Custom range is kept
- **WHEN** the user selects explicit From and Through dates and later reopens the dashboard
- **THEN** History shows the same explicit dates

#### Scenario: Day focus is temporary
- **WHEN** the user focuses History on one activity day and then reloads the dashboard
- **THEN** History shows the previously remembered range, and before the reload a visible control returns to that range

#### Scenario: Invalid timezone
- **WHEN** the user enters a timezone name that the browser cannot resolve
- **THEN** the dashboard explains the problem next to the field, keeps showing the previous results, and does not remember the invalid value

#### Scenario: Day without a midnight
- **WHEN** the selected timezone skips 00:00 on a day at a range boundary
- **THEN** the range starts or ends at the first instant of that local day, without including an hour of the neighboring day

#### Scenario: Legacy remembered range
- **WHEN** the saved preferences contain explicit From and Through dates without a range kind
- **THEN** History uses the default relative 30-day range

#### Scenario: Archived work without recorded completion
- **WHEN** a change is archived but its last journal observation is in_progress
- **THEN** its document state is archived and its work state remains labeled as the latest recorded in_progress observation

### Requirement: Dashboard appearance
The dashboard SHALL use a dark theme by default and provide a keyboard-accessible light/dark toggle. The selected theme SHALL apply to ongoing work, history, document reading, source views, and review controls, and SHALL be restored on later visits. Its favicon SHALL be served locally from embedded assets without a remote dependency.

#### Scenario: Default and remembered appearance
- **WHEN** the user opens the dashboard without a theme preference, switches to light, and later reloads
- **THEN** the first visit uses dark and the later visit restores light

### Requirement: Shared repository selection
The dashboard SHALL provide a shared filter selecting all known repositories, one repository, or several repositories across Ongoing work, History, document search, and insights. A valid restored selection SHALL take precedence over the launch repository; without one, the launch repository SHALL be selected when known, otherwise all known repositories SHALL be selected. The dashboard SHALL remember the selection across visits, identify repositories when several are visible, and report unavailable sources without silently substituting another repository.

#### Scenario: Initial launch from a known repository
- **WHEN** no valid saved selection exists and the dashboard is launched for a configured checkout
- **THEN** both views and search initially use that repository

#### Scenario: Multi-repository selection survives a visit
- **WHEN** the user selects two repositories, changes views, and later reopens the dashboard
- **THEN** the selection is restored and each view and search uses those repositories

#### Scenario: Repository files are unavailable
- **WHEN** a selected repository has journal records but its checkout is missing
- **THEN** its recorded history remains available and document access indicates the unavailable source

### Requirement: Factual elapsed spans and activity dots
History SHALL support explicit date ranges, a reporting timezone, and ticket or change grouping consistent with existing qualified work identity rules. For displayed work identities, the dashboard SHALL derive lifecycle context from all observations preceding the range's exclusive upper bound, rather than treating the first visible observation as the start. It SHALL draw a span from the earliest recorded observation to the latest recorded observation as of that bound, clipped to the visible range with clipping indicated. Dots SHALL represent only local dates with recorded observations in the selected range, with multiple same-day observations available on drill-down. Labels SHALL distinguish first observation from a recorded started event, elapsed span from recorded activity-day counts, and recorded facts from measured working hours. Items without a recorded completion SHALL end at their latest observation and identify that no completion is recorded, without inventing activity through the current date.

#### Scenario: Gaps between activity dates
- **WHEN** an item has observations on Monday and Friday only
- **THEN** the view shows two activity dates connected by an elapsed span, without dots on the intervening dates or an hours-worked claim

#### Scenario: Start is outside the visible range
- **WHEN** an item first appears before the selected range and has an observation within it
- **THEN** its span indicates a clipped earlier start and its details retain the actual earliest recorded date

#### Scenario: Timezone boundary
- **WHEN** observations cross a reporting timezone's midnight or daylight-saving transition
- **THEN** dots and distinct activity-day counts use the selected timezone while elapsed durations use the recorded instants

#### Scenario: Later work is outside the report period
- **WHEN** an item has a completion after the range's exclusive upper bound
- **THEN** the historical view does not present that later completion as a fact already recorded within the selected period

### Requirement: Completion and subsequent work remain visible
The dashboard SHALL preserve all recorded statuses, including repeated done entries and in_progress after done. It SHALL expose the latest recorded status as of the selected bound, surface completion and subsequent-work events in item details, and retain the original dates and summaries. Neither a done observation nor an archive move SHALL hide subsequent recorded activity or imply an external ticket transition.

#### Scenario: Work resumes after completion
- **WHEN** an item has done, later in_progress, and a later done observation
- **THEN** all events remain inspectable and the latest applicable observation determines the displayed recorded status

### Requirement: Complete and bounded dashboard results
The dashboard SHALL avoid deriving final counts, spans, or status from incomplete report pages. Large histories SHALL be exposed with bounded result batches or explicit continuation, complete lifecycle aggregates for displayed items, and visible loading or partial-result states. A refresh SHALL use a consistent journal snapshot; observations added during loading SHALL appear on a later refresh. Ticket-set grouping SHALL not double-count observations, merge different ticket namespaces, or qualify unresolved historical tickets using current settings.

#### Scenario: History exceeds one report page
- **WHEN** an item has more observations than a single journal report page can return
- **THEN** its completed aggregate includes the full applicable history and drill-down provides continuation without silent truncation

#### Scenario: New observation during loading
- **WHEN** an agent logs backdated work while a history refresh is loading
- **THEN** the current snapshot remains consistent and the new observation is included on a later refresh

### Requirement: Traceable activity insights
The dashboard SHALL provide insights for longest recorded spans, recent completion observations, work recorded after completion, and distinct work items recorded per day within the selected repository and period scope. Each insight SHALL link to its underlying items or observations and identify its metric. It SHALL NOT equate observation frequency with productivity, infer working hours or blocked time, or treat a lack of observations as proof of inactivity.

#### Scenario: Inspect a long span
- **WHEN** the user opens an item from the longest-span insight
- **THEN** its detail shows the observations establishing the span and its recorded activity dates

### Requirement: Local data access boundary
Dashboard journal and document data SHALL be restricted to the local dashboard browser session and approved local sources. The service SHALL reject cross-origin data access, unexpected host names, unauthorized data requests, and requests escaping source roots, including through filesystem links. Its document writes SHALL be limited to adding, editing, and deleting review markers in active change Markdown files.

#### Scenario: Unrelated website attempts journal access
- **WHEN** a request from an unrelated web origin attempts to read dashboard data
- **THEN** the service rejects the request without returning private content

#### Scenario: Unexpected host name
- **WHEN** a request reaches the listener with a Host header other than the dashboard's loopback address
- **THEN** the service rejects it without returning private content

#### Scenario: Missing authorization
- **WHEN** a request without a valid dashboard session requests journal or document data
- **THEN** the service rejects it and the client explains how to launch the dashboard

#### Scenario: Document request escapes its source
- **WHEN** a document request uses encoded traversal, an absolute path, or a junction or symbolic link pointing outside its source root
- **THEN** the service rejects it without reading the outside file

#### Scenario: Unsafe document content
- **WHEN** a document contains executable markup or an automatically loaded remote image
- **THEN** the rendered view executes no document script and makes no automatic remote request

#### Scenario: Launch request names an unknown preset or escapes its source
- **WHEN** an open-in-editor request names an editor outside the fixed presets, or targets a document outside a discovered source through traversal or a filesystem link
- **THEN** the service rejects it without launching any process

#### Scenario: Unauthorized launch request
- **WHEN** an open-in-editor request arrives without a valid dashboard session or from another origin
- **THEN** the service rejects it without launching any process

#### Scenario: Unauthorized or cross-origin live connection
- **WHEN** negotiation or a browser connection upgrade uses missing authorization, an unexpected Host, or a foreign Origin
- **THEN** it is rejected without private notifications, even when an unrelated website can address the loopback endpoint

#### Scenario: An established connection loses authorization
- **WHEN** the dashboard authorization secret is removed or replaced while the browser has an established live connection
- **THEN** the server prevents subsequent private notifications and terminates that connection through bounded revocation detection, and protected reconnects are refused

#### Scenario: A notification subscription names an unknown source
- **WHEN** a browser attempts to target an unknown source or an arbitrary external filesystem location
- **THEN** it cannot cause a watcher, read, notification payload, or local process to access that location

### Requirement: Bounded dashboard preferences
Dashboard preferences SHALL remain within their storage limit regardless of how many documents the user opens or how many cards the user ranks. Per-document reading positions and remembered document selections SHALL retain only a bounded number of most recently used entries and discard older ones. The board priority order SHALL retain at most 200 entries, and preferences with every bound at its limit SHALL fit the storage limit. When the order is saved, entries for cards no longer on the board SHALL be discarded first, except entries for active changes outside the current repository selection, which SHALL be kept; ticket and ad-hoc entries outside the selection MAY be discarded. Then the lowest-ranked entries SHALL be discarded. A preference save that fails SHALL be reported once as a non-blocking notice and SHALL NOT produce a repeated error for each later scroll or interaction. A failed save SHALL NOT discard the in-memory preferences of the current visit.

#### Scenario: Many documents are read
- **WHEN** the user opens and scrolls through more documents than the retention bound
- **THEN** preferences continue to save successfully, and the most recently read documents keep their reading positions

#### Scenario: Preference save fails
- **WHEN** the preferences endpoint rejects a save
- **THEN** one notice explains that preferences could not be saved, and continued scrolling produces no further error banners

#### Scenario: Ranked change is archived
- **WHEN** a ranked change is archived and the user later reorders another card
- **THEN** the saved priority order no longer contains the archived change

### Requirement: Idle refresh cost
While the dashboard is visible, connected, and current, background refresh SHALL use change notifications instead of periodic browser catalog or document reads. Five idle connected minutes without data changes, user actions, or time-boundary transitions SHALL produce zero periodic catalog/document REST reads, repeated document searches, or timeline queries; transport keep-alives SHALL be accounted for separately. OpenSpec root resolution and task progress SHALL be refreshed when their inputs change or after a bounded server discovery interval of at most one minute, with at most one idle discovery round per source in that interval. Independent source discovery SHALL NOT be serialized. Normal committed local document, journal, and digest changes SHALL become visible with p95 latency at most one second in the documented representative local acceptance workload. Unchanged reconciliation SHALL NOT retransmit complete open-document content or rewrite preferences. Burst queues and retry work SHALL be bounded; slow or unavailable sources SHALL remain explicit rather than blocking unrelated readable views. Server detection and reconciliation work SHALL be measured separately from browser request reductions.

#### Scenario: Idle dashboard
- **WHEN** the dashboard stays open for one minute with no document or journal changes
- **THEN** it performs no repeated searches or timeline queries, does not resend the unchanged open document, does not rewrite saved preferences, and performs at most one round of OpenSpec CLI resolution per source

#### Scenario: Agent edits the open document
- **WHEN** an agent saves a change to the open design while the dashboard is idle
- **THEN** the reader shows the update without manual reload, meeting the documented local-change freshness target

#### Scenario: Agent logs work
- **WHEN** a new observation is recorded while History is visible
- **THEN** History reflects it through event-triggered authoritative refresh without the user reloading the page

#### Scenario: Five connected idle minutes
- **WHEN** the documented idle fixture remains visible and connected for five minutes without writes, user actions, or time-boundary transitions
- **THEN** browser traces show zero periodic catalog/document REST reads or repeated search/timeline queries, with keep-alive traffic and bounded server reconciliation reported separately

#### Scenario: An unchanged document is reconciled
- **WHEN** reconnect recovery or a coalesced notification requires validating an open document that has not changed
- **THEN** its unchanged content is not transferred again and the validation does not rewrite preferences

### Requirement: Change activity summary
The dashboard SHALL provide, for each repository and recorded change name in the selected repositories, the latest recorded observation's status and occurrence time and the first recorded observation's occurrence time, computed from all journal history without modifying it. A change name with no observations SHALL be reported as having no recorded activity. The summary SHALL use the same read-only journal access as other dashboard views and SHALL treat a missing journal as empty.

#### Scenario: Latest status for a change
- **WHEN** a change has started, in_progress, and done observations
- **THEN** the summary reports done with the done observation's time as the latest activity

#### Scenario: Missing journal
- **WHEN** no journal exists in the data directory
- **THEN** the summary is empty and views show no recorded activity

### Requirement: External ticket and repository links
Wherever the dashboard shows a recorded ticket, it SHALL offer a link to the ticket when one can be determined, and an action that copies the ticket ID. A ticket's recorded URL SHALL be used when present. Otherwise the dashboard SHALL build a link only for recognized forms: a Jira ticket whose scope is a site host name, and an Azure DevOps ticket whose scope is an organization or an organization and project. Unrecognized forms and unresolved extracted ticket IDs SHALL be shown without a link. Repository identities on recognized Git hosts (GitHub, GitLab, Bitbucket, and Azure DevOps) SHALL link to the repository's web page, and observations with a recorded branch SHALL link to that branch on the same host. Local-only repository identities SHALL be shown without a link. Links SHALL use HTTPS, SHALL open only after explicit user navigation, and SHALL NOT trigger automatic requests to the external service.

#### Scenario: Ticket with recorded URL
- **WHEN** an observation's ticket includes a URL
- **THEN** the ticket ID links to that URL

#### Scenario: Jira ticket without URL
- **WHEN** a ticket has provider jira, scope `company.atlassian.net`, and ID `DEP-12` with no URL
- **THEN** it links to `https://company.atlassian.net/browse/DEP-12`

#### Scenario: Azure DevOps ticket without URL
- **WHEN** a ticket has provider azure-devops, scope `contoso/Payments`, and ID `4211` with no URL
- **THEN** it links to that organization's and project's work item 4211 on `dev.azure.com`

#### Scenario: Unrecognized scope
- **WHEN** a ticket's scope matches no recognized form and it has no URL
- **THEN** the ticket ID is shown with a copy action and no link

#### Scenario: Branch on a recognized host
- **WHEN** an observation in repository `github.com/acme/api` recorded branch `feature/DEP-12`
- **THEN** the drill-down links the branch to that repository's branch page

#### Scenario: Local repository
- **WHEN** a repository identity starts with `local:`
- **THEN** no repository or branch link is shown

### Requirement: History ticket filter
History SHALL accept an optional ticket filter. A bare ticket ID SHALL match a stored ticket with that ID or an unresolved extracted ticket ID; a `provider:scope:id` value SHALL match only a stored ticket with that provider, scope, and ID. Surrounding whitespace SHALL be trimmed. Matching SHALL be identical to the `query_work` tool's ticket filter. The filter SHALL select work items that have at least one matching observation and SHALL keep each selected item's full lifecycle context, spans, and insights. The filter SHALL combine with the repository selection, date range, and grouping, and SHALL be shown clearly while active.

#### Scenario: Follow one ticket
- **WHEN** the user filters History by `DEP-12`
- **THEN** only work items with an observation referencing DEP-12 appear, with their full recorded spans

#### Scenario: Qualified filter excludes another site
- **WHEN** the user filters by `jira:company.atlassian.net:DEP-12` and another observation references DEP-12 on a different Jira site
- **THEN** only the work referencing the specified site appears

### Requirement: Copy a work item as Markdown
The drill-down SHALL offer an action that copies the work item as Markdown: title, tickets with links when available, repository, first and latest observation dates, latest recorded status, associated changes, and each observation in the loaded scope with date, status, and summary. When the observations span more pages than are loaded, the action SHALL load them up to a bounded maximum and SHALL state in the copied text when that maximum truncated the list. The copied text SHALL describe recorded facts only.

#### Scenario: Copy a ticket's history
- **WHEN** the user opens a ticket's drill-down and selects Copy as Markdown
- **THEN** the clipboard contains the ticket's title, link, dates, status, and observation summaries in date order

### Requirement: Quiet active changes
Ongoing work SHALL indicate active changes whose latest recorded observation is older than 14 days as quiet, showing the latest recorded date, and SHALL indicate active changes without recorded observations as having no recorded activity. Neither indication SHALL imply that the change is abandoned or complete.

#### Scenario: Change without recent activity
- **WHEN** an active change's latest observation was 20 days ago
- **THEN** its card shows that no activity was recorded in the last 14 days, with the latest recorded date

### Requirement: Ongoing board
Ongoing work SHALL show the Review inbox followed by a board with the columns Proposed, In progress, and Done, each showing its card count. Columns SHALL be derived from recorded facts and SHALL NOT be set by the user. The board SHALL contain three card kinds:
- A change card for each active OpenSpec change in the selected repositories.
- A ticket card for each ticket-grouped work item in the selected repositories that has an observation within the last 7 days and is not associated with an active change on the board.
- An ad-hoc card for each observation within the last 7 days that has neither a ticket nor a change. Current logging requires a change or ticket, so such observations come from older journal entries.

A change present in several sources SHALL appear as one card.

A change card SHALL be in Done when its task progress is known and all tasks are ticked, or when its latest recorded status is done. Otherwise it SHALL be in In progress when it has any recorded observation or at least one ticked task. Otherwise it SHALL be in Proposed. When task progress and the latest recorded status disagree, the card SHALL show both without resolving the disagreement. A change card SHALL remain on the board until the change is archived, and an In-progress change card SHALL show the quiet indication when its latest observation is older than 14 days.

Ticket and ad-hoc cards SHALL be in Done when their latest recorded status is done, and in In progress otherwise. They SHALL leave the board 7 days after their latest observation. A ticket card SHALL be labeled as having no OpenSpec change, or as a follow-up to the archived change it is associated with. An ad-hoc card SHALL be titled with the observation's summary, or with an explicit no-summary label.

Every card SHALL show its repository and the date of its latest recorded observation, or that no activity is recorded. Change cards SHALL keep their task progress, review-comment and updated-since-read indications, and document links. A text filter SHALL narrow all columns, case-insensitively, to cards whose change name, ticket IDs, or title contain the entered text, SHALL show when it is active, and SHALL NOT be remembered. The board SHALL use the shared repository selection and refresh with the rest of Ongoing work.

#### Scenario: Agent logged work but ticked no tasks
- **WHEN** an active change has 0 of 9 tasks ticked and an in_progress observation from yesterday
- **THEN** its card is in In progress and shows 0 / 9 tasks and the recorded in_progress status

#### Scenario: Untouched proposal
- **WHEN** an active change has no observations and no ticked tasks
- **THEN** its card is in Proposed with no recorded activity

#### Scenario: Recorded done with unticked tasks
- **WHEN** an active change has 3 of 9 tasks ticked and its latest observation is done
- **THEN** its card is in Done and shows both 3 / 9 tasks and the recorded done status

#### Scenario: Finished change not yet archived
- **WHEN** all tasks of an active change were ticked 30 days ago and nothing was recorded since
- **THEN** its card remains in Done until the change is archived

#### Scenario: Ad-hoc work expires
- **WHEN** an observation with no ticket and no change was recorded as done 6 days ago, and another 8 days ago
- **THEN** the first appears as its own Done card titled with its summary and the second is not on the board

#### Scenario: Follow-up after archive
- **WHEN** a ticket has an in_progress observation from two days ago associated only with an archived change
- **THEN** a ticket card in In progress is labeled as a follow-up to that change

#### Scenario: Filter by ticket
- **WHEN** the user types `DEP-12` into the board filter
- **THEN** only cards whose title, change name, or tickets contain DEP-12 remain, in every column

### Requirement: Board priority order
The dashboard SHALL keep a single user-controlled priority order of board cards. Within each column, cards SHALL be shown with unranked cards first, ordered by latest recorded observation (newest first, then cards without activity by name), followed by ranked cards in priority order. A card SHALL keep its rank when it moves to another column. The user SHALL be able to move a card within its column by drag and drop and by keyboard-accessible actions that move it up, down, or to the top of the column. Moving a card SHALL rank every card in that column in its new displayed order without changing the relative order of cards in other columns. Cards SHALL NOT be dragged between columns. The priority order SHALL be saved in dashboard preferences and restored on later visits and in other browsers authorized for the same data directory. Ranks SHALL identify a change by its repositories and name, a ticket card by its work identity, and an ad-hoc card by its observation. Rendering the board SHALL NOT save preferences.

#### Scenario: Rank survives a column change
- **WHEN** the user ranks a Proposed change above all others and an agent later records work on it
- **THEN** the card appears in In progress above the other ranked cards there

#### Scenario: New work appears first
- **WHEN** a change was just created and has no rank
- **THEN** it appears above the ranked cards of its column

#### Scenario: Keyboard reordering
- **WHEN** the user focuses a card and uses the move-up action
- **THEN** the card moves one position up in its column and the order is saved

#### Scenario: Order restored
- **WHEN** the user reorders cards and reopens the dashboard later
- **THEN** the board shows the same order

### Requirement: Stable repository color cues
The dashboard SHALL assign each repository a color from a fixed palette based on its repository identity. Sidebar repository dots, Ongoing board repository dots, and single-repository board footer tints SHALL use the same assigned color family. Assignment SHALL be independent of repository label, catalog order, repository selection, board text filtering, card rank, and board column, and SHALL remain consistent across refreshes and later visits for the same identity. Light and dark themes SHALL preserve the color family while allowing different shades. Different repository identities can share a palette color; visible names SHALL remain the authoritative identifier. The All repositories sidebar entry SHALL remain visually distinct from a specific repository.

#### Scenario: Match a card to the sidebar
- **WHEN** a single-repository card is displayed on the Ongoing board
- **THEN** its repository dot and footer tint use the same color family as that repository's sidebar dot

#### Scenario: Selection and ordering do not change identity colors
- **WHEN** the user changes repository selection, filters or reorders board cards, or refreshes a catalog with repositories added, removed, renamed, or reordered
- **THEN** each remaining repository identity retains its assigned color family

#### Scenario: Reload and column movement
- **WHEN** a card moves to a different board column following recorded work and the dashboard is later reopened
- **THEN** its repository color family matches the assignment before the move and reload

### Requirement: Repository-colored Ongoing board footers
Every change, ticket, and ad-hoc card on the Ongoing board SHALL show a colored dot beside each repository name. A card associated with exactly one distinct repository SHALL have a softly tinted, full-width footer in that repository's color family. The main card body SHALL remain neutral and SHALL NOT gain a repository-colored edge stripe. A card associated with several distinct repositories SHALL keep a neutral footer and show a corresponding dot beside every repository name. A card with no usable repository identity SHALL keep a neutral footer without an invented repository color. Color cues SHALL preserve the card's existing content, footer layout, actions, and board behavior.

#### Scenario: All card kinds receive color cues
- **WHEN** change, ticket, and ad-hoc cards for a repository are displayed across the board columns
- **THEN** each single-repository card has the repository-colored footer and a matching dot beside its repository name

#### Scenario: Shared change has several repositories
- **WHEN** a change card is associated with two distinct repositories
- **THEN** its footer is neutral and each repository name has its own matching dot, without choosing one repository as the owner

#### Scenario: Duplicate repository references
- **WHEN** a card repeats the same repository identity in its repository associations
- **THEN** it is treated as a single-repository card for footer tinting and shows that repository label and dot once

#### Scenario: Repository identity is unavailable
- **WHEN** a card has no usable repository identity
- **THEN** it retains its neutral footer and existing fallback identification without a fabricated color assignment

### Requirement: Readable repository accents in both themes
Repository accents SHALL work in the dashboard's light and dark themes. All footer text SHALL retain a contrast ratio of at least 4.5:1 against its rendered footer background. Repository colors SHALL supplement visible repository names and SHALL NOT replace existing text or status cues. Repository dots SHALL be decorative for assistive technology. Recorded-status dots and status badges SHALL retain their existing meanings and color assignments, independently of repository colors.

#### Scenario: Change theme
- **WHEN** the user switches between light and dark themes while viewing the board
- **THEN** footer tints adapt to the theme, footer text meets the required contrast, and repository dots continue to match the sidebar color families

#### Scenario: Identify work without color
- **WHEN** repository colors cannot be distinguished by the user
- **THEN** repository names and recorded-status text still identify the repository and work status, without extra repository-dot announcements

### Requirement: Persistent configuration reload failures
When repository configuration cannot be reloaded, the dashboard SHALL identify that it is retaining the last successfully loaded configuration and SHALL show an actionable warning until a reload succeeds. Unchanged failure conditions SHALL remain visible across refreshes without accumulating duplicate notices. A successful reload SHALL clear the warning and expose the successfully loaded configuration while preserving journal availability and valid repository selection behavior.

#### Scenario: Failed configuration persists across refreshes
- **WHEN** repository configuration becomes unreadable or invalid and multiple refreshes occur
- **THEN** the dashboard keeps one visible reload warning and identifies continued use of the last valid configuration

#### Scenario: Configuration recovers
- **WHEN** valid readable configuration becomes available after a reload failure
- **THEN** the dashboard retries, applies the recovered configuration, and clears the stale warning

### Requirement: Session-aware launch recovery
An expired or already-used launch token SHALL NOT prevent an already-authorized browser from opening the dashboard when the existing session is independently confirmed by a protected request. Without a valid session, the dashboard SHALL retain the authorization boundary and explain how to launch and authorize the browser. Startup failures SHALL produce a useful recovery action without an unbounded retry loop. A launch-token fragment SHALL be removed from the visible URL after it has been handled.

#### Scenario: Used token with a valid browser session
- **WHEN** an already-authorized browser opens a URL containing a used or expired launch token
- **THEN** the dashboard confirms the existing session and loads without requiring another authorization exchange or leaving the token in the URL

#### Scenario: Used token without a valid browser session
- **WHEN** a browser without a valid session opens an expired or used launch token
- **THEN** protected data stays inaccessible and the dashboard explains how to relaunch it to authorize the browser

#### Scenario: A startup request cannot complete
- **WHEN** startup fails because the dashboard cannot be reached or an unexpected server failure occurs
- **THEN** the interface identifies the failure and offers a retry rather than treating it as authorization success or repeatedly issuing requests without user feedback

### Requirement: Cross-process live dashboard updates
The dashboard SHALL detect committed observation and digest changes from independent compatible writer processes, changes to approved document sources, repository configuration changes, and review/read-state changes. A visible connected browser SHALL refresh affected views from authoritative local data without a manual reload or periodic catalog/document polling. Delivery SHALL preserve complete snapshot and pagination semantics and the current repository, ticket, date, and archive scopes. Changes arriving during an in-flight refresh SHALL remain pending until the affected state is reconciled. Duplicate or out-of-order notifications SHALL NOT replace newer accepted state. After a notification gap, detection failure, connection restart, or visibility resume, the dashboard SHALL reconcile authoritative state rather than assume that every intermediate notification was delivered. Detection SHALL NOT create or migrate a journal or require a particular agent client or a change to existing writer contracts.

When History has shown more than its first page through "Load more", a refresh in the same scope SHALL show at least as many rows as were shown before it, when the journal still has that many, and all of them SHALL come from one consistent snapshot. A "Load more" request that overlaps a refresh SHALL NOT be discarded silently: once the refresh is applied, the next page SHALL be loaded from the refreshed snapshot. A change of repository, ticket, date range, or focused day SHALL still start again from the first page.

#### Scenario: Another process records work
- **WHEN** an independent compatible MCP server saves an observation while History or Ongoing work is visible
- **THEN** the affected views update without a page reload, using recorded facts and complete lifecycle context, regardless of which agent integration initiated logging

#### Scenario: Only a digest changes
- **WHEN** another process saves a digest without adding a journal observation
- **THEN** the affected Daily summary refreshes without inventing observation changes or needlessly reloading unrelated document content

#### Scenario: Repository configuration or availability changes
- **WHEN** repository configuration changes, a configured source disappears or recovers, or a configuration reload warning changes while document contents remain unchanged
- **THEN** the catalog and scoped notices update truthfully, retaining the last valid configuration when required and allowing unaffected sources and journal views to remain usable

#### Scenario: A burst overlaps a refresh
- **WHEN** additional committed changes arrive while the first refresh of the same resource is in flight
- **THEN** refresh work is coalesced, at most one background refresh for that resource runs at a time, and the final visible state includes the latest committed change

#### Scenario: Notifications are duplicated or lost
- **WHEN** notifications arrive twice, arrive out of order, or are missed during a detection interruption
- **THEN** the browser does not regress its visible state and reconciliation eventually establishes the current authoritative state with a truthful stale indication until it succeeds

#### Scenario: Another browser marks a document read
- **WHEN** an authorized second browser changes shared read state
- **THEN** read indicators refresh in the first browser without overwriting its unsaved comment, document selection, or local preferences

#### Scenario: Live refresh after loading more History
- **WHEN** History shows 74 rows after "Load more" and another process records work in the same scope
- **THEN** the refreshed History shows at least 74 rows from one new snapshot, including the new work, and does not fall back to the first 50

#### Scenario: Load more overlaps a refresh
- **WHEN** the reader selects "Load more" and a History refresh starts before the next page arrives
- **THEN** after the refresh is applied the next page is loaded from the refreshed snapshot, and the rows are neither duplicated nor dropped

#### Scenario: Scope change resets History
- **WHEN** the reader changes the repository, ticket filter, date range, or focused day after loading more History
- **THEN** History starts again from the first page of the new scope

### Requirement: Live connection health and recovery
The dashboard SHALL expose accessible connection states labeled Live, Reconnecting, or Updates paused, and identify the last successful refresh when available. Live SHALL mean that a delivery connection is established and the affected visible resources have successfully reconciled, not merely that a connection opened. Initial connection failure and exhaustion of reconnect attempts SHALL expose a useful Retry action with bounded automatic attempts and no accumulated duplicate notices. Retry SHALL be single-flight. Refresh failures SHALL retain the last readable data, preserve pending changes, and expose recovery without falsely reporting Live. A confirmed authorization failure SHALL stop automatic connection and protected refresh attempts and explain how to authorize the browser again; it SHALL NOT discard drafts. After reconnect or server restart, the browser SHALL establish the current authoritative state before returning to Live. While Live, the state SHALL be presented by a compact header indicator whose accessible name and tooltip give the state and last successful refresh, without a page-level status bar. A page-level status surface SHALL appear for Updates paused, always with Retry, and for Reconnecting only when it persists beyond a short grace period of about two seconds; routine reconciliation within that period SHALL NOT present Reconnecting. The initial connection attempt and deferring work while the tab is hidden are not failures: they SHALL be presented only by the header indicator in a neutral connecting state, never as Updates paused or a page-level bar, until a connection attempt or refresh actually fails.

#### Scenario: Launch in a background tab or a slow cold start
- **WHEN** the dashboard opens in a hidden tab, or its first live connection takes longer than the grace period
- **THEN** no page-level bar or Updates paused is shown, the header indicator shows a neutral connecting state, and the visible view reconciles to Live once the tab is visible and the connection is established

#### Scenario: Live is unobtrusive
- **WHEN** the dashboard is Live
- **THEN** no page-level status bar is shown, and the header indicator exposes Live and the last refresh time to pointer, keyboard and screen-reader users

#### Scenario: Brief reconciliation does not flash
- **WHEN** a reconnect or reconciliation completes within the grace period
- **THEN** no Reconnecting bar is shown and the header indicator returns to Live

#### Scenario: First launch before the first live revision
- **WHEN** the dashboard opens before the first live revision arrives
- **THEN** the visible view (Ongoing, History, Archive or Daily) loads its data without navigation, and Live is shown only after that data has reconciled

#### Scenario: Initial live connection fails
- **WHEN** initial data is readable but the update connection cannot start
- **THEN** the snapshot remains readable, Updates paused explains that automatic freshness is unavailable, and Retry can establish updates without duplicate connections or subscriptions

#### Scenario: The connection is interrupted
- **WHEN** an established update connection is lost
- **THEN** the dashboard shows Reconnecting during bounded recovery attempts and Updates paused with Retry if those attempts are exhausted, retaining readable data and typed text

#### Scenario: Reconnect after disconnected writes
- **WHEN** documents, observations, or digests change while disconnected and the connection is then re-established
- **THEN** authoritative visible state is reconciled within five seconds in the documented representative local acceptance workload and Live is shown only after that reconciliation succeeds

#### Scenario: The dashboard server restarts
- **WHEN** a browser reconnects to a restarted dashboard serving the same data directory and endpoint
- **THEN** it recognizes the new server state, discards obsolete notification ordering, and refreshes affected snapshots without replaying an old state over the new one

#### Scenario: A refresh fails while connected
- **WHEN** the update connection is usable but an affected data refresh fails
- **THEN** the dashboard retains its last readable state and pending refresh, indicates Updates paused with actionable recovery, and returns to Live only after a successful refresh

#### Scenario: Authorization is lost
- **WHEN** a protected connection or reconciliation request confirms that browser authorization is no longer valid
- **THEN** automatic connection and protected refresh retries stop, relaunch guidance is visible, and the current document and unsaved text remain available

### Requirement: Time-driven view freshness
Time passing SHALL update the dashboard independently of file, journal, or connection notifications. Visible Ongoing cards SHALL expire at their existing seven-day boundary, and quiet indications SHALL follow their existing fourteen-day rule. History relative ranges and Daily day boundaries SHALL advance using the selected reporting timezone, including midnight and daylight-saving changes; custom History dates SHALL remain explicit. Returning from a suspended or hidden tab SHALL reevaluate elapsed time before presenting the view as current. Time-only transitions SHALL NOT fabricate observations, rewrite user preferences, or require catalog/document polling.

#### Scenario: No writes occur at board expiry
- **WHEN** a ticket or ad-hoc card crosses its seven-day expiry boundary while the connected dashboard remains open with no data writes
- **THEN** the card leaves Ongoing work and any dependent Daily Today presentation updates without inventing a recorded completion

#### Scenario: An active change becomes quiet
- **WHEN** the latest observation of an in-progress change becomes older than fourteen days without another recorded write
- **THEN** the quiet indication and recorded date update without changing the change's recorded status

#### Scenario: Midnight and daylight-saving transition
- **WHEN** the selected timezone crosses midnight or a daylight-saving transition while the dashboard stays open
- **THEN** relative History and Daily boundaries use that timezone's current day, preserve their existing date semantics, and leave a custom History range unchanged

#### Scenario: Resume after time has passed
- **WHEN** a hidden or suspended dashboard becomes visible after an expiry or local-day boundary
- **THEN** time-dependent views and authoritative data reconcile before the dashboard reports Live, preserving the chosen route and user input

### Requirement: Keyboard focus during Retry updates
Activating Retry updates from the keyboard SHALL keep focus within the same surface (the reader when Retry is in the reader, otherwise the page status area or main content) for the whole recovery attempt, including when the Retry control is disabled or removed while recovery runs. Focus SHALL NOT fall to the document body. When focus was elsewhere at activation, for example in an unsaved comment draft, Retry SHALL NOT move it.

#### Scenario: Keyboard Retry in the reader
- **WHEN** a keyboard user presses Enter on Retry updates in the open reader while updates are paused
- **THEN** focus stays inside the reader throughout recovery, and the reader stays usable without pointer input

#### Scenario: Keyboard Retry on the page
- **WHEN** a keyboard user activates Retry updates in the page-level status bar
- **THEN** focus moves to a focusable element of the page instead of the document body while recovery runs

#### Scenario: Focus elsewhere is preserved
- **WHEN** Retry updates is triggered by pointer while keyboard focus is in an unsaved comment draft
- **THEN** focus and the draft text remain where they were

### Requirement: Monotonic pending live delivery
For each browser connection, the dashboard SHALL keep at most one undelivered live update, and that update SHALL only move forward while the server instance is unchanged. A late-arriving older update SHALL merge into the pending one without lowering any domain revision or dropping pending change hints or a pending checkpoint. An update from a new server instance SHALL replace the pending one. A browser SHALL NOT have to wait for a later checkpoint to receive a newer revision that was already offered.

#### Scenario: Older update arrives after a newer one
- **WHEN** an update with a newer journal revision is pending for a connection and an update with an older journal revision is then offered for the same server instance
- **THEN** the delivered update carries the newer journal revision, the union of both updates' change hints, and the highest pending checkpoint

#### Scenario: Server instance changes
- **WHEN** an update from a different server instance is offered while an older instance's update is pending
- **THEN** the new instance's update replaces the pending one

### Requirement: Dashboard local launch operations
Its only local launch operations SHALL be opening a discovered, contained document in one of the fixed editor presets and, for a dashboard that runs in its application window, opening an http or https address in the default browser under the same session, Host and origin checks. The service SHALL resolve the file from the document identity itself, SHALL reject unknown presets, and SHALL NOT accept file paths, command lines, or arguments from the client.

#### Scenario: Open-address request that must not launch
- **WHEN** an open-address request arrives without a valid dashboard session, from another origin, for a dashboard that runs without its application window, or with an address that is not http or https
- **THEN** the service rejects it without launching any process

### Requirement: Dashboard content and outbound data
Markdown content SHALL not execute scripts or trigger automatic remote resource requests. The dashboard SHALL not send journal data, documents, searches, or comments to external services; explicit external links SHALL require user navigation. Notification targets SHALL be limited to approved sources, and notification content SHALL NOT contain document text, observation summaries, authorization material, or arbitrary filesystem paths supplied by a browser.

#### Scenario: Dashboard data stays local
- **WHEN** the user works in the dashboard without activating an external link
- **THEN** no journal data, document, search or comment is sent to an external service, and a notification carries no document text, observation summary, authorization material or path supplied by a browser

### Requirement: Dashboard live connection boundary
Live negotiation, connection establishment, and notifications SHALL retain the same authorization, expected Host, and same-origin browser boundary. Existing live connections SHALL stop receiving private notifications when their authorization is revoked, without depending on a later HTTP request.

#### Scenario: Authorized live connection
- **WHEN** a browser with a valid dashboard session, the expected Host and the dashboard's own origin establishes a live connection
- **THEN** it receives notifications, under the same boundary as its other requests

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
- **WHEN** the user activates a link in dashboard content whose address is neither http nor https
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
