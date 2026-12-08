# CRSP750 brief: analyse every test CI runs and delete the redundant ones

Branch `CRSP750-test-trim`, task CRSP750. Draft PR to `main`. Model: Opus (judgment on coverage).

## Owner (08 Dec 00:30)
"analyze all tests ran in CI and delete redundant ones". Context: the local full e2e run is 3988 Playwright tests in 28 min; 3108 of them are one file, `e2e/tests/web-console/ux-routes.spec.ts`, one test per route x check x state with a page load each. Counts per spec file from the last local run: `git show origin/CRSP590-work-notes:docs/work/CRSP750/local-e2e-counts.txt`.

## Work
1. Inventory (push as `docs/work/CRSP750/inventory.md` within 40 min): every job in `.github/workflows/*.yml` that runs tests (Go unit/race, vitest in each package, Playwright e2e and shards, python script tests, guard self-tests, lifecycle, installers, soak), with test counts per file/package and, where you can get them, durations (`gh run view` if gh works in your sandbox; otherwise count and mark time unknown).
2. Find redundancy, with evidence per item:
   - matrix explosion: ux-routes (load each route+state once, run every check inside that one test; same checks, same routes, same states); same for any other per-check matrix (ux-action-bar, a11y, design-layout, ux-keyboard);
   - the same assertion on the same thing in two places (e2e and a vitest DOM test, two e2e files, Go test duplicated across shards or OS jobs without OS-specific code);
   - tests of retired screens/routes that now only test a redirect;
   - guard self-tests that re-run what the guard's unit tests cover;
   - jobs that run the same suite twice in one CI run.
3. Delete or merge what is redundant. Rule for every deletion: name what still covers it (file:test) in `docs/work/CRSP750/deletions.md`; a test with no other cover stays. Never delete a test because it fails, never weaken a check, never touch the secret scan, `.gitleaksignore`, `.gitleaks.toml` or the guards themselves.
4. Go and vitest changes: commit them. Playwright spec changes (edits and deletions): never commit spec files; write `git diff -- e2e > docs/work/CRSP750/specs.patch` (the orchestrator applies it, runs the full e2e gate locally, and pushes).
5. Report before/after: test count per job and estimated time per job.

## Timing
RELEASE-129 (CRSP724-integration -> main) changes many e2e specs and should merge ~02:00 UTC. Do steps 1-2 (analysis) first on `origin/main`. Before editing (step 3): `git fetch origin main` and check `git log origin/main --oneline -20 | grep RELEASE-129`; if absent, wait in a loop (`sleep 300`, max 2 h) and then branch `CRSP750-test-trim` from the new `origin/main`. If RELEASE-129 is not on main after 2 h, base on `origin/CRSP724-integration` and say so in the report.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup; docs pin db9a623). Push report `docs/work/CRSP750/report.md` within 10 min, then after every step. This runs for hours: never stop for size. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never commit spec files, no AI attribution. Docs: update the testing guide/spec that lists the suites, with a change note. Final message first line READY or NOT READY, then head sha, PR, before/after counts and times.

## Owner answers (08 Dec 00:30, D388-D391): these settle scope
- ux-routes: one test per route+state; the same checks, routes, states and both themes run inside it (no coverage lost). Do not cut states or themes.
- Go: all Go tests with race on Linux; on Windows/macOS run only packages with OS-specific code (build tags, _windows/_darwin/_unix files, service, installer, paths). Change the workflow matrix accordingly and list the packages kept per OS.
- ux-action-bar, a11y, design-layout, ux-keyboard, guard self-tests: where a test only repeats a check the collapsed ux-routes (or another test) already makes on the same page, delete the repeat; list each with its remaining cover.
- Release: ships as RELEASE-132; merged and tagged on green overnight, so keep the deletions list exact.
