Release RELEASE-85 (task CRSP454), group C: controller performance, tasks CRSP439, CRSP441, CRSP443, CRSP444 in that order. effort: medium. Repo luis-mc/ci-runners-shared-pool. Branch CRSP439-controller-perf from origin/main.
FIRST: `git fetch origin CRSP383-work-notes && git show origin/CRSP383-work-notes:docs/work/agent-common.md` and follow its rules (setup, no attribution, gh api REST). Install gitleaks before your first push: curl -sSfL https://github.com/gitleaks/gitleaks/releases/download/v8.30.1/gitleaks_8.30.1_linux_x64.tar.gz, sha256 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb, binary into ~/bin on PATH. Install golangci-lint v2.15.0 with GOTOOLCHAIN=go1.27.4 before the first push; the hook's `G1 5 breaks` and `G4 5 breaks` lines are known output, the real failure is a line that says FAIL. Push in the foreground with a 10-minute timeout, and never end your turn while a push runs.
Background (read it): `git fetch origin CRSP438-performance-notes` and read docs/work/CRSP438/performance-audit.md and docs/work/CRSP438/brief-performance.md from that branch (`git show origin/CRSP438-performance-notes:<path>`). Never merge that branch and never copy docs/work files onto your branch.
Rules: every finding is a claim from reading controller 0.1.39; confirm it in the current code first, and if the code no longer matches, say so and do not invent a fix. Every fix has a test that fails before and passes after; no sleeps in tests; per-test timeout at most 10 s. Never touch .gitleaksignore, .gitleaks.toml, a hook, a guard or a known list; never --no-verify; never raise a budget number. A behaviour change updates its feature spec in the same branch with a change note (docs_fold.py note from a clone of https://github.com/luis-mc/dev-standards, claude/plugins/docs/scripts); then docs_check.py --strict green. New user-visible words go to docs/design-system/next-version content, with a CHANGES entry. UI changes use the shared @crsp/ui parts only (AGENTS.md checklist). Contract changes in packages/contract/openapi.yaml: regenerate the generated code. Open ONE draft PR to main (title starts with your task ids), never mark it ready, never merge. Write a report in the PR body: per task, what you confirmed, what you changed, tests, measured numbers, anything not done. Final answer: READY or NOT READY, PR number, head sha.

Your spec (from the release plan):

## 6. Group C: controller performance

### CRSP439: the runners list never calls GitHub inside a request

- `internal/runners/view.go:164-246` (`ListView`, called from `internal/api/handlers_runners.go:203`) calls `githubList` once per runner scope, in sequence, with no cache.
- Change: a per-scope cache in the runners area holding the last GitHub list and its ETag.
  - Filled and refreshed in the background: on start, on the webhook events that change runners (`workflow_job` and the runner registration paths the controller itself performs: it knows when it registers or removes a runner, so it updates the cache entry directly), and by a slow sweep (one scope at a time, conditional request with the ETag, so an unchanged scope costs no rate budget; suggested 60 s per full sweep, capped at 4 concurrent calls).
  - `ListView` reads only the cache and the store. It returns at once with what it has and the age of each scope's data ("as of"), so the screen can show a stale mark instead of waiting.
  - A scope never fetched yet is fetched once on demand with a 2 s budget; on timeout the list returns without that scope's GitHub state and says so.
  - Bounded: entries for scopes that no longer have runners are dropped.
- A `runner.state` event must not be published by the sweep unless something changed (else finding 2's loop starts again).
- Tests: `ListView` with a GitHub fake that counts calls: zero calls on a warm cache; 304 keeps the entry; a registration updates the entry without a list call; a slow fake does not slow the request past the budget.
- Spec: the runner pool spec where the list is described: the list shows GitHub state from the last refresh, with its age. Change note.

### CRSP441: Groups and Stats in SQL, bounded

- `internal/store/jobsdata_read.go:558-562` (Groups: all rows of 90 days into Go), `:668-675` and `:726-730` (Stats: all done rows of 30 days, twice), `internal/api/handlers_jobstats.go:32-37`.
- Change:
  - Groups: `GROUP BY` in SQL with counts and sums; percentiles either with a window query per group or from a bounded sample per group (state which; the numbers shown must match today's within rounding, proven by a test on fixed data).
  - Stats: counts, averages and the hour grid by `GROUP BY` in SQL in one pass.
  - `forecast_points`: cap at 500 points, newest kept, older ones bucketed (one point per hour or day); the response says it is sampled. Check how the console draws the forecast before choosing the bucket.
  - Both use the read pool (the 8-connection `query_only` pool), not `s.db`.
  - Add an index only if `EXPLAIN QUERY PLAN` on the new queries shows a scan the existing indexes (`migrations/00046_list_indexes.sql`) do not cover; a new migration file, never an edited one.
- Target: the stats response under 50 KB at 5,000 jobs a month; each call under 200 ms on a database with 15,000 job rows. Add a bench test beside `store/insights_bench_test.go` that builds that database and checks the time.
- Contract: `forecast_points` documents the cap; regenerate.
- Tests: fixed data set, old and new results equal; the 15,000 row bench; response size check.

### CRSP443: batched reads

- `internal/machines/settings.go:54-60`: `view` runs `GetSettings` and `OpenChange` per machine. Replace with two batched queries for all machines (sqlc: `WHERE machine_id IN (sqlc.slice(...))`) and a map lookup.
- `internal/runners/view.go:170-176`: `GetMachine` per distinct machine: one batched read.
- Tests: a query-counting wrapper on the store in a test: 50 machines give a constant number of queries.

### CRSP444: event hub ring

- `internal/events/hub.go:131-142` (`prune`) reallocates the ring on every publish once full.
- Change: a fixed-size circular buffer (head index and count), or re-slice and compact only when the dead prefix passes half the capacity. Replay by sequence number and by age must behave exactly as today.
- Tests: the existing hub tests stay green; add one that publishes 10,000 events and checks replay content and that allocations per publish are zero (`testing.AllocsPerRun`).


Checks before READY: go test ./apps/controller/... (with the new bench), golangci-lint, the e2e runners and jobs specs (`go tool task build` first, then npx playwright test <files>). Another agent (group D) changes apps/controller-console only; you own apps/controller and packages/contract for the stats response.