# Bulletin screenshot pairs (CRSP511, wave 4)

Dark, 1300 and 393 px. `-proto.png` is the LOOK76 prototype (head 0b81634b) at `/l/bulletin/<screen>?mode=dark`, the
gallery bar hidden; `-app.png` is the console at CRSP511-layout-bulletin 85b2cc5 (every route re-shot in wave 4); `-pair.png` puts them side by side
(prototype left).

**Same data on both sides.** The app runs against the e2e mock seam (`e2e/tests/web-console/fixtures.ts` `Mock`),
answered with the prototype's own `data.ts` (dumped to `tooling/proto-data.json` by `tooling/dump.mts`, mapped to API
shapes in `tooling/proto-fixture.ts`): the same 48 jobs, 5 machines, user demo-admin (admin). The clock is fixed at
2026-11-29 14:32 UTC and a test-only EventSource sends one snapshot, so both show live updates. No demo mode in
production code.

Screen to app route: overview `/`, machines `/setup/machines`, machine `/setup/machines/m-linux-2`, pool `/pool`, jobs
`/pool/jobs`, repositories `/setup/pool`, suggestions `/analytics`, add-machine `/setup/machines/add`, ux
`/settings/appearance`. App only (no prototype screen): doctor, help (wave 1 shots kept).

Top-of-page difference (`tooling/pair.sh`: share of pixels in the first 900 px whose colour differs by more than 19 %):

| Route | 1300 (wave 2 → 4) | 393 (wave 2 → 4) |
|---|---|---|
| overview | 17.9 → 8.2% | 22.4 → 11.2% |
| machines | 19.6 → 19.0% | 27.3 → 11.8% |
| machine | 19.4 → 15.5% | 22.2 → 13.5% |
| pool | 21.0 → 12.8% | 23.3 → 13.6% |
| jobs | 19.6 → 12.7% | 23.5 → 13.1% |
| repositories | 16.2 → 14.0% | 24.2 → 18.1% |
| suggestions | 21.0 → 14.7% | 27.5 → 15.6% |
| add-machine | 19.3 → 17.1% | 26.2 → 17.3% |
| ux | 29.0 → 21.5% | 31.8 → 24.2% |

Wave 4: the frame rows now land on the same pixel rows as the prototype (menu and Commands boxes 36 px with a 44 px hit
area, the prototype line height and gaps; at 393 px the banner and title padding of the prototype), so what is left is
the body. The fixture marks an over-budget machine `taking_jobs: false, reason: busy` like the prototype's *Busy*.

Run: start the prototype (`apps/console-concepts`, port 4180) and the console (`apps/controller-console`, port 5190),
then `ROUTES=jobs:/pool/jobs WIDTHS=1300,393 SHOTS_OUT=out npx playwright test -c tooling/playwright.config.ts pairs`
and `sh tooling/pair.sh out jobs-1300`.

## CRSP537 (wave 5, setup group), app at CRSP537-bulletin-setup

Re-shot machines, machine, repositories, add-machine, full page both sides. Measure: `tooling/cells.py` (share of 8x8 cells
with at least 8 of 64 pixels differing by more than 19 %, full page): machines 0.368/0.443, machine 0.365/0.490,
repositories 0.404/0.539, add-machine 0.358/0.496 (1300/393). Still far over the bar (0.10/0.16).

## CRSP549 (wave 6, Bulletin pool), app at CRSP549-bulletin-pool

Re-shot pool full page. Measure (`tooling/cells.sh`, 8x8 cells with >=8/64 pixels differing >19%): pool 0.347 (1300) / 0.552 (393). Bar 0.10 / 0.16, not met.

## CRSP552 (wave 6, machine, runner, add-machine), app at CRSP552-bulletin-machine-runner

Runner is now shot at `/pool/machines/m-linux-1` (the app screen that matches the prototype's Runner; `setup/runners/:id` is the runner settings page).
Cell share (`tooling/cells.py`, 1300/393): runner 0.308/0.683 (was 0.645/0.790), machine 0.365/0.490, add-machine 0.358/0.496.
## CRSP551 (wave 6), app at CRSP551-bulletin-jobs-machines

Re-shot jobs and machines, full page (tooling/cells.py, same measure as CRSP537). Fixture: Start times are the minutes the prototype prints; machines 01 and 02 are Busy as the prototype lists them.
