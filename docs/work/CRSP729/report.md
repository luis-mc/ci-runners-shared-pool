# CRSP729 report: run-wide log search

Status: READY (2026-12-07). Branch CRSP729-log-search on CRSP728-insight-apis (rebased onto 034a0634).

Endpoint: GET /api/v1/runs/{runId}/log-search?q=<text>[&attempt=N] (searchRunLog, x-auth user, viewers may read, 60/min/user).
Response RunLogSearch: query, hits[], truncated, jobs[].
Hit: job_id, job_name, step_number, step_name, line (inside the step, as getJobLog), text, match_start, match_end (UTF-16 offsets), line_cut.
Job row: job_id, job_name, state (searched|running|expired|failed|skipped), hits, capped, log_cut.
Bounds: q 1..200 chars (else 400); 100 hits in all, 20 per job; 15 s for the run; line text cut to 400 chars around the match; log read limit 32 MiB (existing cache). Plain text, case-insensitive, no regex. Unknown run/attempt 404. Missing actions:read 409 needs_permission (same as getJobLog). 501 when JobLog is not wired or cannot search.
Not-done jobs are listed as running and not read (no GitHub call).
Code: joblog.Service.Search (search.go, Get refactored onto open()), api/handlers_runlogsearch.go, authz entry, contract block, regenerated gen/client/TS.
Docs: observability R5.83, change note CRSP729, docs_index build, docs_check --strict 0/0.
Note: R5.83 may collide with CRSP728's recommendations spec number; renumber at the join.
