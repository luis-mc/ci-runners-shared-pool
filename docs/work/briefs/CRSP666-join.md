# CRSP666 join: RELEASE-112 integration branch

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup (Node 24, GOTOOLCHAIN=go1.27.4, golangci-lint v2.15.0 built with go1.27.4, gitleaks, `git config core.hooksPath .githooks`, `git fetch --unshallow`). Docs tools: dev-standards pinned at db9a623 (`claude/plugins/docs/scripts`).

1. `git fetch origin && git checkout -b CRSP666-integration origin/CRSP666-integration` (equals origin/main 03d01ab1).
2. Merge with `--no-ff`, in this order, message `CRSP666: join <branch>`: origin/CRSP663-job-ingestion, origin/CRSP664-runner-lifecycle, origin/CRSP665-console-truth, origin/CRSP667-cli-tables.
   Known conflicts (at CRSP665): `docs/design-system/next-version/CHANGES.md` keep BOTH lines (CRSP664 then CRSP665); `docs/design-system/next-version/review-visuals/index.html` take either side then regenerate with `design_system.py visuals next-version`.
3. Rebuild generated docs `docs_index.py build`; `docs_check.py --strict` must be 0/0. Commit any regenerated file.
4. Checks: `go build ./...`; go test -race on every Go package the four branches touched; console `tsc`, eslint, full vitest of apps/controller-console; golangci-lint. Fix only join breakage (two branches' changes that do not fit together); keep each task's behaviour. Never weaken a test.
5. `git push origin CRSP666-integration` (fast-forward from 03d01ab1; never force). Never --no-verify. No docs/work file in the branch. No AI attribution.
Final message: READY or NOT READY, head sha, conflicts and how resolved, tests run with results.
