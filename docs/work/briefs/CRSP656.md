# CRSP656: merge main (RELEASE-109) into CRSP622-integration (RELEASE-108), push

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow its setup (Node 24, GOTOOLCHAIN go1.27.4, golangci-lint v2.15.0 BUILT with go1.27.4 into ~/bin BEFORE pushing, gitleaks 8.30.1, pnpm install --frozen-lockfile, hooksPath .githooks).

PR #794 (CRSP622-integration, head 8359ed03) conflicts with main after RELEASE-109 (#795, da532553). The orchestrator already resolved it locally (tests green) but could not push from its PC. Redo exactly:

1. `git fetch origin main CRSP622-integration CRSP629-layer-getting-ready CRSP630-review-as-on CRSP632-actions-write CRSP635-pool-volume-scope`; `git checkout -B CRSP622-integration origin/CRSP622-integration` (must be 8359ed03); `git merge --no-ff --no-edit origin/main`.
2. Conflicts and resolutions:
   - `apps/controller/internal/doctor/fixes/fixes_test.go`: keep BOTH sides. HEAD's block (coveredBackend + TestBackendRunsCoveredSoTheServiceSkipsItsRow) needs its own closing `\t}\n}\n\n` before main's block (blockingBackend + TestOneRunningFixPerMachine); the shared tail closes main's.
   - `docs/features/doctor/spec.md` R5.67: take main's paragraph, then replace `` (`doctor.fix_<action id>`, refused when it failed); `` with `` (`doctor.fix_<action id>`, refused when it failed), and only that one: the machine and runner services the engine calls know the fix is covered and write no row of their own (CRSP612); ``.
   - `docs/design-system/next-version/CHANGES.md`: RELEASE-108's copy was emptied by mistake at an earlier join. Take main's file, then append (skip duplicates) every line ADDED to that file by `git diff origin/main...origin/<b>` for b in CRSP629-layer-getting-ready, CRSP630-review-as-on, CRSP632-actions-write, CRSP635-pool-volume-scope.
   - Generated files (`docs/features/index.md`, `docs/index.html`, `docs/design-system/next-version/review-visuals/index.html`): take main's, then rebuild in step 3.
3. Clone https://github.com/luis-mc/dev-standards at db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7; `git fetch --unshallow` if shallow; run `docs_index.py build`, `design_system.py visuals next-version --apply`, `docs_check.py --strict` (must be 0/0). Stage all and commit the merge with the default message.
4. `go build ./...`; `go test ./apps/controller/internal/doctor/... ./apps/controller/cmd/crsp/...`; vitest `apps/controller-console/src/screens/runners src/api`.
5. Push once (never --no-verify, never force). Change no file under e2e/.

Rules: repo public; never touch .gitleaksignore/.gitleaks.toml; no AI attribution. Final: READY or NOT READY, head sha, tests.
