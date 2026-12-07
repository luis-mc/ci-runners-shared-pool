# CRSP728 report: insight APIs for the console

Status: READY for parts 1, 2 and 4. Parts 3 (run-wide log search) and 5 (recommendations) moved to CRSP729 and CRSP730 by the coordinator; not built here.
Branch CRSP728-insight-apis off main d0e7901 (v0.1.74). Draft PR #889.

## Endpoints

1. GET /api/v1/repositories/activity (getRepositoryActivity, user). Query: window_hours 1..168 (24), repository_id, limit 1..200 (100).
   Response RepositoryActivityList {items[RepositoryActivity], window_hours, total, truncated, generated_at}. Item: repository_id, repository, state active|waiting|idle, runs_active, runs_waiting, jobs_running, jobs_waiting, jobs_finished, jobs_failed, last_runs[{run_id, attempt, result, created_at}] (10, newest first), pass_rate 0..1 (absent without runs).
2. GET /api/v1/runs gains q (<=200 chars, every word in title, PR title, actor, repository, workflow name, branch or head sha), workflow (name, exact, nocase), actor (login, exact, nocase). Server-side before paging and total; 400 on a too long value. Indexed: runs(workflow_name), run_meta(actor), runs(repository_id, created_at).
4. GET /api/v1/jobs/{jobId}/usage-facts (getJobUsageFacts, user). Response JobUsageFacts {job_id, disk_written_bytes?, machine_load_at_start? {at, cpu_pct?, memory_pct?}, runner_prepared? {seconds?, kind? fresh|reused}}. Absent means not recorded (older jobs, no pool slot, no agent count), never 0. 404 unknown job.
   Recording: scheduler slot fact now carries the machine's CurrentLoad (stored in job_usage, first slot wins); the agent counts bytes written (cgroup io.stat wbytes, Job Object WriteTransferCount) and sends it on the final JobResourceSamples (proto field disk_written_bytes = 10, needs no protocol bump: 0 = unknown); runner_prepared = StartedAt - SlotAt from the job row, kind from runner kind.

All three need only a signed-in user (viewer or more); 501 when the reader lacks the optional half.

## TS types for the console adapter (packages/contract/ts/generated/schema.d.ts)
components["schemas"]["RepositoryActivityList"], ["RepositoryActivity"], ["RepositoryLastRun"], ["JobUsageFacts"], ["MachineLoadAtStart"], ["RunnerPrepared"]; operations getRepositoryActivity, getJobUsageFacts, listRuns (query q, workflow, actor).

## Files
Contract: packages/contract/openapi.yaml, ts/generated/schema.d.ts, apps/controller/internal/api/gen + client (codegen). Proto: packages/contract/proto/agent/v1/agent.proto and gen/agent/v1/agent.pb.go.
Go: api/handlers_activity.go, handlers_runs.go, authz.go; jobsdata/insight.go, types.go, ingest/recorder.go; store/jobsdata_insight.go, jobsdata_read.go, jobsdata_p5.go, insights_peaks.go, migrations/00059_insight_apis.sql; agent/jobsample/*, agent/jobsample_link.go; agentlink/insights.go; insights/capacity/resources.go; cmd/crsp/jobsdata_wiring.go.
Docs: docs/features/observability/spec.md (R5.80 to R5.82) and change notes for observability, ci-run-insights, cli, machines.

## Checks (local, no CI run)
go build ./..., go vet ./apps/controller/..., golangci-lint (0 issues), go test ./apps/controller/... -short (5069 passed), contract typecheck, docs_check (0 errors), pre-push gates.
Tests: store (activity counts and strip, index plans, run filters, usage round trip and merge and prune, AddBatch disk), handlers (params, limits, roles, 501, 404, absent facts), agent (io.stat sum, job object, outcome to wire), ingest and wiring (load at slot).

## Notes
- Run `q` is a LIKE scan over rows the other filters leave: send it with repository_id or a time range on a long history.
- Linux/Windows agents measure disk; macOS/process-tree runners report none (absent).
- Merge note for CRSP729/730: openapi blocks are separate (repositories/activity before /runs, usage-facts before /jobs/{jobId}/log; schemas before RunPage). Migration number 00059 is taken here.
