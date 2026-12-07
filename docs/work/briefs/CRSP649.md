# CRSP649: join RELEASE-109 (CRSP623-integration) off main, code-only

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup (Node 24, GOTOOLCHAIN go1.27.4, golangci-lint v2.15.0 BUILT with go1.27.4 into ~/bin before any push, gitleaks 8.30.1, `pnpm install --frozen-lockfile`, `git config core.hooksPath .githooks`).

1. `git fetch origin main CRSP619-fixit-adapter CRSP645-repos-never-hang`; `git checkout -B CRSP623-integration origin/main`; push it at once (`git push -u origin CRSP623-integration`).
2. Merge (no fast-forward, default message) origin/CRSP619-fixit-adapter, then origin/CRSP645-repos-never-hang. Resolve conflicts keeping both sides' behaviour; never change a file under `e2e/`. If a conflict needs an e2e change, stop and report NOT READY.
3. If generated files (agent.pb.go etc.) conflict, regenerate (`go tool buf generate`).
4. Main's dev-standards is red with T2 warnings for `docs/features/cli/spec.md` and `docs/features/dependency-setup/spec.md` (code changed 2026-12-05 after last_verified 2026-12-04). Read the changed code against each spec; if the spec is still true, set its `last_verified` front-matter date to today; if not, fix the spec text first.
5. Last: clone https://github.com/luis-mc/dev-standards at db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7, run `python3 claude/plugins/docs/scripts/docs_index.py build`, `design_system.py visuals next-version --apply` if present, then `docs_check.py --strict` must show 0 errors and 0 warnings (run `git fetch --unshallow` first). Commit `RELEASE-109: rebuild generated docs. Docs: none, generated files only`.
6. Run vitest for touched console folders and `go test` for touched Go packages; `go build ./...`.
7. Push once (never --no-verify, never force). Do NOT open a PR; the orchestrator opens it.

Rules: repo is public; no security detail; never touch .gitleaksignore/.gitleaks.toml; no AI attribution or Co-Authored-By; do not edit docs/work into this branch. Final message: READY or NOT READY, head sha, conflicts and how resolved, tests run.
