# Bulletin screenshot pairs (CRSP511, wave 2)

Dark, 1300 and 393 px. `-proto.png` is the LOOK76 prototype (head 0b81634b) at `/l/bulletin/<screen>?mode=dark`, the
gallery bar hidden; `-app.png` is the console at CRSP511-layout-bulletin 7f09c66; `-pair.png` puts them side by side
(prototype left).

**Same data on both sides.** The app runs against the e2e mock seam (`e2e/tests/web-console/fixtures.ts` `Mock`),
answered with the prototype's own `data.ts` (dumped to `tooling/proto-data.json` by `tooling/dump.mts`, mapped to API
shapes in `tooling/proto-fixture.ts`): the same 48 jobs, 5 machines, user demo-admin (admin). The clock is fixed at
2026-11-29 14:32 UTC and a test-only EventSource sends one snapshot, so both show live updates. No demo mode in
production code.

Screen to app route: overview `/`, machines `/pool/machines`, machine `/pool/machines/m-linux-2`, pool `/pool`, jobs
`/pool/jobs`, repositories `/setup/pool`, suggestions `/analytics`, add-machine `/setup/machines/add`, ux
`/settings/appearance`. App only (no prototype screen): doctor, help (wave 1 shots kept).

Top-of-page difference (`tooling/pair.sh`: share of pixels in the first 900 px whose colour differs by more than 19 %):

| Route | 1300 | 393 |
|---|---|---|
| overview | 17.9% | 22.4% |
| machines | 19.6% | 27.3% |
| machine | 19.4% | 22.2% |
| pool | 21.0% | 23.3% |
| jobs | 19.6% | 23.5% |
| repositories | 16.2% | 24.2% |
| suggestions | 21.0% | 27.5% |
| add-machine | 19.3% | 26.2% |
| ux | 29.0% | 31.8% |

Run: start the prototype (`apps/console-concepts`, port 4180) and the console (`apps/controller-console`, port 5190),
then `ROUTES=jobs:/pool/jobs WIDTHS=1300,393 SHOTS_OUT=out npx playwright test -c tooling/playwright.config.ts pairs`
and `sh tooling/pair.sh out jobs-1300`.
