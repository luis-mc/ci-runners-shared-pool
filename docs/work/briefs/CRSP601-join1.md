```delivery
task: CRSP601 join part 1 (RELEASE-106)
branch: CRSP601-integration
eta: 19:55 UTC (setup 10 min, merges + conflicts 20 min, local checks 15 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (toolchain, gitleaks, golangci-lint, hooks, no attribution).

Make branch `CRSP601-integration` off origin/main and merge, in this order, with `git merge --no-ff`: origin/CRSP602-port-api-contract (#757), origin/CRSP603-port-audit-sentences (#756), origin/CRSP604-port-analytics-range (#753), origin/LOOK129-port-route-split (#755), origin/LOOK128-port-parity-harness (#754).
- Conflicts in generated docs (docs/index.html, docs/llms.txt, docs/features/index.md, docs/architecture/decisions.md, docs/docs-map.json, docs/reference/): take either side, then rebuild with docs_index.py build from the dev-standards pin CI uses (.github/workflows/dev-standards.yml, db9a623...). Conflicts in openapi.yaml / generated API code: keep both sides' additions, rerun codegen.
- Remove every docs/work/* file from the branch (they never go to main).
- LOOK129 left an e2e spec split in the PR #755 body (`gh pr view 755 --json body`): delete e2e/tests/web-console/flows.spec.ts, add flows-machines.spec.ts and flows-repos.spec.ts exactly as given there (assertions unchanged), replace the flows.spec.ts entry in scripts/ci/e2e-weights.json with the two new files (split its weight by test count 7/8). If agent-common forbids pushing spec files from a cloud sandbox, do NOT push them: put the final file texts in docs/work/CRSP601-join-report.md on branch CRSP601-work (not the integration branch) and say so.
- LOOK128 left a parity.spec.ts text in the PR #754 body: same rule as above.
- Checks: console typecheck, lint, vitest for touched packages, go build ./... and go vet for touched Go packages, docs_check.py --strict, pre-push hook. Push CRSP601-integration. Do NOT open a PR (the orchestrator opens the one ready PR after LOOK126/LOOK127 join).
Final message: READY or NOT READY, head sha, merge list, conflicts and how resolved, checks, anything left for the orchestrator.
