# CRSP533: Mission Control boards (overview, pool, jobs, run)

Status: NOT READY. This run fixed the measuring; no layout fix has landed yet. Bar (AC.md): at most 0.10 at 1300 px, 0.16 at 393 px, full-page pairs, same data.

## Shots fixed (spec on the shots branch as `mission-shots.spec.ts.txt`)
- Both sides are shot full page; the viewport first grows to the scroll height, so the fixed key strip sits at the foot as in the prototype (it floated mid-page before).
- The taller page sets the compared height; rows one side lacks count as different (wave 4 compared only the shorter page).
- One bar for every route (`PASS` 0.10 / 0.16), no per-route limit. `pixels.json` merges by route and width.
- Same exempt region as wave 4 (status banner). Needs the owner: AC.md allows only owner-approved masks.

## Numbers, full pages, same data (prototype fixture, clock 2026-11-29 14:32)
| route | 1300 | 393 | bar |
|---|---|---|---|
| overview | 0.506 | 0.604 | 0.10 / 0.16 |
| pool | 0.340 | 0.619 | 0.10 / 0.16 |
| jobs | 0.169 | 0.186 | 0.10 / 0.16 |
| run | 0.456 | 0.496 | 0.10 / 0.16 |

## Differences found (all FIX still open)
- **overview:** app has no "Where the jobs are" board (prototype: repository groups across six state columns, Board / Tree / Table, Pause), no Doctor panel (Problem, Needs you x2, Note cards), tiles lack glyphs, link lines and tints, machine units lack the state line and gauges, Next to start has no T-n min column, page is 1734 px against 2980 px. Shared `StepBoard` (component 97) has no repository grouping: needs a layout composition or a part change in `next-version` first.
- **pool:** counters lack lamps and link lines, queue plan lacks tinted Needs you rows and T-n min starts, Pool tiles lack glyphs, link lines and Open links under each tile, `PoolTree` not drawn.
- **jobs:** prototype has the state strip with command chips (`crsp job list --state queued`), the "Filters: State: All ..." summary line and the filter pane closed into one column; app opens the filter pane first, with the page search above it.
- **run:** not same data. The prototype Run screen is the board of run 4120 on octo/app (6 jobs, "1 of 6 jobs finished") full width; the app route `/pool/runs/:id` is a long detail page (Run facts, Job graph, Savings, Timeline, Jobs) and the e2e fixture serves another run (28500). Fix: add run 4120 and its jobs to the fixture (`proto-data.ts`), put the board first and full width in the Mission composition, fold the rest.
- **counts (CRSP529, not mine):** rail "3 of 5 machines online" against "4 of 5", No runner fits 6 against 5, machine state words. Still differ on this head.
- **all routes:** the area sub-pages sit inline under the rail item in the app and as a separate block in the prototype (frame owner).

## Tooling notes for the next agent
- Sandbox: Node 22 (repo wants 24), set `npm_config_engine_strict=false`; chromium 1243 installed, repo expects 1255 (symlinked in `/opt/pw-browsers`); gitleaks 8.30.1 and a golangci-lint built with go1.27.4 are needed for the pre-push gate (`GOTOOLCHAIN=go1.27.4 go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@latest`).
- Prototype: build LOOK76 (`vite build` in `apps/console-concepts`), `vite preview --port 4180`.
