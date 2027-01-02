# CRSP966 to CRSP968: report

## Brief
One build agent. Design: `docs/work/CRSP950/design.md` (branch `CRSP950-work-notes`), rows 1 to 3.
Branch `CRSP966-home-disk`, draft PR 1200. Do not mark ready, do not merge.

- CRSP966: empty the runner home after the last job of a pool container; each job its own HOME; never report cleaned when it was not.
- CRSP967: measure the work area; `home_full` at 10 GiB for new jobs; stop one running job only under 5 GB free (most growth in 10 minutes); under 10 GB free no new jobs.
- CRSP968: read the smaller of the disks that matter; `disk_unknown` when unreadable.
- Unchanged: one container per repository.

## Result
READY (draft PR 1200, head 1a3a08c0: main with RELEASE-205 merged in, requirements now R5.243 to R5.245; gate PASS on it; real-Docker tests last run before the merge). Not marked ready, not merged.

- Branch gate: PASS on the head.
- `go test` for backend, dockercompact, agent, doctor, machines, runnercache, cmd/crsp: pass.
- Real Docker: `TestRealEngineHomeStaysFlat`, `TestRealEngineStopJob` pass.
- Lint (Linux and GOOS=windows) for backend and dockercompact: 0 issues. `docs_check.py`: 0 errors.

## Not verified
- The stop words in a real GitHub Actions job log.
- Windows disk reading and Docker disk files on real Windows.
- The new wait words on a console screen. No machine was measured.

## Differs from the design
- `agent/gate.go`, `machines/taking.go`, `runnercache/disk_windows.go` unchanged: the new reasons are per-job waits of the container backend; the machine's `accepting` answer is unchanged.
- No channel carries a per-job stop reason to the console.
- A killed process stays as a zombie under `sleep infinity` (PID 1) until the container goes; the real tests count live processes only.

## After RELEASE-206
Head 8f0f0c46 (main merged again). The first gate run failed in `images/` (supervisor script tests `TestSupervisorWritesItsBeatEveryTick`, `TestSupervisorLoadsItsNewCopyOnlyWhileNoRunnerHasAJob`, no diff from this PR there); 3 runs of the package alone passed, and the gate rerun passed. These two look sensitive to load.
