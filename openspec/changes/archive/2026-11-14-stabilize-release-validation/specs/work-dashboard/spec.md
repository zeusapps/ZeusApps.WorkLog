# Spec Delta

## MODIFIED Requirements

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
