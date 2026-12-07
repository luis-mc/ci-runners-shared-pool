# CRSP738 report (NOT READY, work in progress)

Continues CRSP737 (branch CRSP737-r129-e2e) to make the RELEASE-129 e2e suite green, then push the join CRSP724-integration.

## Start (2026-12-07)
- Setup per agent-common.md: Node 24, hooksPath, pnpm install, gitleaks 8.30.1, golangci-lint v2.15.0 (go1.27.4), ~/bin first on PATH.
- Branch from origin/CRSP737-r129-e2e. Orchestrator patch: commit 1 skipped (`git am --skip`, its hooks.ts hunk is already in CRSP737), commit 2 (37 specs on new routes) applied clean.
- Early push: made from a state WITHOUT the spec commit, because scripts/delivery/e2e_push_check.py refuses a push that changes *.spec.* until .delivery/gate-result.json shows them passed. The spec commit is re-applied locally on top and pushed after the full gate passes.

## Fix table
(spec -> class -> fix; filled as work proceeds)
