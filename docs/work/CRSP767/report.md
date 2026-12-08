# CRSP767 rerun 2 report (RELEASE-131), 08 Dec, times Europe/Lisbon (= UTC)

Status: **READY**. Merged with CRSP753-ui-sync 1e03ca3e, spec changes committed as spec files, gate 5 PASS on head 1a47d465 (pushed with all hooks). Nothing left for the owner from this run.

## Rerun 2 timeline
- 15:15 Started from rerun2.md. Tools: Node 24.23.0, pnpm install, gitleaks 8.30.1, golangci-lint v2.15.0 (go1.27.4) in ~/bin, docs scripts.
- 15:18 Merged origin/CRSP753-ui-sync 1e03ca3e (2c6c4397): D429 guard (`.ds-page-header__live` not an action) and D395 specs. Conflicts: CHANGES.md (753 keeps C34; this branch's entries renumbered C35 Card-lines words, C36 Card lines, C37 Pane bare; the report's older C34/C35/C36 names now read C35/C36/C37), review-visuals regenerated.
- 15:23 Spec patch 14fc43c2 re-applied as spec files (22baefec). Two conflicts with 753's spec edits: `machines-panes.spec.ts` (753 checked the Machines search behind the phone Filters button; this branch's Machines list has no search, so the test checks the System chips at 700 px and up and the Filters button below), `pool-machines.spec.ts` (kept 753's comment). Prettier on all touched specs.
- 15:20 bin/crsp built (`go tool task build`).
- 15:24 Push of the merge alone refused by the e2e check (753's specs in the merge), as expected; specs committed on top and gate run on the head.
- 15:24–15:31 Gate 4 (origin/main, --no-publish): unit FAIL, 1 of 5188: `images` TestSupervisorRestartsARunnerOnlyWhenIdle, "runner not started again". The package has no diff against main, so it fails on a clean base too; here it failed 5 of 10 runs alone. Cause: the runner ended for a restart is an orphan zombie until the cloud box's PID 1 reaps it, and `kill -0` counts a zombie as alive, so the supervisor never starts the runner again. Fixed here (owner: do not block): `pool-supervisor.sh` `session_alive` counts a zombie as gone. 20 of 20 pass alone, `images` package green.

- 15:33–15:45 Gate 5 (origin/main, --no-publish, head 1a47d465): every step PASS: setup, secret-scan, change-notes, guards, lint, typecheck, lint-windows, lint-web; unit 5188 passed, 0 failed, 10 skipped; e2e whole suite 635 passed, 1 skipped, 0 failed (9.3 min). The 28 base failures and the 4 D429 primaries of gate 3 are gone with CRSP753's guard and spec changes.
- 15:46 Pushed f7263eec..1a47d465 with all hooks (pre-push e2e check read the gate result). Last commit removes docs/work; the report is the PR body.

## Decisions taken without the owner (rerun 2)
- Machines list spec at phone width: checks the Filters button, not a search (this branch's Machines list has no search, brief item 4).
- `images` supervisor zombie fix landed on this branch although the package is not this branch's (rerun2 step 4). It is a real fix too: a container whose PID 1 reaps late would hold a restarted runner down.

---
# CRSP767 follow-up report (RELEASE-131), 08 Dec, times Europe/Lisbon (= UTC)

Status: **NOT READY**. Follow-up items 1 and 3 are built; the code is pushed (d2f4ec60). The spec commit (local 114297a7, the patch 14fc43c2 as spec files) cannot be pushed: the pre-push e2e check needs a passing gate for the exact head, and the gate fails on 28 cases that also fail on the CRSP753-ui-sync base build plus the 4 D429 "no primary" cases whose guard fix belongs to CRSP753 rerun 4 (not landed at 15:03; CRSP753-ui-sync still 1e20e47d, report only). No new failure is this branch's own.

### What unblocks it
1. CRSP753 rerun 4 lands the D429 change in `e2e/tests/web-console/ux-guards.ts` (the live mark is not an action) and the base failures below are fixed there or on CRSP744-integration.
2. The next run: merge origin/CRSP753-ui-sync, rebuild, `branch_gate.py --e2e-only`, push the spec commit (re-apply 14fc43c2 plus a prettier pass on `machines-panes.spec.ts` if the local commit is gone with this container).

### Gate 3 (14:40–14:51, head 35e5ff15, same tree as pushed d2f4ec60 plus specs): 32 failed, 1244 passed
- Same on the base build (CRSP753-ui-sync binary and specs), 28: look parity on 12 themes (caret colour); queue rows ×3 (two regions named "Queue, in start order", strict mode); pool-jobs History at 360 and 393 px ×4; `[touch]` on /runs, /runs/history, /repositories, /repositories/history, /runs/checks/:sha, /pool/machines, /pool/runners; `[primary]` on /runs/history, /pool/shared, /analytics/savings.
- D429 (owner: the live mark is not an action; guard change owned by CRSP753), 4: `[primary]` on /, /overview, /pool/machines/defaults, /settings/:key.
- Fixed on this branch since gate 2: `[textOverText]` on / and /overview (state rows now share one state column), `[pane]` on /pool/shared (table in a bare pane).

## Follow-up plan (followup.md, owner 08 Dec 13:35 "do not block agents")
1. Overview addendum 10:14 items 1-7: inline fact rows, count lines, state-column rows, machine blocks, run titles.
2. "No primary" checks: owner D429, the live mark is not an action; the guard change comes from CRSP753 rerun 4 (merge origin/CRSP753-ui-sync when it moves; ux-guards.ts not edited here).
3. Spec patch 14fc43c2 committed as real spec files; gate by the cloud recipe.

## Follow-up timeline
- 13:27 Started. CRSP753-ui-sync still at 03582d0d (no guard change yet). Found PR #927 body is the literal text `@/tmp/claude-0/body.md` (first run's body file was not read); rewrite it at the end.
- 13:30 Setup done (Node 24.23.0, pnpm install, gitleaks, golangci-lint v2.15.0, docs scripts). Report pushed (a7208528).
- 13:31 Controller agent (Sonnet, medium) launched for Runs now row data: `workflow_name` and `run_number` on RunSummary (contract first, P5-style `run_meta.run_number` migration, webhook/REST ingest, tests). Its worktree started from an old main commit; told it to rebase onto this branch and use migration 00060.
- 13:35 Overview cards pushed (a4eaec61): new shared part component 138 Card lines (`CountLine`, `QuietLine`, `InlineFacts`, `StateLines`, `UnitBlocks`, CSS tokens only, unit test), CHANGES C35; the overview uses it on all six cards instead of FactGrid small-caps stacks and bullet lists; one block per machine with slots right-aligned and whole-percent meters; live mark with seconds (`clockSeconds`). Design scans 250 pass, docs_check 0/0.
- 13:38 Spec patch 14fc43c2 applied unchanged and committed as spec files (d7181814). From here every push needs the e2e gate record.
- 13:42 web-console spec 4.2 and change note (eaaaa94a). CRSP753-ui-sync moved to 1e20e47d (report only, rerun 4 started; no guard change yet).
- 14:00 Controller agent READY (cherry-picked as 5332fb96): RunSummary and RunItem carry optional `workflow_name` and `run_number`; migration 00060 adds `run_meta.run_number`; workflow_run webhook and REST runs list feed it; GetRun now always reads run_meta (one extra query). go test -race (store, api, github, fake) pass, golangci-lint 0 issues. One flake seen once by the agent (`TestRepositoryRunsOnChangeAndActionsSettings`, 404 in a parallel run, passes alone). The agent tried one stop-by-name of a stale `go test`; the session refused it (no process was stopped).
- 14:01 Console run words (e251ded1): `RunDef.number` is the GitHub run number or undefined; `runLabel`, `runWord`, the run crumbs and the Runs table cell never show the run id; a run without its own title names its workflow once. run-page fixture gains `run_number: 100` (non-spec file). Typecheck clean; @crsp/ui 1329 pass; console 1762 of 1763 pass (wizards add-machine and JobsHistory focus each failed once under full-suite load, pass alone; not touched here).
- 14:02 Overview shots (a58e0921) in `docs/work/CRSP767/shots/console-overview-followup-*.png`. Gate started (branch_gate.py, base origin/CRSP744-integration, --no-publish).
- 14:08 Full gate stopped (it would pass its time limit); it had shown `TestListAndDetailQueryCountsDoNotGrowWithOpenWork` red (queued job detail 15 queries, limit 14) from the agent's GetRun change. Fixed (83ef12cf): a job carries its run number from the run_meta join it already reads, and GetRun reads run_meta only when the run has no jobs. Go tests and lint green.
- 14:10–14:25 Gate 2 (e2e only): 34 failed. Base build run: 28 of them fail there too. 6 new: 2 text-over-text on the overview, 1 pane on Shared services, and the 4 D429 primaries.
- 14:35 Fixed (35e5ff15): StateLines rows are a subgrid, so the state column is as wide as the longest state word; Shared services table inside `Pane bare` (no drawn title, keeps its name). CHANGES C36.
- 14:40–14:51 Gate 3: 32 failed = 28 base + 4 D429. Nothing else.
- 14:52 CRSP753-ui-sync still 1e20e47d: no guard change to merge.
- 14:55–15:03 Push refused by the e2e check (spec commit, gate not pass), as expected. Moved the spec commit to the tip (same tree) and pushed everything below it with all hooks (d2f4ec60). A prettier fix on `machines-panes.spec.ts` was folded into the local spec commit.

## Decisions taken without the owner (owner: do not block)
- Inline fact rows: the prototype draws them with app CSS (`p-ov-*` in proto.css); the console may not, so they became a shared part (component 138) in next-version with C35. Recommended over widening FactGrid, whose small-caps stack is right for a thing's own page.
- Runs now row when a part is unknown: the part is left out (`title · CI · repo` without a number), never the run id or the file path.
- The run number is a new stored field (`run_meta.run_number`, migration 00060), not derived: GitHub gives it on the webhook and the REST runs list; runs seen before this change show the workflow alone until their next event.
- Shared services table: `Pane bare` (new prop, C36) rather than a drawn pane title, because the review build shows no title there and the pane guard needs a named region.
- Push order: pushed the code without the spec commit rather than holding all work local. The spec commit is the last one and stays local until the gate passes (never `--no-verify`).

## Left for the owner
- Nothing to decide. The spec commit waits on CRSP753's D429 guard change and the 28 base e2e failures.
- Phone width: in the overview card footers the "Fix 1 repository" link wraps before "Open Repositories" (was so before this branch). Not changed here.

---
# First run report (kept for history)

# CRSP767 report (RELEASE-131): console screens match the review build

Status: **NOT READY**. All seven brief items are built. Typecheck, lint and unit tests are green. 4 e2e guard checks fail only on this branch, and their fix needs an owner decision (see Owner questions).

Branch `CRSP767-screens-parity`, based on `origin/CRSP753-ui-sync` (merged again at 03582d0d). Draft PR #927 to `CRSP744-integration`. Times are Europe/Lisbon (UTC today).

## Timeline
- 09:10 Branch created, report written, setup done. 09:13 draft PR #927 opened.
- 09:15 Prototype started from `origin/LOOK145-review-1207`. Three agents split by file ownership: A (header and overview), B (Machines, Pool configuration, Settings moves), C (Runners, Shared services).
- 09:44 Merged origin/CRSP753-ui-sync (a595f03d), A and C. 10:00 B merged and pushed. 10:06 docs written.
- 10:10–10:40 Built the binary and ran the full e2e suite. First run: 90 failed, 1406 passed. 31 of those failures are new against the base build.
- 10:45–11:20 A fix agent fixed 27 of the 31. 11:25 merged origin/CRSP753-ui-sync (03582d0d). CHANGES renumbered to C34, chip contrast taken from CRSP753 (D397).
- 11:33 Final checks run and report written.

## What changed, by brief item
1. **Header**: brand, Commands (Ctrl+K), the version link to Settings > Updates, and the user menu. The user menu stays because it holds Sign out and the GitHub sign-in state; the prototype has no sign-in. Where each removed signal went:
   - `0 of N runners ready` / `See why`: no single home in the prototype. The overview's Runners pane (failed runners, not taking jobs), Warnings and errors, and the Machines `need a look` count carry it. The "N of M ready" count itself is shown nowhere now (listed as dropped).
   - Live updates line: now the live mark on the CRSP overview title line. The "Live updates paused" banner is unchanged.
   - Version and update state: the version link stays. The update-ready and update-failed banners stay in the banner slot. The "Updating to vX" header line is dropped; the prototype has no such line.
   - `Needs you N`: now the overview title fact `N need you` and the Warnings and errors pane count, both linking to Doctor.
2. **Command line**: the shell no longer passes `commands` to the frame, so the `❯ crsp Setup > Machines` line is not drawn. `LIVE_LIMIT = 100` replaces `limit: 200` on the live runs and jobs lists. Main later got CRSP759; its Shell change is the same and arrives through the base merge.
3. **CRSP overview**: one title line (`CRSP  N runs active · N jobs active · N machines online · N need you  ● live HH:MM:SS`) and no lead. Six panes, each with its count in the title, drawn as overview205: repositories bar, runs and jobs with sparks and meters, one row per machine with whole-percent CPU, Memory and Disk meters, runners bar with failed and not-taking-jobs rows, and Warnings and errors grouped by problem kind (`N errors, N warnings, worst first.`, Open Doctor).
4. **Machines**:
   - Title line with counts and the live mark. Tabs List / Default settings / Issues N, at `/pool/machines`, `/pool/machines/defaults` and `/pool/machines/issues`.
   - List: System chips, Size and Type selects, a count, and the prototype's columns. No row tick. The bar holds only Agent installers and Add a machine.
   - Default settings: CPU budget, Memory budget, Keep free on disk, Clean the workspace. Apply to all machines asks first in a dialog when machines differ.
   - Issues: the Doctor's machine and runner findings with their fixes; Run checks again is the primary.
   - **New controller field**: `PoolSettings.disk_floor_gib` (0–2000, 0 = no default; a PUT that omits it keeps the stored value). Contract first in `packages/contract/openapi.yaml`, generated Go and TS regenerated, handler in `settings/pool.go` and `handlers_pool.go`, test `TestPoolSettingsDiskFloorDefault`.
5. **Runners**:
   - Title line with counts and the live mark. Tabs List / Issues N (`/pool/runners/issues`).
   - List: State chips and a Machine select, and the prototype's columns. No stat cards, banner, row tick or Pause/Resume/Remove bar.
   - Issues tab: the row fixes Start, Register again, Clean up now, Remove, Delete registration, Replace and Full error, with Open Doctor as the primary.
   - The runner page keeps Start, Register again, Clean up now, Pause, Drain and Remove. The bulk Pause/Resume/Remove has no list entry now. "By machine" stays as a More section at the end of the List tab.
6. **Shared services**:
   - Title and lead, then the table with no pane title, sortable Service and State, and the rows GitHub App, Images and Cloud connectors.
   - The Image registry row is gone. `/pool/shared/registry` redirects to `/pool/shared/images`. The registry's sub-addresses (budgets, mirror, image, replace) stay until the CRSP768 Images port.
   - Images "Now" folds in the registry and cache facts. GitHub App "Now" names the owners and when the webhook last delivered.
7. **Pool configuration**:
   - First pane `Pool 4`: Pool name with Rename, Public repositories, Job timeout, Queue order, each showing its default and "Same as default". Then Mode and My machines.
   - "Not built yet" stays only on Only AWS, Only GitHub runners and Mix, which are really not built.
   - Settings: the Pool group (Memory, CPU, Public repositories), Job timeout and Queue order are removed. `/settings/memory` and `/settings/cpu` redirect to `/pool/machines/defaults`; `/settings/public`, `/settings/timeout` and `/settings/order` redirect to `/pool/configuration`. The other Settings rows are unchanged.

Shared part (packages/ui), fixes found by the checks:
- The page header live mark's accessible name now starts with its visible word and time (axe label-content-name-mismatch).
- A `fold="lines"` table's phone name cell carries the full name as hover text, so the cutText guard accepts a cut name.
- Selected chip contrast: CRSP753's D397 fix is kept.

Words: content.md sections "CRSP767 header and overview words", "CRSP767 Machines and Pool configuration words" and "CRSP767 Runners and Shared services words". Row action words gain Apply to all machines and Full error. CHANGES C34.
Docs: web-console spec 4.0 and 4.2 updated, new 4.3b. Change notes `features/web-console/changes/CRSP767.md` and `features/machines/changes/CRSP767.md`. docs_check --strict: 0 errors, 0 warnings.

## Checks (11:20–11:33, after the last base merge)
- `pnpm -r typecheck` clean. Console lint clean.
- Console vitest: 173 files, 1763 pass. @crsp/ui: 131 files, 1325 pass. Design scans `scripts/design`: 250 pass.
- Go: settings and api pass under -race for the pool tests. golangci-lint v2.15.0 reports 0 issues on the touched packages.
  - One full api run failed `TestRepositoryListShowsStoredRowsWhileGitHubRefreshes`, a timing test this branch does not touch. It passes 10 of 10 alone here and on the base, and a second full `go test -race` of the api package passed.
- E2e, run against the built `bin/crsp` with the local Chromium:
  - Full suite before the fixes: 1406 passed, 90 failed, 31 of them new against the base build.
  - After the fixes and the base merge, the touched spec files: 753 passed, 17 failed.
    - 4 are new on this branch: `[primary]` on `/`, `/overview`, `/pool/machines/defaults` and `/settings/:key` (= `/settings/memory`, which redirects to defaults).
    - The other 13 also fail on the base build 03582d0d: touch targets of phone-card links (CRSP753's open owner question) and the old base failures.
- Spec files are not committed. The full diff is in the PR body; it changes 14 files.

## Deleted or rewritten tests, with reason
- Console unit tests:
  - Header status, runners-ready and update-line tests (the header no longer shows them).
  - Runners: filter by system, kind and isolation; select all; bulk bar; four tiles (all removed by the brief). The row fixes moved to `/pool/runners/issues` tests.
  - Machines: search, ticked Pause, controller Remove (removed).
  - Settings: Memory and CPU save, Queue order radio (moved to Machines > Default settings and Pool configuration, tested there).
  - Registry page tests (the page is no longer reachable; it redirects to Images).
- E2e:
  - ux-runners-table: stat tiles deleted. Row Remove rewritten to the Issues tab.
  - flows-machines: bulk Remove rewritten to Remove on the Issues tab.
  - runners-images-doctor: Select all rewritten to "no tick, State chips, Type column".
  - registry: the three registry-page tests are removed. The registry address now checks the Images page.
  - keyboard: the Machines search starts moved to the Repositories search.
  - ux-caret: the Machines search moved to the Repositories search.
  - settings-save-bar, settings-no-dead-bar, console-review, design-layout: point at `/settings/sign-in` and Pool configuration.
  - runners-table-layout: the State-cell reason checks are dropped.
  - pool-machines: the needs-a-look reason is not on the list in the prototype; exact region names.

## API gaps (the prototype shows it, the API does not have it)
- Runners: per-runner CPU and Memory (shown as `no data`). Jobs today is the machine's 24 h count. The Type tag is the isolation word, not "Docker containers".
- Machines: Clean the workspace has no controller setting (read-only, "Not built yet"). Size and Type filters are derived from facts and backends.
- GitHub App: the webhook answer time in ms (the last delivery time is shown instead).
- Overview: per-finding kind words (problem, GitHub only, crsp only, left over) are not in the API; the console shows error or warning.
- Pool configuration: the defaults (crsp-home, 30 minutes, Fair share) are the controller's. The prototype demo shows 360 minutes and Oldest first.

## Parity
- Screenshots of the prototype and the console at 1300, 393 and 360 px are in `docs/work/CRSP767/shots/` (48 files; kept in branch history after the last commit removes docs/work).
- Screens: overview, machines-list, machines-defaults, machines-issues, pool-configuration, runners-list, runners-issues, shared.
- Same: title lines, tabs, filter rows, table columns, pane titles with counts, action bars and row fixes, as listed per screen in the PR body.
- Different: demo data against mock data. The console's frame shows a one-step crumb on the overview. Machines Issues rows are the Doctor's own FindingRow (Fix it / I'll do it myself), not one red button. The API gaps above.

## Owner questions
1. The `[primary]` guard counts the page header's live mark (a button) and a message's dismiss `×` as actions. So the overview and Machines > Default settings, which have no primary in the prototype, fail "no primary button although the screen has actions".
   - Option a: exclude `.ds-page-header__live` and `.ds-message__dismiss` from `hasActions` in `e2e/tests/web-console/ux-guards.ts`.
   - Option b: name a primary for each page, for example Open Doctor on the overview.
   - Not changed here. An agent's edit of the guard was refused by the session's permission check, and the guard is the enforcement kit, so it needs the owner's word.
2. Header: the user menu (Sign out, GitHub sign-in state) stays next to the version link. Keep it there?
3. The "N of M runners ready" count from the old header has no place in the prototype. Drop it, or add it to the overview Runners pane?
