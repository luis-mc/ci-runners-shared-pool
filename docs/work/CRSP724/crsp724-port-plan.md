# CRSP724 phase 1: port plan, prototype UI as-is into the console (research, read-only)

Written 07 Dec 2026, 11:05 Europe/Lisbon. Sources read:
- Prototype: `scratchpad/rev1204` (branch LOOK145-prototype-review at `75140f19` + uncommitted LOOK211/LOOK212 work; LOOK212
  finished, files stable). App `apps/ci-run-prototype/src`, shared UI `packages/ui/src`. Audit `scratchpad/look208-audit.md`.
- Main: `scratchpad/mainwt` is detached at `b3691fd5` (v0.1.73), **one commit behind** `d0e7901` (RELEASE-128, v0.1.74).
  Every main fact below was read from `d0e7901` (`git archive d0e7901` into `scratchpad/crsp724-e2e/`, contract
  into `scratchpad/crsp724-openapi.yaml`). RELEASE-128 adds pause/remove (CRSP712), needs rescan (CRSP709), one breadcrumb
  (CRSP715, `FrameCrumb`), reload after update (CRSP723, `useNewBuild`).
- Merge base of prototype and main: `3f750d9d` (RELEASE-101). Main has 48 commits since, the prototype 69.

Key structural facts:
- The prototype app is **not on main** (main `apps/` = controller, controller-console, web). Porting = copying its page
  code into `apps/controller-console`.
- Since the merge base the prototype changed `packages/ui` by only ~2,250 real lines (whitespace-insensitive): 7 new
  parts, 9 edited parts, +656 lines of `components.css`, +7 lines of tokens. Most of the big "only in rev1204" layout folders
  (classic, greenhouse, ledger, poolmap, pulse, tree, per-layout screens) are things **main deleted** since the base,
  not prototype work. So the ui port is a small forward patch onto main's `packages/ui`, not a tree swap.
- Main already holds an earlier port of prototype parts (RELEASE-115/118, LOOK147/149, design system v5): components
  109 to 128 (RowList, TrendBars, RangeControl, Breadcrumbs, InlineConfirm, ProblemRow, FoldedChecks, PaneColumns,
  Freshness, Jobs/StateWord/JobRow/RunBlock, HeaderParts, StepList, MarkdownLite, LogViewer, ManualSteps, TrendRow,
  QuestionPanes, StatusRow, MeterRow). Several of those are the **old** run/job parts the new prototype retired.
- The prototype's data seam is clean after LOOK212: `model.ts` (records, `runAt`/`jobAt`/`stepAt`, list filters),
  `states.ts` (only state map), `words.ts`, `links.tsx` (all paths), `facts.tsx` (`runFacts`/`jobFacts`). `model.ts`
  depends on `data.ts`/`runlists10.ts`/`fleet.ts` for demo records. That is where the console adapter goes.

---

## 1. Shared component list ("list them first")

Legend: **Main** = status in main `packages/ui` at d0e7901. Action: ADD (copy from prototype), MERGE (hand-merge the
prototype's edit into main's newer file), KEEP (use main's as-is), RETIRE-USE (stop using on CRSP/Pool/Setup; code stays
while Analytics/Settings still import it).

### 1a. Parts in `packages/ui` (shared, data in, words in)

| # | Part | What it is | Prototype source | Main | Port action |
|---|------|------------|------------------|------|-------------|
| 1 | `RowTimeline`, `lanesToGroups`, `TLGroup`/`TLItem` | The one timeline: rows on a clock, wait segment, forecast, now line, line opens a detail or picks | `packages/ui/src/components/RowTimeline.tsx` (354) | missing | ADD; becomes the only timeline (owner). DS: new component, supersedes 50 Waterfall and 77 Slot timeline |
| 2 | `JobLog`, `JobLogIcon`, `JobLogStepData` | Job log as GitHub shows it: step rows, groups, anchors, search/hits, timestamps, Follow, Expand all | `components/JobLog.tsx` (548) | missing (main has `LogViewer` 123, the older runs7 viewer) | ADD + extend: a lazy step-lines hook (`onOpenStep`, `loading`) because the API serves one step's lines per call. Replaces LogViewer on run/job pages |
| 3 | `FilterBar`, `useQueryFilters`, `FilterDef` | Compact one-row filters (select or chips) bound to the query string | `components/FilterBar.tsx` (163) | missing | ADD; fix the raw `<select>` to `SelectField` compact (raw-inputs scan) |
| 4 | `ExpandAll`, `useFold` | Expand all / Collapse all control for folds | `components/ExpandAll.tsx` (63) | missing | ADD |
| 5 | `SettingRow`, `SettingRows` | A setting with the pool default and "Use the default" (runner, machine, repo pages) | `components/SettingRow.tsx` (46) | missing (console has app-level `settings/settingRows.tsx`) | ADD; console `settingRows.tsx` keeps its Settings use |
| 6 | `PercentMeter` | Percentage with inline 5-cell bar (Machines table cells, overview) | `components/PercentMeter.tsx` (27) | missing | ADD (replaces app `bars11.Bar`) |
| 7 | `RowDetail` | Layout of the detail under a table row (facts then timeline) | `components/RowDetail.tsx` (8) | missing | ADD |
| 8 | `TrendBars` | 32-bar trend | `components/TrendBars.tsx` | same algorithm exists as component 110 (`BAR_COUNT` vs `TREND_BARS`) | KEEP main's; export `TREND_BARS` alias if the copied pages import it |
| 9 | `Status` `iconOnly` | Glyph-only status with word as label/tooltip | `components/Status.tsx` (+19) | different | MERGE |
| 10 | `Table` `found`, `wrap`, free-text wrap | Fourth row state (search hit), wrapping free-text cells | `components/Table.tsx` (+16) | different (main added its own `HScroll` for one-line tables, CRSP710) | MERGE by hand, keep main's HScroll placement |
| 11 | `FactGrid` `dense` | Compact facts strip | `components/FactGrid.tsx` | different (no `dense`) | MERGE |
| 12 | `CardGrid` `columns={2|3|'split'}` | Equal columns / split main+side | `components/Card.tsx` | different (`1|4` only) | MERGE (replaces `p-two`, `p-three`, `jl-run` split) |
| 13 | `StatTile` unit spacing, `StatReadout` | Tile row as Radar readout | `components/StatTile.tsx` | different | MERGE |
| 14 | `TopMenu` `AreaLink`/`areaHere` | Area current at any of its pages (Pool lands on Repositories but Runs/Jobs are Pool) | `components/Shell.tsx` (+61) | different (main changed Shell for FrameCrumb) | MERGE |
| 15 | Radar and Prompt `Frame` | 2-line tweaks each | `layouts/radar/Frame.tsx`, `layouts/prompt/Frame.tsx` | different (main changed both for one breadcrumb) | MERGE |
| 16 | Type scale tokens | `--ds-size-row`, `--ds-size-code`, `--ds-size-caption`, `--ds-row-block` | `tokens.css` (+7) | missing | ADD |
| 17 | `components.css` | Styles of 1 to 16 (`ds-mrt`/timeline, `ds-job-log`, `ds-filterbar`, row states open/found, detail frame) | `components.css` (+656) | different | MERGE (append prototype blocks; resolve `.ds-table__expanded` selection-bleed fix) |
| 18 | `HeaderNeedsCount`, `HeaderUpdate`, `ServiceBanner` | Header needs count, update line, service banner | prototype app `ui6.tsx` | same concept exists (120) | KEEP main's |
| 19 | `ProblemRow` | A Doctor problem with its fix | prototype app `doctor6.ProblemRow` | exists (114) | KEEP main's (overview "Warnings and errors", repo/machine/runner problems) |
| 20 | `Freshness` | Live dot + last change, by runner/GitHub | prototype app `parts.Freshness` | exists (118) | KEEP main's |
| 21 | `RowList` | Rows that open a page | prototype app `ui6.RowList` | exists (109) | KEEP main's |
| 22 | `StatusRow`/`StatusRows` | Setup status row (replaces `p-row`) | prototype app `p-row` markup in setup6/setup8 | exists (127) | KEEP main's |
| 23 | `MeterRow` | Up to 3 meters side by side (replaces `p-meters`) | prototype app `p-meters` | exists (128) | KEEP main's |
| 24 | `Breadcrumbs` / `FrameCrumb` / `PlaceTrail` | The frame's one trail (CRSP715) | prototype `crumbs207.tsx` + `CrumbContext` | exists (112 + FrameCrumb) | KEEP main's mechanism; the copied `usePageCrumbs` feeds the console shell's `place` |
| 25 | Already shared, same in both | Page, PageHeader, Pane, Card, ActionBar, Button, LinkButton, ExternalButton, TextLink, Message, Meter, SegMeter, Spark, StatGrid, Tabs, Segmented, Chips, ChoiceChips, ChoiceField, CheckRow, NumberField, SelectField, SearchBar, OrderList, Disclosure, Empty/Loading/Failed, DateTime/formatDuration/formatTime, Header, TopMenu/TopMenuButton, LiveMark/LiveText, StateStrip, SummaryLine, NeedsYou | `packages/ui` | same | KEEP |
| 26 | Retired for CRSP/Pool/Setup | `Waterfall` (50), slot `Timeline`/`TimelineLanes` (77), `JobGraph`, `LogViewer` (123), `StepList` (121), `StateWord`/`JobRow`/`JobList`/`RunBlock` (119) | — | exist | RETIRE-USE. Code stays: `Insights.tsx` (Analytics) uses slot Timeline + JobList, `Updates.tsx` uses StepList. Mark "superseded" in next-version |

Count (ui): **7 missing** (1 to 7, plus token scale = 8 counting #16), **9 different** (9 to 15, 17, TrendBars same-but-renamed counted as same), **~35 same** (18 to 25), 6 retired-for-these-screens.

### 1b. App-level shared modules (console, one module per concept; copied from the prototype)

These are reusable across the CRSP/Pool/Setup pages but carry app words/paths, so they live in the console app
(proposed folder `apps/controller-console/src/screens/crsp/common/`):

| Module | Concept | Prototype source | Console today | Action |
|---|---|---|---|---|
| `model/` (adapter) | One run/job/step model: `RunView`, `JobView`, `StepView`, `JobItem`, list filters | `model.ts` (+ demo `data.ts`, `scenario.ts`, `runlists10.ts`, `fleet.ts`, `ia11.ts`) | `screens/jobs/api.ts` hooks, `now/nowData.ts`, `live/store.ts` | NEW adapter: same exported names/types as `model.ts`, built from API + SSE (section 3) |
| `states.ts` | The only state to {kind, word} map | `states.ts` | `jobs/words.ts`, `now/nowWords.ts`, `pool/poolWords.ts` (several maps) | COPY; map API `state`/`result`/`overall_state` into its keys in the adapter |
| `words.ts` | Fixed words (Result, Queue wait, On GitHub ...), `runLabel`, `refOf` | `words.ts` | spread over `*Words.ts` | COPY |
| `links.tsx` | All paths + `RunLink`, `JobLink`, `RunnerLink`, `MachineLink`, `RepoLink` (repo link = Runs filtered by repo) | `links.tsx` | `pool/paths.ts`, `areas/setup.ts` | COPY; runner path by id (see 2c) |
| `facts.tsx` | `runFacts(run, page|row)`, `jobFacts(job, page|row|line)` | `facts.tsx` | `jobs/runWords.ts`, `RunPanes` | COPY; drop facts with no data (gap list) |
| `crumbs.tsx` | `RunLead`, `JobStepper`, `runCrumbs`, `jobCrumbs`, `usePageCrumbs` | `crumbs207.tsx` | shell `place` (CRSP715) | COPY, wire to shell place |
| `runsTimeline.tsx` | `RunsTimeline` (runs on one clock), `RunPicker` (to ui `Chips`), `waitEnd`, `onClock` | `runstimeline204.tsx` | `pool/SlotTimeline.tsx` | COPY; RunPicker raw `button.ds-chip` -> `Chips` |
| `jobTimeline.tsx` | `JobStepsTimeline`, `JobUsage`, `usageTitle` | `timeline207.tsx` | `jobs/JobResources.tsx` | COPY; `p-use207` -> CardGrid |
| `jobLog.tsx` | `JobLogViewer` adapter: API log -> `JobLogStepData[]`, `##[group]` parse, search | `joblog12.tsx` + `joblog12data.ts` (parse half only) | `jobs/JobLog.tsx` | COPY parse; replace fake `buildJobLog` with API lines |
| `actions.tsx` | `RunActions` (Cancel run, Force cancel after a hang, Re-run failed jobs, See it on GitHub), `JobActions`, `useAsk` | `screens.tsx` | `runs/runActions.ts`, `StopDialog`, `RerunDialog` | COPY look; call console `runActions.ts`; gate by role |
| `views.tsx` | `ViewSwitch` (List, Timeline, layout visual), `VisualBody` | `reporting11.tsx`, `visual.tsx` | `now/VisualPage.tsx`, `@crsp/ui/visuals` | COPY switch; body = console `VisualPage` data (`visualData.ts`) |
| `marks.tsx` | Last 10 results as dots | `reporting11.Marks` (`p-marks`) | — | Rebuild on `StateStrip` (no app CSS) |
| `machines.tsx` | `machineRows`, `RUNNER_STATE`, `runnerRows`, `HistoryTable`, `Recommendations`/`adviceFor` | `machines8.tsx`, `pool11.tsx` | `machines/Machines.tsx`, `runners/Runners.tsx`, `pool/machineHealth.ts` | COPY look; rows from `/machines`, `/runners` |
| `machinePanes.tsx` | `MachineFactsPane`, `DisksPane`, `StatsPane`, `JobsOverTimePane` | `machine7.tsx` | `pool/machine/*` | COPY look, console data |
| `problems.tsx` | `ProblemsPane`, `usePoolProblems` | `elements9.tsx` | `shell/RunnerProblems.tsx`, `doctor/*` | COPY look on ui `ProblemRow`, data `/doctor/findings` |

Not ported (prototype-only): Review bar (`rs-switch`), Research (`research/`), Examples/States (`states209.tsx`,
`/states`), demo clock and presets (`sim.tsx`, `demo.ts`, `?preset=`, `?t=`, `pause=1`), `?layout=` switcher (`look.ts`; the
console uses the saved look), `runs7.tsx` (dead, `/pool/runs7/*`), `pages5.tsx`, `history6.tsx`, `NowScreen`,
`MachineScreen`, the `p-demo` hint line, mock `store.ts` actions.

---

## 2. Screen map

### 2a. CRSP, Pool, Setup routes

`New` = no console page today. "Replaces" = console route that goes away (no redirects unless Q3 says so).

| Area | Prototype route (page) | Proto file | Replaces in console | Data it needs (endpoint -> contract type; live) |
|---|---|---|---|---|
| CRSP | `/overview` (+ `/` -> `/overview`) `OverviewScreen`: Warnings and errors, Runs now, Jobs now, Machines, Runners, Repositories | `overview205.tsx` | `/`, `/pool`, `/pool/now` (NowPage) | `/api/v1/overview` -> `Overview` (SSE `snapshot`, `job.*`, `machine.*`, `runner.*` via `useLiveSelect`); `/runs?state=` -> `RunPage`/`RunSummary`; `/jobs?state=` -> `JobPage`/`Job`; `/machines` -> `MachineList`; `/runners` -> `RunnerList`; `/doctor/findings`; repos `/github/repositories` -> `Repository` |
| Pool | `/repositories` (live) | `reporting11.RepositoriesLiveScreen` | new | repos list + per-repo running/waiting counts aggregated from `/runs?state=` and `/jobs?state=` (SSE refresh) |
| Pool | `/repositories/history` | `reporting11.RepositoriesHistoryScreen` | new | per-repo finished runs, pass rate, last 10 results: `/runs?result=&from=&to=` (one page, client aggregate) **gap: no per-repo activity API** |
| Pool | `/runs` (live, List view) | `reporting11.RunsLiveScreen` | Now page runs part | `/runs?state=queued|in_progress` -> `RunSummary`; row detail `/runs/{id}` -> `RunItem` (jobs, edges, eta); SSE `job.*` |
| Pool | `/runs?view=timeline` | `runstimeline204.RunsTimeline` | `/analytics/queue`? no (stays Analytics); Now timeline | `/jobs?state=` + `run_id` filter -> `Job` (queued_at, slot_at, started_at, completed_at) |
| Pool | `/runs?view=visual` (radar etc.) | `visual.tsx` + layout visual | `/pool/:visual` (VisualPage) | as `now/visualData.ts` today (`/overview`, `/machines`, `/jobs`, `/timeline`) |
| Pool | `/runs/history` | `reporting11.RunsHistoryScreen` | `/pool/history` (runs half) | `/runs?state=completed&from&to&repository_id&result&branch&cursor` -> `RunPage`; **gap: no `q`/workflow/actor filter** on `/runs` (filter client-side on the page) |
| Pool | `/runs/:id` run page: title, lead, failure note, Run facts, Timeline (jobs on one clock, picks a job), job log, Search all logs, actions | `screens.tsx RunScreen` | `/pool/now/runs/:runId` (RunPage) | `/runs/{id}` -> `RunItem`; `/runs/{id}/artifacts` -> `RunArtifactList`; `/jobs/{id}/log` -> `JobLog` per step; `/runs/{id}/cancel`, `/force-cancel`, `/rerun` (`RunRerunRequest`); SSE `job.*` for its jobs |
| Pool | `/jobs` (live, List/Timeline/visual) | `reporting11.JobsLiveScreen` | Now page jobs part | `/jobs?state=queued|waiting|in_progress` -> `Job` (wait_reason, wait_text, queue_position, queue_eta, runner, machine_id); SSE |
| Pool | `/jobs/history` | `reporting11.JobsHistoryScreen` | `/pool/history` (Finished jobs) | `/jobs?state=completed&...` -> `JobPage` (+ CSV export kept: `/exports/jobs`) |
| Pool | `/jobs/:id` job page: facts, usage, steps Timeline, log, actions, Prev/Next job stepper | `screens.tsx JobScreen` | `/pool/now/jobs/:id` (JobPage) | `/jobs/{id}` -> `JobDetail` (steps `StepItem` with started/completed, attempts, history); `/jobs/{id}/resources` -> `JobResources`; `/jobs/{id}/log`; `/jobs/{id}/rerun`; SSE |
| Setup | `/pool` -> `/pool/repositories` | `main.tsx` | `/setup` tabs (`SetupLayout`) | — |
| Setup | `/pool/repositories` list | `elements9.RepositoriesScreen` | `/setup/repositories` (RepositoriesList) | `/github/repositories` -> `Repository`; `/repository-plans`; `/github/app-health`; needs/problems |
| Setup | `/pool/repositories/add` | `setup6.AddRepoScreen` | `/setup/repositories/add` (wizard) | `/github/repositories`, `/repository-plans` + apply, `/runs-on-pr` |
| Setup | `/pool/repositories/:owner/:name` repo page | `setup6.RepoSetupScreen` + `setup8` panes | `/setup/repositories/:owner/:name` (RepositoryDetail) | `/repositories/{id}` (+ `/policy`, `/runs-on`, `/runs-on-change`, `/needs`, `/needs/scan` CRSP709, `/stuck-runs`, `/image-profile`, `/extra-packages`, `/trial`, `/webhook-mode`, `/debug-access`, `/workflow-checks`) |
| Setup | `/pool/configuration` Pool configuration: Mode, My machines, AWS, GitHub-hosted, Priority order, defaults | `pool11.PoolConfigScreen` | `/setup/pool` (SetupPool) | `/settings/pool`, `/settings/queue`, `/health-thresholds`, overflow (`settings/Overflow`, `setup/CloudOverflow`), `/runner-classes`, `/job-sizes`. **gap: Mode/AWS/budgets/priority order not built (prototype itself says mock)** |
| Setup | `/pool/configuration/sizes` | `setup6.SizesScreen` | `/setup/pool/sizes` (SizePage) | `/job-sizes`, `/size-labels`, `/runner-classes` |
| Setup | `/pool/machines` | `pool11.MachinesScreen` | `/pool/machines` (Pool tab) and the machine list inside `/setup/pool` | `/machines` -> `MachineList` (load, slots_used, worst_disk_used_pct); SSE `machine.load` |
| Setup | `/pool/machines/:id` machine page | `setup6.MachineSetupScreen` + `machine7` panes + `setup8.MachineActionsPane/MachineLimitsPane` | `/pool/machines/:machineId` (PoolMachineDetail) AND `/setup/pool/machines/:id` (MachineDetail): merged into one | `/machines/{id}`, `/health`, `/uptime`, `/job-stats`, `/slots`, `/timeline?machine_id`, `/drain`, `/resume`, `/restart`, `/docker-compact`, `/redetect`, settings/limits |
| Setup | `/pool/machines/add` (prototype also `/pool/configuration/machines/add`) | `setup6.AddMachineScreen` | `/setup/pool/machines/add` (wizard) | `/join-codes`, `/join-files`, `/install-command`, `/agent-installers` |
| Setup | `/pool/runners` | `pool11.RunnersScreen` | `/setup/pool/runners` (RunnersList) | `/runners` -> `RunnerList`; pause/resume/remove/register again (CRSP712) |
| Setup | `/pool/runners/:machine/:runner` runner page: Now (current job + log), Last 10 jobs, Setup, Recommendations | `runner12.RunnerPageScreen` | `/setup/pool/runners/:id` (RunnerPage) | `/runners/{id}`, `/runners/{id}/settings`, `/runners/{id}/job-stats`, `/jobs?runner=` (last 10), current job log `/jobs/{id}/log`, actions |

Screen count: **1 CRSP + 12 Pool views (8 routes) + 10 Setup routes = 23 screens/views, 19 routes.**

### 2b. Console routes kept, moved or retired

- Kept unchanged: `/sign-in`, `/setup` (first-run entry, `?wizard=1`; Go redirects there), `/update` (tray compact), `/tray/link`,
  `/notices`, Doctor, Analytics (incl. `/analytics/queue`), Settings, Help.
- Moved, page unchanged (route + links only): wizards under the new Setup prefix: `/pool/machines/:id/restart`,
  `/pool/machines/:id/ready`, `/pool/runners/add`, `/pool/repositories/change`, `/pool/repositories/turn-on`.
  Shared services (GitHub App, rename, Images, Registry and its sub-pages, Cloud) -> `/settings/shared/...` (prototype D306).
- Kept, no prototype page: Checks of a commit `/pool/now/checks/:sha` -> `/runs/checks/:sha` (or `/checks/:sha`).
- Retired: `NowPage`, `NowIdle`, `NowMachinesFold`, `HistoryPage`, `VisualPage` route, `PoolSection`, `PoolMachines`,
  `PoolMachineDetail`, `SetupLayout`/`SetupPool`/`SetupShared` tabs, `RunPage`/`JobPage`/`RunJobs`/`RunPanes` (after their
  kept features are re-homed, see 4c).

### 2c. Data gaps (prototype shows, controller does not provide)

| Where | Prototype shows | Gap | Proposal |
|---|---|---|---|
| Repositories live/history | per-repo running/waiting/finished counts, pass rate, last 10 result dots | no per-repo activity endpoint; `/runs` is per page | v1: aggregate client-side from one `/runs` page (limit 200) + SSE; later new API `GET /api/v1/repositories/activity` |
| Runs history filters | workflow, actor, event, free text | `/runs` has no `q`/workflow/actor | filter client-side on the loaded page; hide filters whose values are not on the page; new query params later |
| Run row (list) | Queue wait in all, Machines | `RunSummary` has counts, no jobs | show on row open (fetch `/runs/{id}`); leave out of the row |
| Run page | Search all logs (every job) | log API is per job, per step | fetch on demand for finished jobs (cap ~20 jobs, step by step); over the cap say "Search this job's log" (stub) |
| Job log | all steps' lines at once | `/jobs/{id}/log` returns one step's lines (+ `next_from`) | JobLog gets lazy step loading (ADD prop); failed/running step loads first |
| Job page usage | CPU now, Memory peak, **Disk written**, sparks | `JobResources` has samples + peaks; no disk written | show CPU/Memory; hide Disk written |
| Job facts | Machine load at start, Runner prepared (clean) | not in `Job`/`Runner` | hide |
| Job wait | waitWhy/waitText, queue position | `wait_reason`, `wait_text`, `queue_position`, `queue_eta` exist | map (no gap) |
| Steps | step times | `StepItem.started_at/completed_at` exist; absent while `steps_source` is GitHub-late | show "not reported yet" |
| Pool configuration | Mode (mine/AWS/GitHub/mix), AWS region/instances/budget, GitHub-hosted images/paid limit, Priority order | not built (prototype labels it mock) | Q4 |
| Pool defaults | CPU/Memory/free disk/clean policy defaults | partial: `/settings/pool`, `/health-thresholds`, machine policy | wire what exists; hide the rest |
| Machine/Runner Recommendations | `adviceFor` (demo) | no direct API; `/insights/findings` partly | show findings filtered to the machine/runner; else hide the pane |
| Runner address | `/pool/runners/:machine/:runner` (short names) | console keys runners by id (`r_...`) | plan uses `/pool/runners/:id` (stable over renames); same page |
| Overview Repositories counts | repos with/without work | as Repositories live | same aggregate |

---

## 3. Approach: prototype UI as-is + console logic

1. **Copy, don't rewrite.** Copy the prototype page modules into `apps/controller-console/src/screens/crsp/`
   (`overview/`, `pool/` = repositories, runs, jobs, run page, job page; `setup/` = repositories, configuration, machines,
   runners; `common/` = section 1b). Keep component names, layout, words and order exactly. Delete prototype-only parts as
   listed in 1b.
2. **Replace the demo model with an adapter that keeps the prototype's types.** `screens/crsp/common/model/` exports the
   same names as `model.ts` (`RunView`, `JobView`, `StepView`, `JobItem`, `runAt`/`jobAt` become hooks `useRunView(id)`,
   `useJobView(id)`, `useLiveRuns()`, `useFinishedRuns(filter)`, `useLiveJobs()`, `useFinishedJobs(filter)`,
   `useRepoActivity()`), built on the existing console hooks (`useLoad`, `useJobList`, `useRunList`, `useRun`,
   `useJobDetail`, `useMachines`, `useLiveSelect`, `useVersion`) so SSE refresh, dedupe, deadlines and CSRF stay as they
   are. The sim clock `t` (seconds of a scenario) becomes `useNow()` ms from `ClockProvider`; `clock(t)` -> `formatTime`,
   `dur` -> `formatDuration`. Each copied page changes only its imports and the `t` plumbing; the JSX stays.
3. **Async states.** The prototype never loads; every copied page gets one wrapper (`Loading`/`Failed`/`Empty`, ui 19)
   at the page level, so the JSX inside stays as-is. ux-guards check `loading/empty/failed/stress` on every route.
4. **Actions.** Prototype `store.ts` mutations (`removeRepo`, `setRunnerPhase`, `patch`, cancel/rerun `useAsk`) map to the
   console's real calls (`runs/runActions.ts`, runner pause/resume/remove/register-again from `runners/Runners.tsx`,
   machine actions from `machines/MachineActions.tsx`, repo plans from `repositories/plans.ts`). Buttons get
   `disabled` + reason from `session.can('admin')` (viewer).
5. **Shell.** Console `Shell.tsx` keeps its header, update line (CRSP723), runner problem banner, needs count; only the
   AREAS list and area pages change to the prototype menu: CRSP (`/overview`), Pool (Repositories `/repositories`, Runs
   `/runs`, Jobs `/jobs`), Setup (`/pool`: Repositories, Pool configuration, Machines, Runners), Doctor, Analytics, Settings,
   Help. `areaPages.ts`/`areas/*.ts` rewritten; `useFrameDrawsPages` already matches the prototype's `FRAME_DRAWS_PAGES`.
   The prototype's `CrumbContext`/`Breadcrumbs` is replaced by the console's one-breadcrumb `place` (CRSP715): the copied
   `usePageCrumbs` sets the shell place instead of drawing.
6. **CSS.** No `proto.css` in the console (no-app-CSS scan). Residual app classes on these screens and their ui target:
   `p-fold-line`/`p-plain`/`p-sub` -> `Text` tones; `p-empty` -> `Empty`; `p-errline` -> `Code` tone problem;
   `p-two`/`p-three`/`jl-run` -> `CardGrid columns`; `p-row*` -> `StatusRow`; `p-meters` -> `MeterRow`; `p-job*`/`p-run*`
   (parts.tsx) -> gone with JobRow; `p-fresh` -> `Freshness`; `p-ov-*` (overview Rows/Nums/OpenLinks/machine cards) ->
   `FactGrid dense`, `SummaryLine`, `RowList`, `PercentMeter`; `p-marks` -> `StateStrip`; `p-runpick*` -> `Chips`;
   `jl-results*` (run-wide search results) -> a results mode in `JobLog` or a `Table`; `p-detail207`/`p-use207` ->
   `RowDetail`/`CardGrid`; `p-lead207`/`p-step207` -> `PageHeader` lead + `Text`; `p-rowlist` -> `RowList`.
   Also: 84 hand `<Link className="ds-link">` -> `TextLink`/entity links; `<details>` -> `Disclosure`; raw `<select>` ->
   `SelectField`. The global proto.css overrides of `.ds-table*` and `.ds-pane__body` must be folded into ui or the console
   will not look like the prototype (audit 2.3).
7. **Layouts and themes.** Main registers 10 layouts (bulletin default, current/Terminal, gates, mission, neon, phosphor,
   pixel, prompt, radar, sheet). The prototype registry still has 16 (classic, greenhouse, ledger, poolmap, pulse, tree
   were deleted on main) and opens in **Radar** by default; the console default is **Bulletin** (CRSP558). Layout visuals:
   prototype `apps/ci-run-prototype/src/visuals/*` (app) vs main `@crsp/ui/visuals` (one per registered layout, fed by
   `visualData.ts`): use main's. Parity is judged in Radar + Bulletin (Q1).
8. **Cannot work as-is:** `?run=`/`?job=` legacy redirects, `?preset=`, `?t=`, `pause=1`, `/pool/runs7/*`, `/states`;
   `buildJobLog` fake logs; `metricsOf` fake metrics; `adviceFor` demo advice; `DEMO_REPOS`/`NEW_REPOS`; the Pool
   configuration Mode/AWS/GitHub panes (not built); `RunPicker`'s raw chips; the overview's hand-drawn machine cards.
9. Option not taken: a shared `packages/crsp-screens` used by both the prototype (demo adapter) and the console (API
   adapter) would make parity structural, but the prototype is not on main and the owner wants speed. The adapter
   seam above keeps that option open later.

---

## 4. What breaks

### 4a. Routes and deep links (largest risk)

- The meaning of `/pool` flips: today Now (reporting), after the port Setup. `/setup/*` tabs disappear (except `/setup`
  first run). `/pool/machines/:id` stays but becomes the merged machine page (same machine, more panes).
- Controller links (Go, non-test) that must change in the same branch:
  - `internal/notify/runs.go:60` `/pool/now/runs/%d` -> `/runs/%d` (notifications already sent keep the old link: Q3).
  - `cmd/crsp/notify_wiring.go:66,122,147` `/setup/machines/<id>` (already stale today) -> `/pool/machines/<id>`;
    `:85` `/pool/jobs` -> `/jobs`.
  - `internal/doctor/checks/capacity.go:74` `/setup/machines/add` -> `/pool/machines/add`; `repo.go:351`
    `/setup/repos/<repo>#needs` -> `/pool/repositories/<repo>#needs`; `runnerkind.go:10` `/pool/runners/add` (keep, now
    valid under Setup); `assign.go:71` `/jobs` (now valid: Jobs live).
  - `internal/tray/menu.go:35` `JobsPath = "/jobs"`: today Not found in the console (only mapped in Doctor's
    `serverLinks.ts`); after the port it opens Jobs live: a fix.
  - Go tests that assert those strings.
- Console: `screens/doctor/serverLinks.ts` OLD_TO_NEW and AREA_PAGE tables rewritten; `oldPaths.test.ts` guard updated;
  ~75 non-test console files name the changing paths (analytics, help, registry, images, dependencies, machines,
  runners, repositories, settings routes, shell attention/areas): all go through `links.tsx` constants.
- Help pages and `JobPathPicture` link into Now/History.

### 4b. Tests and guards

- **Playwright web-console**: 62 spec files; **48 spec/fixture files** reference a changing path (`/pool/now`,
  `/pool/history`, `/pool/machines`, `/setup/repositories`, `/setup/pool`, `/setup/shared`, `/analytics/queue`). Most
  likely to fail on route/word/DOM: `ux-run-page`, `ux-jobs-rows`, `pool-jobs`, `pool-timeline`, `pool-machines`,
  `machines-panes`, `jobs-doctor`, `ux-table-cells`, `ux-queue-rows`, `runners-table-layout`, `ux-runners-table`,
  `runner-keep-dependencies`, `runners-images-doctor`, `repositories-panes`, `repo-check-fix`, `flows-repos`,
  `flows-machines`, `pool-setup-row-links`, `pool-change-progress`, `repository-job-database`, `exports-stop`,
  `machine-restart-gate`, `ux-pool-size`, `deep-link`, `one-breadcrumb`, `a11y`, `keyboard`, `choice-align`,
  `console-review`, `help`, `terminal-scroll`, `ux-action-bar`, `ux-caret`, `ux-look`, `ux-look66`, `ux-term-help`,
  `ux-text-size`, `registry`, `pool-name`, `settings-save-bar`, `setup-cloud`, `analytics-layout`, `ux-routes`
  (reads `routes.ts`, which parses `App.tsx` + `screens/<area>/routes.tsx`: new route modules must follow its parse
  rules), plus `e2e/tests/design-layout.spec.ts` (non web-console). Fixtures (`fixtures.ts`, `jobs-doctor-fixtures.ts`,
  `review-fixtures.ts`, `run-page-fixture.ts`, `table-fit-fixtures.ts`) need `/runs/{id}/artifacts`, `/jobs/{id}/log`
  per step, `/jobs/{id}/resources` mocks.
- **Parity harness** (`scripts/design/parity/presets.ts`, `parity.spec.ts`, `dump-proto-data.mjs`) maps the prototype's
  `/pool/runs7` pages to `/pool/now`: rewrite `consolePath` and the page list for the new routes; its prototype ref is
  `073bf500`, must point at the LOOK212 snapshot.
- **Vitest (console)**: ~165 test files; ~100 name a changing path. Suites of retired screens (`now/*`, `history/*`,
  `pool/*`, `jobs/RunPage|JobPage|RunLayer|redirects|overview`, `setup/SetupTabs`, `shell/areaPages|place|setupLinks|
  oneBreadcrumb|truth`) are deleted or rewritten with them; `bundle-size.test.ts` (first JS budget 274,000 gzip bytes:
  every new page must be a `later()` chunk; the overview becomes the first page, keep it light).
- **packages/ui vitest**: `Look211.test.tsx`, `Density199.test.tsx`, `statReadout.test.tsx` come with the parts; main's
  `TableFit.test.ts`, `oneBreadcrumb.test.tsx`, `frame.test.tsx`, `layouts.test.tsx` must still pass after the merges.
- **Design-system enforcement kit** (`scripts/design/guards`): no-app-CSS scan (proto.css and `p-*`/`jl-*` classes),
  raw-controls and raw-inputs scans (raw `button.ds-chip`, raw `<select>`, hand `ds-button` anchors in `screens.tsx`),
  action-bar scan, native-scrollbars, contrast, DOM layout at 360/393/1300 (`dom-layout.ts`; the RowTimeline and JobLog
  rows at 360), wizard behaviour (wizards keep the console's wizard part; prototype Add repo/Add machine screens are
  not wizard-part based: Q6), `design-system-follow`/`freeze` tests (new parts must be in `next-version` with a CHANGES
  entry; **numbering collision**: the prototype's next-version doc numbers its new parts against an older list while main
  already uses 109 to 128; renumber as 129+).
- **ux-guards** (`ux-guards.ts`, `ux-measure-source.ts`): row action words, text sizes, states per route; one breadcrumb
  (`one-breadcrumb.spec.ts`, CRSP715). Words lint (`scripts/design/wordslint/words_lint.go`) on new words.
- Gitleaks: n/a (no secrets). Go embed/build: no change in mechanism (`scripts/ci/embed-web.mjs` embeds `dist`); the
  Go side changes only link strings + tests.

### 4c. Features that must keep working (parity with earlier releases)

Not on the prototype pages, today on the console's: Why it waits (`WhyItWaits`), annotations / What went wrong
(`RunPanes`), artifacts download, job timers (stop now, extend; run timer cancel-now), debug card/sessions
(`DebugCard`), follow-ups, re-run dialog choices (`RerunDialog`), Force cancel after a hang, Checks of a commit page,
History CSV export (`historyCsv.ts`), queue position/ETA, job card. Setup: pause/resume/remove runner + Register again
(CRSP712), needs rescan (CRSP709), runs-on PR, rollout, stuck runs rerun, image profile, extra packages, trial, webhook
mode, debug access, drain/resume/restart/docker compact/redetect/recovery/pool-size check, add runners plan, change pool,
turn on pool, rename pool. Shell: one breadcrumb (CRSP715), stale-chunk reload (CRSP723, `useNewBuild`), update banner,
runner problem banner, AutoDoctor, keyboard shortcuts/number keys, compact tray pages. Each WP lists the ones on its pages
and places them per Q2.

### 4d. Docs

`docs/features/web-console/spec.md` (routes, areas) + change note; `docs/design-system/next-version/components.md` and
`CHANGES.md` (new parts, retired-for-run/job notes, renumbering); guides that name `/setup/...` or Now. Generated docs are
not edited by hand.

---

## 5. Plan

Branch `CRSP724-integration` off `main` at `d0e7901` (RELEASE-128). Each package on its own branch
`CRSP72x-<slug>` off the integration branch, draft PR into it. No CI until the owner confirms the screens; then one
ready PR to main, one full CI run, merge on green (Q8). Local smoke per package: `pnpm -C packages/ui typecheck && test
<touched>`, `pnpm -C apps/controller-console typecheck && build`, vitest of touched suites, open each route of the package
in the dev console with mocked API (`testing/mock.tsx`) at 1300 and 393 px. Measure CPU/memory before each local build
(85% / 60% caps); at most 3 local agents.

ETAs from now (11:05 Lisbon), breakdown setup + work + checks.

| Step | Package | Files (owner of) | ETA |
|---|---|---|---|
| WP0 (one agent, serial, first; commit before others start) | **Shared contract**: ui forward patch (section 1a items 1 to 17, JobLog lazy-step prop, FilterBar SelectField fix, TrendBars alias, `.ds-table__expanded` fix); `screens/crsp/common/` types + `states.ts`, `words.ts`, `links.tsx`; adapter interface skeleton (`model/types.ts`, hook signatures returning mock-shaped data); new route modules (`screens/crsp/routes.tsx` with all 19 routes as `later()` chunks, placeholders), `App.tsx` route table, `shell/areas/*.ts` + `areaPages.ts` (new menu), `e2e/tests/web-console/routes.ts` parse check | `packages/ui/src/**` (only these files), `apps/controller-console/src/App.tsx`, `shell/areas/*`, `shell/areaPages.ts`, `screens/crsp/common/{states,words,links}.ts*`, `screens/crsp/common/model/types.ts`, `screens/crsp/routes.tsx` | 10 + 60 + 15 = 85 min, 12:30 |
| WP-A (agent 1) | **CRSP + Pool lists**: overview, Repositories live/history, Runs live/history (List, Timeline, visual), Jobs live/history (List, Timeline, visual); list adapter hooks (`useLiveRuns`, `useFinishedRuns`, `useLiveJobs`, `useFinishedJobs`, `useRepoActivity`), `facts.tsx` row variants, `runsTimeline.tsx`, `views.tsx`, `marks.tsx`, `problems.tsx`; History CSV export kept | `screens/crsp/overview/*`, `screens/crsp/pool/{repositories,runs,jobs}/*`, `screens/crsp/common/{model/lists.ts,facts.tsx,runsTimeline.tsx,views.tsx,marks.tsx,problems.tsx}` | 10 + 125 + 20 = 155 min, 15:05 |
| WP-B (agent 2) | **Run page + Job page**: `RunScreen`, `JobScreen`, `crumbs.tsx`, `jobTimeline.tsx`, `jobLog.tsx` (API log -> steps, lazy, run-wide search capped), `actions.tsx` (Cancel run, Force cancel after a hang, Re-run, role gating); re-home kept features (Why it waits, What went wrong, artifacts, timers, debug, follow-ups, Checks page route) per Q2; page adapter hooks (`useRunView`, `useJobView`) | `screens/crsp/pool/{run,job}/*`, `screens/crsp/common/{model/pages.ts,crumbs.tsx,jobTimeline.tsx,jobLog.tsx,actions.tsx}`, `screens/runs/checksRoutes.tsx` | 10 + 115 + 20 = 145 min, 14:55 |
| WP-C1 (agent 3) | **Setup: Repositories + Pool configuration + Sizes**: list, repo page (all console repo features, CRSP709 rescan), Add repository (per Q6), Pool configuration (per Q4), sizes; wizard route moves (`change`, `turn-on`) | `screens/crsp/setup/{repositories,configuration}/*`, `screens/repositories/*` (only imports/paths), `screens/setup/SizePage.tsx` | 10 + 120 + 20 = 150 min, 15:00 |
| WP-C2 (agent 2, after WP-B) | **Setup: Machines + Runners**: Machines list, merged machine page (`machine7` panes + console actions/limits/disk/uptime/recovery), Add machine (Q6), Runners list (pause/resume/remove/register again CRSP712), runner page (Now, Last 10 jobs, Setup with `SettingRow`, Recommendations from findings), wizard route moves (`restart`, `ready`, `runners/add`) | `screens/crsp/setup/{machines,runners}/*`, `screens/crsp/common/{machines.tsx,machinePanes.tsx}`, `screens/machines/*`, `screens/runners/*`, `screens/pool/machine/*` (reuse or delete) | 10 + 130 + 20 = 160 min, 17:35 |
| WP-D (agent 1, after WP-A) | **Links, retire, Go, e2e, docs**: Shared services -> `/settings/shared/*`; `serverLinks.ts` + `oldPaths.test.ts`; every console file naming old paths -> `links.tsx`; Go link strings + tests (notify, notify_wiring, doctor checks); delete retired screens and their tests; `e2e/tests/web-console/*` path updates and fixtures for the new endpoints (no CI run, local typecheck only); parity presets rewrite; docs (web-console spec + change note, design-system next-version + CHANGES, renumber 129+); `docs_check.py` | `screens/{now,history,pool,setup}/*` (delete), `screens/doctor/serverLinks.ts`, `oldPaths.test.ts`, `screens/settings/routes.tsx`, other path-only files, `apps/controller/**` link strings, `e2e/tests/**`, `scripts/design/parity/*`, `docs/**` | 10 + 110 + 25 = 145 min, 17:30 |
| Join (orchestrator) | Merge WP branches into `CRSP724-integration`; one full local smoke: ui + console typecheck, console build, touched vitest, Go `go build ./...` + touched Go tests, no-app-CSS / raw-controls / raw-inputs scans, `routes.ts` parse | — | 30 min, 18:05 |
| Parity check | Screen by screen, prototype (LOOK212 snapshot, `?layout=radar` and `?layout=bulletin`, `pause=1`) vs console (mocked API data shaped like the prototype scenario), 1300 and 393 px, every route of section 2a (23 views x 2 widths x 2 layouts = 92 pairs) with `scripts/design/parity` (rewritten in WP-D); diff list to the owner; fix wave(s) on the same packages | — | 60 min + fix waves, first list 19:05 |
| Owner review | Owner confirms the screens match (owner review on real screenshots) | — | after 19:05 |
| CI | Ready PR `CRSP724-integration` -> main (RELEASE-n), first CI run is the full suite (~25 min) | — | owner-gated |

Dependencies: WP-A, WP-B, WP-C1 start only after WP0 is committed to the integration branch (shared contract). WP-C2
reuses WP-B's agent (it shares `jobLog.tsx`, `jobTimeline.tsx` for the runner Now pane); WP-D reuses WP-A's agent (it
touches files WP-A's links depend on). Last memory note: the previous port needed 6 fix waves; plan the parity check as
a loop, not a step.

---

## 6. Open questions for the owner (real decisions, each with a recommendation)

1. **Which layout must match "exactly"?** The prototype opens in Radar; the console's default is Bulletin; 6 prototype
   layouts no longer exist on main. Recommended: exact match in Radar and Bulletin at 1300 and 393 px; the other 8 layouts
   a one-page smoke.
2. **Console features that the prototype pages do not show** (4c list: Why it waits, annotations, timers, debug,
   follow-ups, checks page, CSV export, repo trial/webhook mode/debug access/extra packages, machine recovery/docker
   compact ...). Recommended: keep every one, placed after the prototype's panes on the same page with the same parts,
   and mark them for a later prototype round; dropping any loses a shipped feature.
3. **Old addresses** (`/pool/now/runs/N` in notifications already sent, `/setup/...` bookmarks, Doctor fix links).
   Earlier rule: no redirects (Q-X2). Recommended: keep the rule for routes, change the controller to send the new
   addresses, and let `serverLinks.ts` map old Doctor links; old notification links answer Not found.
   Alternative: one release of redirects for `/pool/now/runs/:id`, `/pool/now/jobs/:id` only.
4. **Pool configuration** shows Mode (mine / AWS / GitHub / mix), AWS budgets, GitHub-hosted paid limit and a priority
   order that the controller does not have. Recommended: draw the page as the prototype, with Mode fixed to
   "Only my machines" and the other choices disabled with the reason "Not built yet"; AWS and GitHub panes left out until
   built; existing cloud overflow and pool defaults shown where the prototype puts defaults.
5. **Facts the controller does not report** (Disk written, Machine load at start, Runner prepared, per-repo activity,
   run-wide log search over many jobs, Recommendations). Recommended: hide the fact (no "not yet" text) and aggregate
   repo activity client-side for v1; a follow-up task adds `GET /repositories/activity` and `/runs` text filters.
6. **Add repository / Add machine / Add runners**: the console's wizards pass the wizard-behaviour kit; the prototype's
   Add screens are plain pages. Recommended: keep the console wizards' logic and wizard part, move them under `/pool/...`,
   and restyle only their words/panes to the prototype's where the prototype has the same step.
7. **Shared services** (GitHub App, Images, Registry, Cloud) move from Setup to Settings in this release, as the
   prototype has it? Recommended: yes, route move only, pages unchanged.
8. **CI and merge**: "CI runs on main only when the screens look exactly like the prototype". Repo rule: merge only on a
   green CI run of the PR. Recommended: no CI on the integration branch while building; when you confirm the screens,
   one ready PR to main runs the full suite once and merges on green (no merge to main without CI).
