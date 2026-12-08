# CRSP761 report
Status: code, tests and docs done; gate and push in progress.

Choices (owner away, recommended option taken):
- "Failure group" = the cause rows of getAnalyticsFailureCauses (code, flaky, runner, cancelled). `reruns` sits on each row.
- Hourly stats go on `getJobStats` (the stats route the Analytics charts use) as `bucket=hour`, days=1 only; points in `days` with RFC3339 hour start; `bucket` echoed.
- Re-runs are read from attempts created in range + 1 day (existing window); no migration (jobs_created, jobs_state_completed indexes exist).
