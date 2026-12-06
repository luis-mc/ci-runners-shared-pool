NOT READY

# LOOK176 report (P16: nav, header and Now area switch)

Why NOT READY: the prototype-versus-console parity check at 1300 and 393 px and the e2e specs could not be run in this environment (no harness, no browser run). Unit tests, typecheck, lint, prettier and docs_check --strict are green.

## Built
- Six areas: Now, Setup, Doctor, Analytics, Settings, Help. `/` and `/pool` open Now.
- Pool pages: Now, History, the layout's visual, Machines (`screens/pool/routes.tsx`, `paths.ts`, `PoolSection.tsx`).
- Queue analysis at `/analytics/queue` (`screens/analytics/queueRoute.tsx`).
- Header: "N of M machines online, K draining.", update line (`shell/UpdateLine.tsx`), Needs you link to `/doctor` in every layout, "Start it" on the service banner.
- Deleted `screens/overview/*`, `PoolOverview`, `PoolLive`, `OverviewState`, `useOverview`, `screens/jobs/routes.tsx` and the old Jobs screens, `shell/areas/overview.ts`.
- Old addresses `/pool/live`, `/pool/queue`, `/pool/jobs`, `/pool/jobs/<id>`, `/pool/runs/<id>` are Not found (guard test `oldPaths.test.ts`).

## Tests
vitest 155 files, 1327 tests pass; tsc, eslint, prettier clean; `docs_check.py --strict` 0 errors, 0 warnings. New: `shell/header.test.tsx`.

## E2E
Patch only: `docs/work/LOOK176-e2e.patch` (routes.ts reads `poolRoutes` and `queueRoute`; Overview heading to Now; `/pool` to `/pool/now`; perf live-event test uses the "See why" link). Not run. The perf test's `queued_count: 37` assertion may not hold on the Now page; check it. Other listed specs (ux-routes, ux-keyboard, console-review, pool-setup-row-links, notifications, updates-lifecycle, update-window-time, offline-internet) need a run to see what breaks.

## Outside the owned list (flagged)
- `vite.config.ts`: layout registry and visuals stay lazy chunks. `bundle-size.test.ts`: ON_DEMAND gained `plainVisual` and `words`.
- Go code printing console links (`grep /pool/` in apps/controller, tray): listed in the final message, not edited.
- `packages/ui` layout templates still link `/pool/jobs/` and `/pool/runs/`.
- `Later.tsx` NotFound link text "Open the overview".
- `HowCrspWorks` moved to `screens/help/`, not mounted (Help task).
- Orphans: `savings/Tiles.tsx`, the TopFinding component (Analytics task).
- Palette still links `/setup/machines/...` (Setup release).
- Hosted-fallback banner now shows on the Now pages only.
