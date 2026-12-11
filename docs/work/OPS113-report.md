# OPS113 report (branch OPS113-gate-green, rides RELEASE-155 / OPS112)

Status: gate PASS (all 19 steps, `branch_gate.py --no-publish`, unit-go 27.9 s). Box: 4 cores (nproc 4), go1.27.5, `go test -short`.

## Changes
1. test-cost-lint (5 findings + 1 stale baseline entry)
   - frame-slots, page-start: `networkidle` wait replaced by the ready signal (header, then the first title).
   - page-start, pool-views, topbar: the test loops moved inside one test each; every assertion kept, each check
     carries its layout/width/page/tab in the assertion message.
   - baseline: `--prune-baseline` removed the 1 stale entry; nothing added.
2. unit-go 10 s budget
   - images: every test runs `t.Parallel()` (all tests use their own TempDir).
   - store: schema migrated once per test binary (copy of one file) for `OpenForTests`; the test helpers use
     `OpenForTests`; list/plan/stat seeds are built once and copied, bulk loads build indexes after the insert; under
     `-short` the list test seeds 4,000 runs / 40,000 jobs (full size without `-short`) and takes one measured round;
     limits unchanged.
   - agent: the power test moves the gate's clock past the 5 s power-reading cache instead of waiting for it.
   - backend/sys: pipe-wait test uses 1 s ctx and 300 ms wait delay (was 3 s / 1 s).
   - packaging/hooks: the crsp test binary is linked with `-s -w`.
3. Flaky TestRepositoryTrialOverHTTP (and ~20 other API tests under load)
   - cause: `Service.SyncInBackground` registered its sync inside the new goroutine, so a list call could return
     before `SyncRunning()` was true; the test harness then read once and saw an empty list (404 on the repository).
   - fix: `startSync` registers the sync before it returns (`Sync` and `SyncInBackground` share it).
   - `TestRepositoryListShowsStoredRowsWhileGitHubRefreshes`: waits for the running sync to end before it holds GitHub.

## Times (go test -short -count=1, this box: nproc 4, one package alone / in `./...` with -timeout 10s)
| package | before | after |
|---|---|---|
| images | 16.3 s alone, 17.0 s in ./... (timed out at 10 s) | ~4.8 s alone, ~5.3 s in ./... |
| apps/controller/internal/store | 26.5 s alone, 27.7 s in ./... | ~6-7 s alone, ~8.4 s in ./... |
| apps/controller/internal/agent | 9.0 s | ~3.9 s |
| apps/controller/internal/backend/sys | 5.0 s | ~1.6 s |
| packaging/hooks | 4.5-9.9 s | ~4.1 s |
| apps/controller/internal/api | 7.2 s (failed under load) | ~5.1 s, passes |
Two full `go test -short -count=1 -timeout 10s ./...` runs after the changes: no failure, slowest package store 8.4 s.

## Flaky TestRepositoryTrialOverHTTP
- Before (main), `-race -count=50`, 8 processes at once: 5 failures of 400 runs ("404 not found" on the first list).
- After, same load: 0 of 400. `-race -count=50` alone: ok (also 6 repeats). Other API tests that failed the same way
  under 4 concurrent processes on main now pass 12 of 12 process runs.
