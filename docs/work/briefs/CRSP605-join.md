```delivery
task: CRSP605 join (RELEASE-107)
branch: CRSP605-integration
eta: 22:50 UTC (setup 10 min, 8 merges + conflicts 20 min, Help edits 5 min, local checks 15 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (toolchain, gitleaks, golangci-lint, hooks, no attribution). Push the branch after every merge step.

Make branch `CRSP605-integration` off origin/main and merge with `git merge --no-ff`, in this order:
origin/CRSP606-runner-pause-drain (#764), origin/CRSP610-rerun-cancel-shortest (#762), origin/CRSP607-repo-actions-runs-on (#763), origin/CRSP609-agent-fix-actions (#761), origin/CRSP608-doctor-fix-engine (#766), origin/LOOK130-settings-list (#765), origin/LOOK131-audit-sentences-ui (#768), origin/LOOK132-help-rewrite (#767).
- Generated docs conflicts (docs/index.html, docs/llms.txt, docs/features/index.md, docs/architecture/decisions.md, docs/docs-map.json, docs/reference/): take either side, then rebuild with docs_index.py build from the dev-standards pin CI uses (.github/workflows/dev-standards.yml line `ref:`). Header must match that pin's version.
- openapi.yaml / generated API code / agent.proto: keep both sides' additions, rerun codegen (`bash scripts/ci/codegen-drift.sh` must say none).
- e2e/tests/web-console/proto-data-r2.ts and scripts/design/parity/*: keep both sides' additions.
- scripts/ci/e2e-weights.json: keep every entry whose file exists; no entry for a missing file.
- Remove every docs/work/* file from the branch.

Owner decisions to apply in this join (small, Help page only, LOOK132 files):
- D207: Help "Add a machine" shows the steps and a link to Setup > Add a machine; no install command block.
- D208: Words tab keeps the prototype's 8 words; drop "Run elsewhere". Limits stay a range.
- Keep the Help runs-on line as the pool's real labels (D206) and current link targets (D213).
Update the Help e2e/vitest assertions you change so each names the prototype detail it checks; never weaken a spec. Add a docs_fold.py change note on the web-console feature for the Help change.

Checks: console typecheck, lint, vitest for touched packages, go build ./... , go vet and go test -race for touched Go packages, golangci-lint, docs_check.py --strict, codegen drift, pre-push hook (it runs the local e2e gate for changed specs). Push CRSP605-integration. Do NOT open a PR; the orchestrator opens the ready PR.
Final message: READY or NOT READY, head sha, merge list, conflicts and how resolved, checks, anything left for the orchestrator.
