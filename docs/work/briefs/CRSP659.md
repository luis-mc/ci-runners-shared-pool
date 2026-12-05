# CRSP659: RELEASE-111 join (CRSP657 hotfix on top of RELEASE-108)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup.

Goal: branch `CRSP659-integration` = `origin/CRSP622-integration` (RELEASE-108, head 7d1285ac, in CI now; do not push to it) + `origin/CRSP657-repos-list-truly-async` (PR #796, READY). RELEASE-108 will squash-merge into main with the same tree, so later merging main into this branch is trivial.

1. `git checkout -b CRSP659-integration origin/CRSP622-integration && git merge --no-ff origin/CRSP657-repos-list-truly-async`.
2. Conflicts:
   - `apps/controller/internal/repos/needs.go`: RELEASE-108 (CRSP630) split `needsMatched` into `needsMatchedAs(ctx, repoID, asOn bool)` that also judges a pool-off repo as if on (calls `fillLayers` twice). CRSP657 added `needsMatchedWith(ctx, repoID, cached bool)` and gave `fillLayers` a `cached` parameter so list rows never ask an agent. Keep BOTH: one function `needsMatchedAs(ctx, repoID, asOn, cached bool)` with RELEASE-108's switch, passing `cached` to both `fillLayers` calls. Update every caller from both sides (grep `needsMatchedWith\|needsMatchedAs\|fillLayers(`): list/summary paths pass cached=true (CRSP657), Review/turn-on/Check paths pass cached=false. Keep CRSP657's tests and CRSP630's tests; both must pass.
   - Generated docs (`docs/index.html`, `docs/design-system/next-version/review-visuals/index.html`, `docs/features/index.md` etc.): take either side, then rebuild with dev-standards pinned `db9a623` (`docs_index.py build`, `design_system.py visuals next-version`) and run `docs_check.py --strict` with full history (`git fetch --unshallow`): 0 errors, 0 warnings. Keep CHANGES.md entries of both sides (never drop lines).
3. Tests: `go build ./...`, `go test -race -count=1 ./apps/controller/internal/repos/ ./apps/controller/internal/api/ ./apps/controller/internal/poollayers/ ./apps/controller/internal/needs/`; console vitest for `src/api src/screens/runners src/screens/repositories src/screens/setup` ; tsc; eslint touched.
4. Push `CRSP659-integration` (new branch). Do NOT open a PR and never push to CRSP622-integration or main. No AI attribution, never --no-verify, never force-push, never touch .gitleaksignore/.gitleaks.toml. No docs/work file in the branch.

Final message: READY or NOT READY, head sha, how needs.go was resolved (callers and their cached/asOn values), tests run.
