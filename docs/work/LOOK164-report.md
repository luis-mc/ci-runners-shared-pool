# LOOK164 (port plan P12): Now page, report

Status: code, unit tests and docs done on branch `LOOK164-now-page`. E2E spec and parity run: see below.

## Built
- `apps/controller-console/src/screens/now/{NowPage,NowIdle,NowMachinesFold,nowData,nowWords,nowRoutes}` and tests.
- `nowRoute` exported (path `pool/now`), not mounted. `App.tsx` and nav untouched.
- Data: live overview store (`useOverview`) + one `GET /api/v1/jobs?state=done&from=now-15min` read, refreshed on job events. Runs are grouped client side by repository, run id and attempt.
- Owner questions followed (recommendation, no owner answer yet): Q-X3 (timer alert and untracked-busy banners on Now), Q-X5 (slots), Q-N11 (fixed 15 min), Q-N12 (skipped hidden, upcoming dropped).

## Checks
- vitest `src/screens/now`: 13 tests; tsc, eslint, prettier clean; docs_check --strict 0/0.
