```delivery
task: CRSP618 RELEASE-107 security fixes (Doctor fix engine)
branch: CRSP605-integration (commit on top of the join)
eta: 23:25 UTC (wait for join up to 15 min, fixes 15 min, tests 10 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main CRSP605-integration && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it.
WAIT: work on origin/CRSP605-integration only once it contains the LOOK132 merge (`git log origin/CRSP605-integration --oneline | grep -i LOOK132`). If not there, `sleep 120` and re-fetch, up to 30 min; then stop NOT READY.

Two fixes from the security review of CRSP608 (apps/controller/internal/doctor/...):
1. Only a current finding can be fixed (doctor/fixes/findings.go, doctor/store.go). Today the store keeps a non-OK finding forever after later runs stop reporting it, and the match ignores Subject.Kind. Accept a fix only when the finding was reported by the latest completed run that covered that check (or CheckedAt >= that run's start), is at most 1 hour old, and Kind, check id and subject id all match. Otherwise 409 with a plain reason ("Run the check again; this finding is old.").
2. The audit row is never lost and timeouts line up (doctor/fixes/engine.go). Write the audit row with context.WithoutCancel(ctx) plus a 10 s timeout; log at error level if it fails (never `_ = err`). The fix timeout is per action and at least the agent wait in agentlink/fixes.go (clean disk 30 min, reconnect 12 min, others keep 3 min).
Also (doc truth): machines spec R5.91 must say the controller adapter that lets the console start Start engine / Clean disk / Reconnect is NOT built yet (planned with the Doctor port); remove the claim that the controller already asks another agent. Fix the manual-steps text that says clean-up removes things "older than 7 days" so it matches the code (all unused images and build cache).
Tests: unit tests for an old finding (409), a Kind mismatch (409), a finding from the latest run (ok), audit written after a timed-out fix. Change note with docs_fold.py on the doctor feature. Rebuild generated docs at the CI pin if they change.
Checks: go test -race on touched packages, golangci-lint, docs_check.py --strict, pre-push hook. Push CRSP605-integration (never force). No PR.
Final message: READY or NOT READY, head sha, what changed, tests.
