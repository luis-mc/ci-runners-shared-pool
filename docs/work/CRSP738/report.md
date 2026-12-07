# CRSP738 report (work in progress)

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
