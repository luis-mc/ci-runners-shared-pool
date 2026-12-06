READY

# LOOK183 report (port plan P29: Charts and Run failures)

- Branch `LOOK183-charts-failures` off `origin/CRSP682-integration` (4bfd15e9); draft PR base `CRSP682-integration`.
- Built: `screens/analytics/Charts.tsx` (moved from `screens/jobs/`), `screens/analytics/Failures.tsx`, `CpuPerMachine` in `screens/jobs/ChartsMachines.tsx`; the reservation example left Charts (Q-A11; Queue analysis keeps `ReservationCharts`).
- Charts and Failures use the shared range (`useAnalyticsRange`); no range bar of their own (Q-A12 recommendation).
- Two small edits outside the owned files: `analytics/routes.tsx` (route `analytics/failures`) and `analytics/AnalyticsScreens.ts` (export path of Charts, export of Failures). Needed so the page exists and the build keeps working after the move.
- Owner questions followed by recommendation: Q-A11, Q-A12.
- Not done: parity pairs and the 16-layout smoke (no prototype run in this sandbox); at "1 day" the charts show the one day (the API has per-day stats only, no per-hour).
- E2E: patch in `docs/work/LOOK183-e2e.patch`, not applied.
