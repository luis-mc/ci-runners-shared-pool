# CRSP738 report: NOT READY

Continues CRSP737 (branch CRSP737-r129-e2e) to make the RELEASE-129 e2e suite green, then push the join CRSP724-integration.

## Start (2026-12-07)
- Setup per agent-common.md: Node 24, hooksPath, pnpm install, gitleaks 8.30.1, golangci-lint v2.15.0 (go1.27.4), ~/bin first on PATH.
- Branch from origin/CRSP737-r129-e2e. Orchestrator patch: commit 1 skipped (`git am --skip`, its hooks.ts hunk is already in CRSP737), commit 2 (37 specs on new routes) applied clean.
- Early push: made from a state WITHOUT the spec commit, because scripts/delivery/e2e_push_check.py refuses a push that changes *.spec.* until .delivery/gate-result.json shows them passed. The spec commit is re-applied locally on top and pushed after the full gate passes.

## Sandbox-only differences
- Chromium 1255 is not in this sandbox: `/opt/pw-browsers/chromium-1255` and `chromium_headless_shell-1255` are symlinks to the 1243 builds. CI uses its own browsers.

## Fix table
Class: (a) product bug fixed in the one shared part, (b) spec or unit test on an old route or words, (c) sandbox artefact.

| Spec / test | Class | Fix |
|---|---|---|
| Elsewhere.test.tsx (unit) | (b) | Fixture jobs carry `wait_reason: 'free_slot'`: a queued job with no wait reason is `upcoming`, which the live list hides (Q-N12). The test fails again if the `runner_origin` filter is removed. |
| ux-routes layout `/`, `/overview` at 1300 px | (a) | OverviewPage: the running-jobs Spark in its own dense FactGrid (as the Runs card), no 1339 px overflow, no text over the Jobs now pane border. |
| ux-routes textOverText Pool lists at 360 px | (a) | Table `fold="lines"` phone rows are flex lines (line 1, break, line 2); next-version C19. |
| ux-routes tabGap (area section rows) | (a) | Tabs `section` outside a frame slot gets `data-section` and one page gap under it; C19. |
| ux-routes touch (row timeline, job log step) | (a) | `min-block-size: max(--ds-row-block, --ds-target-min)`; C20. |
| ux-routes landmark/a11y More section | (a) | MoreSection is a `<details>` whose body is the named region; C19. Unit tests open it by its summary. |
| ux-routes h1 in loading/failed states | (a) | `Load heading` draws the page h1 above Loading, Failed and not-built; Pool list, run and job pages pass it; ChangePool has its PageHeader. |
| ux-routes primary/dismiss on empty Pool lists | (a) | Empty-list notes are `dismissible={false}` state notes. |
| ux-routes selectAll (UX-12) Machines, Runners | (a) | Machines FilterBar gets Select all N and Clear (`MachineBulk.pick`); Runners "Clear selection" is "Clear"; content C21. |
| ux-routes data fixture (Shared services) | (b) | e2e `signedInBase` answers `/api/v1/pool/name`. |
| ux-routes wordBroken `/`, `/overview` | (a) | OpenRow keeps a hyphenated token on one line, a long one cut in the middle (ShortText); C22. |
| ux-routes textOverBorder `/pool/machines`, `/pool/runners` (stress) | (a) | Table: outside `oneLine`, a `grow` column wraps (`data-wrap`), so long names stay in the pane; C22. |
| ux-routes rowHeights `/pool/runners` (stress) | (a) | Table: a status, its reason and Full error stack in one flex column in every table (as CRSP710 for one-line tables); C22. |
| Doctor.test.tsx Start button | (a) | FixIt sliced the machine id with the old `/setup/pool/machines/` prefix after `consoleAddress` had mapped it to `/pool/machines/`; now slices `MACHINES_PATH/`. |
| Shell, header, setupLinks, Setup, SetupTabs tests | (a)+(b) | `areaHere` knows an area's own address, so `/pool` draws the Setup tabs; the tests use the menu and addresses of today. |
| ~40 unit test files (images, registry, machines, queue, first run, jobs, insights, help, settings, Doctor, MachinesPage, Runners) | (b) | Old `/setup/...` and `/pool/now/...` addresses to the addresses of today; rowOpen tables are `treegrid` (CRSP737); Runners test presses the filters' Clear. |
| Runners list Type cell (agent 3) | (a) | The Type tag carries the isolation words as hover text, so the list keeps one meaning per cell. |
| Registry pages (agent 2) | (a) | PullingStep, RegistryBudgetsPage, RegistryImagePage, RegistryPage, RegistryReplacePage, RegistryTab and words.ts link `/pool/shared/...`, not `/setup/shared/...`. |
| ux-caret, fast typing in a list search | (a) | FilterBar `KeptSearch` keeps local text; `useQueryFilters` starts each change from the one it sent last. Typing `asd` gives `?q=asd`. |
| ux-pool-size panes in an open More | (a) | `.ds-more > .ds-disclosure__body` keeps the page's section gap; C23. |
| Tick box row height (UX-72) | (a) | `.ds-table__pick .ds-checkbox { display: block }`: a ticked list's row is one button high. |
| help.spec How do I links, settings-no-dead-bar, hosted notice | (a) | Help.tsx, settingRows.tsx and Shell.tsx link `/pool/repositories`, `/pool/machines/add`, `/pool/shared/cloud`, `/overview`. |
| a11y `/runs/:runId`, `/jobs/:id` (dark, light) | (a) | RowTimeline: the line's name starts with its visible label and time, then its words, and a space separates the label from the value (axe label-content-name-mismatch, WCAG 2.5.3); C24. |
| design-layout tab row title gap (`/pool/repositories`, `/pool/configuration`, `/pool/shared` x 3 widths) | (a) | `.ds-tabs[data-section]` margin is `--ds-space-6`, the page gap of UX-69 (was `--ds-space-5`); C24. |
| ux-text-size `/` at 130 % and 360 px | (a) | A block Spark is as wide as its characters, at most its box, and goes on onto a second line; C24. A clip was tried first and failed the clipped-text check, so it was dropped. |
| design-layout screens, setup, machines, runners, pool visual, repository policy, machine header, list toolbar, area menu | (b) | Ready h1 is `CRSP`; each page waits for its own h1; `/pool/steps` is gone so the visual is checked on `/runs`; the Policy pane is in the More fold; the machine header measures Facts from the pane before it (the Jobs over time pane height varies between loads with the same data); the menu has 7 links. |
| deep-link, keyboard, perf (62, 77), help menu, ux-term-help, ux-keyboard registry, choice-align | (b) | Today's addresses and h1; the term button is in the machine page's More fold; Tab steps past the one-line table scroll box (CRSP710); choice-align reopens the folds on each poll try. |
| machines, runners, jobs, run page, queue, repositories, registry specs (agents 2 and 3) | (b) | Today's routes and words; rowOpen tables are `treegrid`. |
| ux-routes pane `/pool/shared` (data) | (a) | SharedServicesPage: the table is drawn in its Shared services pane (content.md names that pane). |
| ux-routes h1 `/pool/repositories/change` (loading) | (a) | The route's onDemand has a heading from `?to` (Turn on, Turn off, Repair the pool); the names moved to the import-free `wizardName.ts` so the first JS does not take the plan modules. |
| machines-panes list pane (360, 393, 1300 px) | (b) | The list is Pool > Machines: the All machines pane holds the treegrid, the search is in the filter bar above it; still one pane, one primary, no sideways scroll. |

## Owner decisions (left red, not changed)
- Unit: `bundle-size.test.ts`, first JavaScript 296 140 B gzip against 278 000. It was already over at the integration head (295 966); this branch adds 174 B. The test's comment marks the budget as the owner's.
- Unit: JobPage.test (5) and RunPage.test (6) assert the old job and run page sentences ("Failed at step 2 of 2…", "Stop the run", a Jobs pane on the run page). redirects.test (3): `/jobs/done`, `/jobs/live` and `/jobs/insights` now match the `jobs/:id` route. Owner: keep the new pages or bring the sentences and redirects back.
- e2e: `design-layout` list toolbar is one row at 1300 px on `/pool/runners`. Six filters (State, Machine, System, Isolation, Kind, Size) plus Select all, Clear and the count wrap to two rows (UX-11). Owner: allow two rows, or fold the filters.
- e2e: `keyboard.spec` line 60. ArrowDown from the search reaches the native System `<select>` on `/pool/machines`, which owns Up and Down and changes the filter (`?os=windows`, …), so the walk never reaches a row. Owner: the walk goes round a select (Navigation.tsx), or the System filter becomes chips.
- e2e: `perf.spec` line 97 waits for the "See why" Queued count from the live snapshot's `queued_count`. No mounted screen reads that field any more (only the unmounted `screens/now` and `screens/pool`). Owner: name the live-driven number on the home page the test should watch.
- e2e: old job and run page words ("Failed at step 2 of 2…", "Stop the run", the Jobs pane on the run page); the Runners summary line replaced by stat tiles (ux-runners-table); "add a repository" is now a wizard (repositories-panes); jobs-doctor History search not autofocused (UX-35 against components.md line 757); ux-pool-size section gap across the More summary (dom-layout measures the neighbour across the closed summary, and I may not edit the check); the MachineRunners table design.

## Left for the join
- 36 files still link old addresses (`attention.ts`, `screens/pool/*`, `screens/setup/*` among them; most are unmounted). The `oldPaths.test.ts` guard is `it.skip` until the join turns it on.

## Sandbox notes
- `choice-align.spec.ts` hard-codes origin `127.0.0.1:18080`; on another port its Bulletin storage does not apply. It also failed about 1 in 3 under load (load average about 4, 5 s predicate timeout).
- `internal/api` Go tests are flaky under load in this sandbox; they pass on rerun.

## Final state (2026-12-07, Europe/Lisbon)
- Full e2e run on Linux, 18:47 to 19:23 WET, binary from 8ce81a63: 4400 passed, 29 failed, 1 skipped (of 4430).
- Fixed after that run: ux-routes `/pool/shared` pane and `/pool/repositories/change` loading h1 (731 passed in the ux-routes slice), machines-panes (12 passed). That leaves 23 failing e2e tests:
  - ux-pool-size (6), ux-run-page (4), ux-runners-table (3), repositories-panes (3), jobs-doctor (4: History focus x2, old job page words x2), design-layout runners toolbar (1), keyboard Down walk into a select (1), perf live event (1): owner decisions above.
  - choice-align Bulletin at 360 px (1): sandbox load flake (passes alone; 5 s predicate under load average about 4).
- Unit (`pnpm --filter controller-console test`): 1826 passed, 15 failed, 1 skipped: bundle-size (1), JobPage (5), RunPage (6), redirects (3), all owner decisions above. UI package: 1245 of 1245.
- `pnpm -r typecheck` and `pnpm -r lint`: green. docs_check: 0 errors, 0 warnings.
- `branch_gate.py --base-ref origin/CRSP724-integration --keep-going`: FAIL.
  - setup, secret-scan, change-notes, guards, lint, typecheck, lint-windows and lint-web pass.
  - unit fails on one Go test: `images` TestSupervisorRestartsARunnerOnlyWhenIdle ("runner not started again"). It fails the same way on the CRSP724-integration head 8544fe1d in this sandbox, and this branch changes no Go. Class (c), sandbox.
  - e2e fails at `playwright install`: the sandbox network blocks the FFmpeg download (cdn.playwright.dev, playwright.download.prss.microsoft.com). Class (c).
  - The gate could not publish its record (git push of the record refused, HTTP 403).
- So the spec commit stays local (the e2e push gate needs a passed record) and CRSP724-integration was NOT pushed; its head stays 8544fe1d.
