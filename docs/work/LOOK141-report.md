# LOOK141 report

Restores what the prototype lost against the console (D223). Branch LOOK141-proto-restore, draft PR 772 into LOOK119-ci-run-prototype. setup6.tsx untouched.

CORE-1..CORE-7 checked on every screen below (problems first, detail folded, one next action, plain words). Shared @crsp/ui parts only; proto.css classes only.

## Screens (run: pnpm --filter ci-run-prototype dev, port 5290; add &pause=1 to hold the clock)
- Doctor `/doctor?preset=doctor-problems`: 96 checks grouped and folded, problems first; Details fold (detail, target, command, admin); runner-removal Fix it with in-page confirm (old-win-9, linux-pool-4); webhook last delivery, address under Advanced; leftovers with size, reason, result.
- Doctor `?preset=doctor-disk`, `doctor-leftovers`, `doctor-ready-review|running|failed|done` (Get this machine ready, shared Wizard).
- Header (all pages): Needs you n, service-did-not-start banner with Start it, one update line to /settings/updates.
- Now queue `/pool/now?preset=now-queue`: place and expected start on waiting rows.
- History `/pool/history?preset=history`, `history-filtered`: search, folded filters, group by, CSV.
- Analytics `/analytics?preset=analytics-tests`: pass rate and pool busy tiles, waits by label fold, Tests, Guardrails G1-G7; links land on History.
- Charts `/analytics/charts`: forecast vs actual, CPU per machine today, run time per day, CSV.
- Suggestions `?preset=suggestion-review`: review (now, after) before Apply; page `/analytics/suggestions/cache-node` with measured, steps, first/last seen, Hide 7 days.

## Checks
typecheck and build pass. eslint: only pre-existing errors remain (unnecessary-assertion rules that conflict with tsc, in setup6/screens/help6/analytics6 old lines); not touched.

Shots: docs/work/shots/LOOK141/*-1300.png and *-393.png.
