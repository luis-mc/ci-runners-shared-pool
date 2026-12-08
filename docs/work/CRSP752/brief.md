# CRSP752 brief: Analytics controller endpoints (RELEASE-131)

Branch `CRSP752-analytics-apis` from `origin/CRSP744-integration`, task CRSP752. Draft PR to `CRSP744-integration`.

The prototype Analytics (`apps/ci-run-prototype/src/analytics215.tsx`, `analyticsdata.ts` on `origin/LOOK145-review-1207`) needs data the controller does not serve (CRSP746 ports the UI at the same time; owner chose real data for Doctor, D382; same here). Existing handlers: compare, insights, jobstats, savings.

## Work
1. Push `docs/work/CRSP752/contract.md` with the endpoint shapes within 30 min (CRSP746 reads it).
2. Suggestions: list from real job history (the kinds the prototype shows), each with id, kind, target, saving estimate and its basis; state per suggestion: applied, hidden until (7-day hide), shown again; POST apply / hide / show. Stored in the controller DB with a migration.
3. Run elsewhere: for each repository/job, which pool machines could take it and the expected time/cost change, from real history; honest unknown when there is no data.
4. Failure causes: split failed jobs into code, flaky (same commit passed on retry), runner (runner lost, machine offline, setup step), cancelled, from real run data.
5. Go table tests (max 20 cases per test, no sleeps), golangci-lint, OpenAPI/types, feature spec + change note.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup; docs pin db9a623). Report `docs/work/CRSP752/report.md` within 10 min, then after every step. Never stop for size. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never commit spec files, no AI attribution, never name third-party runner services, no literal addresses in Go. Final message first line READY or NOT READY.
