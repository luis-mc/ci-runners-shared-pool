# CRSP610 report (RELEASE-107, port T12)

Branch CRSP610-rerun-cancel-shortest, based on CRSP601-integration.

Steps
1. Branch, report, draft PR: done.
2. POST /jobs/{id}/rerun and POST /runs/{id}/cancel (409 needs_permission with grant, audit row each): pending.
3. Queue order shortest_first (median by repo + workflow + job name), settings API: pending.
4. Spec note, docs check: pending.
