# LOOK157 report (port plan P5: runs and jobs data, History search)

Backend only. Branch `LOOK157-runs-data` off main.

## Built
- Migration 00058: side tables `run_meta` (title, actor, pull request title by run) and `job_progress` (steps total, current step, failed step). No backfill; older rows show the fields empty.
- Job: `run_title`, `actor`, `pull_request_title`, `step_current`, `steps_total`, `failed_step`, `failure_summary`. RunItem: `title`, `actor`, `pull_request_title`, `failed_step` per job.
- Run words come from the REST runs list and a parsed `workflow_run` webhook (`workflow_job` carries no title or actor).
- Wait reasons `fork_approval`, `reviewer`, `concurrency` (recorder maps waiting to reviewer, pending to concurrency).
- LiveEvent `source` (`runner` when the job has machine and runner, else `github`).
- `q` (max 200) and `label` on listJobs and exportJobs; `by=result|day` on job groups; cursor paging kept.
- `GET /runs/{id}/annotations`, `GET /runs/{id}/artifacts`, `GET /runs/{id}/artifacts/{aid}/download` (302 or 409 `needs_permission`). Package `internal/runfiles`. `stubs_p5.go` removed.
- Owner questions: Q-R2 display title and actor implemented; Q-R5 GitHub run id and crsp job id; Q-N6 grant flow with "not available" fallback; Q-N10 server-side `q`.

## Tests
`go test -race ./internal/... ./cmd/...` green; golangci-lint v2.15.0 0 issues; `docs_check.py --strict` 0 errors, 0 warnings. New: `internal/api/contract_p5_test.go`, `internal/store/jobsdata_p5_test.go`, `internal/runfiles/runfiles_test.go`, `internal/github/webhook_run_test.go`, hub source test. Query-count budget test kept within its limits (decorate is one joined query).

## Files outside the owned set
`internal/github/*` (github.go, rest_install.go, webhook.go, webhook_run.go, run_files.go), `internal/events/*`, `internal/store/*`, `internal/jobsdata/*`, `cmd/crsp/jobsdata_wiring.go`, `cmd/crsp/areas_wiring.go`, `internal/api/server.go`, `internal/api/handlers_jobstats.go`, docs of observability, github-integration, scheduling, cli (change notes and generated index).

## Parity / e2e
Parity list: n/a (backend). e2e diffs: none.

## Open questions
1. App manifest does not subscribe to `workflow_run`: webhook titles and actors arrive only through REST polling until the owner adds the event.
2. `fork_approval` has no producer (a fork-approval run has no job rows); `WaitDetail` unfilled.
3. LiveEvent `source` is a heuristic; confirm.
4. `checks_read` is not in the contract's optional-permission enum, so annotations answer 200 `available:false` with `missing_permission`.
5. For `pull_request` runs the pull request title equals the run display title.
