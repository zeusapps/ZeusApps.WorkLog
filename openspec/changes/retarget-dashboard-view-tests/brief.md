# Brief: retarget-dashboard-view-tests

Every assignment names this file. Where an assignment differs from the brief, the assignment wins.

## Change

- Change root: `D:\Code\ZeusApps.WorkLog\openspec\changes\retarget-dashboard-view-tests`
- Branch: `retarget-dashboard-view-tests`
- Worktree: none: the main checkout
- Overlay: none
- Base commit: `81086ac` of `main`

## Goal

Move the dashboard unit tests that still test through the root `App` to the view, component, slice, shell or coordinator they cover, and merge or remove duplicates, so that a file name says what it mounts and the test run gets shorter. No product behavior changes. Roadmap step 8.

## Read first

- Profile: `D:\Code\ZeusApps.WorkLog\.agents\profile.md`
- Skill: `openspec-apply-change`, `D:\Code\ZeusApps.WorkLog\.claude\skills\openspec-apply-change`
- Planning files: `proposal.md`, `design.md`, `tasks.md` in the change root (no `specs/`: no requirement changes)
- Ledger: `reports/ledger.md` in the change root
- Review settings: `groups` none, `final` QA and code analyzer, `fixRounds` 2
- Models: defaults, `overrides` ask
- Add-ons on: `steady-state`, `D:\Code\ZeusApps.WorkLog\.agents\addons\steady-state\addon.md`, reader: code analyzer

## Task groups

| Group | Code area | Task IDs | Permitted paths |
| --- | --- | --- | --- |
| 1 | Inventory and baseline | 1.1-1.3 | `inventory.md` in the change root; no other file |
| 2 | Helpers and the small files | 2.1, 2.2 | `dashboard/src/**/*.spec.ts`, the test helpers (`*.testing.ts`, `app-live-test-helpers.ts`, new helper files for tests), `inventory.md` |
| 3 | Daily, board, reviews | 3.1 | as group 2 |
| 4 | Live status | 4.1 | as group 2 |
| 5 | Reliability | 5.1 | as group 2 |
| 6 | Cleanup and documents | 6.1-6.3 | as group 2, product files under `dashboard/src` only to remove unused test-only members, `docs/architecture.md`, `docs/dashboard-validation.md` |
| 7 | Final validation | 7.1 | none (checks only) |

Review identity of every run: `pwsh -NoProfile -File D:/Code/ZeusApps.Crew/plugin/bin/review-identity.ps1 -Baseline 81086ac -Paths dashboard docs/architecture.md docs/dashboard-validation.md`

## Writes that no specialist makes

- Planning files, task checkboxes and `reports/ledger.md`. The one exception: the developer writes and updates `inventory.md` in the change root.
- Reports and evidence that another role owns
- `docs/roadmaps/dashboard-modernization.md`, `docs/follow-ups.md`
- `dashboard/e2e/`, the .NET projects, and product code under `dashboard/src` (except the removal named in group 6)

## Decisions every specialist needs

- The user is away. The PM approved the plan in the user's place; the limits are the user's: no product code change, a test that cannot move without one stays and goes on a list, and nothing is pushed.
- No assertion is weakened. A test is removed only through the duplicate list of `inventory.md`, which names the test that still covers the behavior. In doubt, the test stays.
- The mutation spot check of design decision 6 edits product code only for a moment; the code is restored before the handoff, and `git diff` over the product files must be empty (until group 6).
- No visible checks: nothing in this change opens a window or a browser on the desktop. The browser suites run headless through Playwright's own server on port 47942.
- The unit tests run with `npm test --prefix dashboard`. A test that fails now and then is reported, not retried until green. Four such tests are known and listed in `docs/follow-ups.md`.
