# OPS113 report (branch OPS113-gate-green, rides RELEASE-155 / OPS112)

Status: in progress. Box: 4 cores (nproc 4), go1.27.5, `go test -short`.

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
