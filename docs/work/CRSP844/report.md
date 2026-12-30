# CRSP844, CRSP845, CRSP846 report

Branch `CRSP844-container-diagnostics`, draft PR #1147 (not ready, not merged).

## Files

- CRSP844 evidence: `backend/starterror.go` (StartError, text round trip), `backend/container/container.go` (start script waits 3 s for `./run.sh`; `startRunner`, `logTail`, `fail` reads the log before the rollback), `packages/contract/openapi.yaml` (`last_log`, `last_exit_code` on Runner) with regenerated Go and TS, `runners/types.go`, `memstore.go`, `durable.go`, `notify.go` (LogStore), `runners/jit.go` (reason is the one-line summary), `api/handlers_runners.go`. No UI change: the Runners page already draws `failed_reason`, which is now the one-line summary.
- CRSP845 caps: `backend/container/poolshare.go` (SplitShare, shareFor, alignPool, capTmpfsSizes), `container.go` ensurePool, `pool.go` (one line: tmpfs sizes capped after `workTmpfsArgs`; mount options untouched), `runners/types.go` + `jit.go` + `cmd/crsp/areas_adapters.go` (machine share from `RunnerBudget` when the owner set no pool size).
- CRSP846: `jobsvc/runtime.go` (`onNetwork` before disconnect).
- Docs: `docs/features/runners/spec.md` R5.27, `docs/features/runners/changes/CRSP844.md`, generated docs rebuilt.

## Root cause of memory 0 (CRSP845)

The spec carried a pool size only from the owner's pool settings (`PoolCPUs`, `PoolMemoryGiB`), which D824 removed from the UI, so both were 0. CPUs then came from `DefaultPoolCPUs` (60% of cores, 3 on 6 cores) for each pool container, and memory had no default at all. Now the machine share (same figures as the Runners pane) fills the spec and the backend splits it over the pools.

## Tests

New: `jobsvc` (4: no disconnect when not connected, connected pool disconnected, gone network quiet, failed start), `backend/starterror_test.go`, `container_test.go` (2: log kept and redacted, no-log error), `poolshare_test.go` (6: split never passes share, tmpfs sum <= memory, options kept, 3 pools inside share and memory never 0, old uncapped pool lowered, busy pool not lowered), `runners/crsp844_test.go` (3), `jit_test.go` (2), `api/handlers_runners_log_test.go`.
Changed test helpers: `jobsvc_test.go` fakeEngine (network members, inspect, disconnect error), `container/fake_test.go` (runner death, tail, docker update), `runners/fakes_test.go` (SetRunnerLog). No existing test was weakened, skipped or deleted; no owner decision changed an old test.

## Gate

`python3 scripts/delivery/branch_gate.py --base-ref origin/main --no-publish`: PASS (second run). First run failed once on `MachinePage.test.tsx` "lists one fault once" (CRSP828), a flaky web test: it failed then passed on two plain re-runs, and this diff touches no web code. Sandbox workarounds used and undone: systemd-detect-virt moved aside, chromium symlink, `task build`.
Pre-push needed Node 24 and gitleaks on PATH. The generated docs were stale once and were rebuilt with the pinned docs tool.

## CI

Dispatched `gh workflow run ci.yml --ref CRSP844-container-diagnostics` on head fd52bd0: run 52649008520, conclusion success, 38 jobs, none other than success or skipped.

## Notes for the owner

- `docs/work/CRSP844/report.md` is on the branch as asked; per AGENTS.md it must not go to main (drop it before merge).
- Not changed: tmpfs mount options (CRSP849). Pinned cpusets are unchanged by the share split (only `--cpus`/`--memory` are updated).
- A pool is lowered only when no job runs in it; otherwise it converges at its next runner start.
- The 3 second wait adds 3 s to every container runner start.
