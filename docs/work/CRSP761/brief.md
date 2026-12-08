# CRSP761: Analytics data the prototype needs (RELEASE-134, owner D405 "Both")

Base `origin/CRSP752-analytics-apis` (the analytics endpoints, in RELEASE-131). Branch `CRSP761-analytics-data`, draft PR with base `CRSP752-analytics-apis` (retargeted after RELEASE-131 merges). API only; console screens are CRSP763.

From the Analytics port (PR #912 "API gaps"):
1. **Re-run data on Run failures.** Per failure group: how many failed jobs were re-run, how many re-runs passed (flaky), and the last re-run's result and time. From the jobs store (run attempt numbers). Add to `AnalyticsFailureCauses` (or its rows) in the contract.
2. **Hourly stats for the 24 h range.** The stats are per day only, so 24 h shows one bar. Let the stats endpoints the Analytics charts use take `bucket=hour` (allowed when the range is 24 h or less; default stays day), returning 24 hourly points.
3. Keep suggestion minutes **per week** (owner D406): no change.
4. Not here: "Move to the pool" endpoint (D404, its own task later).

Store queries must be indexed and bounded (no full-table scans for thousands of runs); add the index migration if needed. go test -race on analytics, store (-short), api.

## Rules
- Toolchain: Node 24, pnpm; Go with GOTOOLCHAIN=go1.27.4; golangci-lint as in CI.
- First: create the branch, push it, open the draft PR, then work. Write your report in docs/work/<TASK>/report.md on your branch, keep it current, push after every step.
- Test only what you touch (go test -race on touched packages, vitest on touched files, typecheck, lint). Run `python3 scripts/delivery/branch_gate.py --base-ref <your base>` before READY.
- Contract first: change `packages/contract/openapi.yaml`, regenerate Go and TS types with the repo scripts, never hand-edit generated files.
- Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml; fake secrets built at run time. No AI attribution, no Co-Authored-By.
- Feature spec + change note (docs_fold.py note) in the same branch for behaviour changes; docs_check before READY.
- Final message first line READY or NOT READY, then what changed, tests run, and anything left.
