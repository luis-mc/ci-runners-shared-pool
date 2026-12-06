# LOOK159 report (port plan P7): run actions, commit checks, run notices

Branch `LOOK159-run-actions` off origin/main. Backend only; no e2e specs.

## Built
- `POST /runs/{runId}/rerun` scope failed|all|job + debug; `debug` on `rerunJob`; `RerunResult.attempt`; `POST /runs/{runId}/force-cancel`. 409 `needs_permission` through the grant flow.
- `GET /commits/{sha}/checks`: check runs + statuses, required from branch protection when readable, external flag, run/job links; degrades with `missing_permissions` (Q-R2).
- `run.failed` / `run.recovered` in `internal/notify` (`Service.RunFinished`).
- Audit rows: run.rerun, run.cancel, run.force_cancel. `stubs_p7.go` removed.

## Owner questions
Q-R2: owner answer (05 Dec): ask all permissions at once; commit checks degrade by listing missing permissions. Q-R4: keep the text (UI task).

## Not in my files
The run-completion source that calls `notify.Service.RunFinished` (webhook/poller wiring in `cmd/crsp/notify_wiring.go`) and any new grant card for `checks: read` etc. are outside the owned files.
