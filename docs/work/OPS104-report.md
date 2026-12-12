# OPS104 report (working notes, removed before the final push)

Task: pool CPU and memory report shows real data; pool container limits and auto-start.
Branch: OPS104-pool-cpu-backend (from origin/main e6f7604). Release OPS115.

## Gate on the unchanged branch
PASS (setup, secret-scan, change-notes, guards, guards-ts, mock-handler-guard, guards-go; the rest skipped: no package changed).

## Plan
1. Agent: real pool container CPU and memory reading (docker stats), spin detection, auto-start with backoff and cap.
2. Agent protocol: `HealthReport.pool_use`.
3. Controller: Ingest keeps it, audit row per auto-start, API field `pool_use` on machine health, Doctor check.
4. Default CPU limit for pool containers, configurable.
5. Docs: feature spec and change note.

## Status
- step 1 (setup, gate): done
