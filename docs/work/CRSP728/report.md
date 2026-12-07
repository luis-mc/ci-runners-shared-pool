# CRSP728 report: insight APIs for the console

Status: IN PROGRESS (started 2026-12-07). Branch CRSP728-insight-apis off main d0e7901 (v0.1.74).

Plan (steps, pushed one by one):
1. Per-repository activity counts: GET /api/v1/repositories/activity
2. Runs list filters q, workflow, actor on GET /api/v1/runs
3. Run-wide log search: GET /api/v1/runs/{runId}/log-search
4. Per-job usage facts: disk written, machine load at start, runner prepared
5. Recommendations: GET /api/v1/insights/recommendations

Done: nothing yet.
