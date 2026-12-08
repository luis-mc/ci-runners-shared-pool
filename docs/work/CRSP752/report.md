# CRSP752 report: Analytics endpoints (RELEASE-131)

Branch CRSP752-analytics-apis off origin/CRSP744-integration. Draft PR #916.

## Done
1. Setup. 2. Contract (final shapes): docs/work/CRSP752/contract.md.
3. Suggestions: analytics package, migration 00060 (analytics_suggestion_state), store, handlers, wiring. Built from the open insight findings; no kind without a finding.
4. Run elsewhere: pool candidates from the pool's own runs (>= 5 on a machine), honest unknown with a reason.
5. Failure causes: same classifier as getInsightFailureCauses, runner detail runner_lost / machine_offline / setup_step, by repository.
6. OpenAPI + Go gen + client + TS types; roles in authz.go; contract_test list; spec R5.121 + change note.

## Checks
golangci-lint ./apps/controller/... 0 issues; go test -race analytics, store (-short), cmd/crsp, api (analytics, contract, authz) pass.
