# CRSP660: RELEASE-110 join (CRSP624)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup (Node 24, GOTOOLCHAIN=go1.27.4, golangci-lint v2.15.0 built with go1.27.4 into ~/bin, gitleaks, `git config core.hooksPath .githooks`, `git fetch --unshallow`).

Goal: branch `CRSP624-integration` = `origin/CRSP659-integration` (RELEASE-111, head 3410eb75, in CI now: do not push to it) plus these READY drafts, merged one at a time with `--no-ff`, in this order:
1. `CRSP614-org-policy` (#775)
2. `CRSP620-image-profiles` (#778) — conflicts with main today; resolve keeping both sides' behaviour
3. `CRSP638-needs-truth` (#789)
4. `CRSP641-turn-on-truth` (#788)
5. `CRSP639-pool-runner-truth` (#792)
6. `CRSP640-switch-pr-grant` (#790)
7. `CRSP643-pool-clean-workspace` (#791)
8. `LOOK135-dates-settings` (#780; LOOK135, LOOK136, LOOK143)
9. `CRSP658-settings-columns-look` (#797)

After each merge: `go build ./...` and the touched package tests. Code conflicts: keep both sides' behaviour; read both PRs' reports in their commit messages; if a conflict needs a product choice, stop and report NOT READY with the exact question. `apps/controller/internal/repos/needs.go` now has `needsMatchedAs(ctx, repoID, asOn, cached bool)` (RELEASE-111): keep it.
Docs: `docs/design-system/next-version/CHANGES.md` keeps every line of every side (never drop or empty it; renumber only if two entries share a C-number). Generated docs: rebuild at the end with dev-standards pinned `db9a623` (`docs_index.py build`, `design_system.py visuals next-version`) and `docs_check.py --strict` 0/0 with full history.

Final checks: `go test -race -count=1` on every Go package touched by the 9 branches; `pnpm vitest run packages/ui apps/controller-console`; tsc; eslint; gofmt; golangci-lint (the pre-push hook runs it).

Do NOT change any file under `e2e/` (the orchestrator adds the e2e edits locally afterwards). No docs/work file on the branch. Push `CRSP624-integration` (new branch). Open no PR. No AI attribution, never --no-verify, never force-push, never touch .gitleaksignore/.gitleaks.toml.

Final message: READY or NOT READY, head sha, each conflict and how it was resolved, tests run, and any e2e spec you expect to break (file:line, why).
