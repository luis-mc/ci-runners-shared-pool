# CRSP604 report (port T7, RELEASE-106)

Status: built, checks below.

## Built
- Contract: shared `Days` parameter (1, 7, 14, 30, 90; default 14) used by waits, pool-sizing, tests, guardrails, jobs/stats, compare, savings. New `GET /insights/trends` and `GET /insights/failure-causes`, both with `covered_days`.
- Go: `insights.ValidDays`, new package `insights/trends` (reader + documented classifier), `InsightJobSource.OldestJob`, handlers, authz, wiring, CLI `compare --days`, savings range names 1d/14d/90d.
- Docs: ci-run-insights R5.112, change notes (ci-run-insights, cli, observability).

## Notes
- Old values 7/14/30-only lists removed; savings keeps `range`/`from`/`to` (the console uses them); `days` wins.
- Guardrails state is the latest, so `days` is validated but does not change it.
- "Queue analysis" has no separate route; it is waits + pool-sizing, both on the shared range.
- Job retention is 90 days already (jobsdata.DefaultRetention), so 90 days is complete once history is that old.
