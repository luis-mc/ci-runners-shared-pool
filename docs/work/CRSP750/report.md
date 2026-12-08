# CRSP750 report: READY (one pre-existing e2e failure to note)

Task: analyse every test CI runs, delete the redundant ones (owner 08 Dec). Ships inside RELEASE-129.
Branch CRSP750-test-trim on origin/CRSP748-r129-e2e-fix (CRSP748 READY 00:54). Times are Lisbon (= UTC in December).

## Files
- Committed: `.github/workflows/ci.yml` (test-os sets GO_TEST_OS_ONLY=1), `.github/workflows/windows-msi-check.yml` (inline copy of wxs_test.go removed), `scripts/ci/go-os-packages.mjs` (new), `scripts/ci/go-tiers.mjs`, `scripts/ci/go-test.sh` (comment), `scripts/ci/test_go_os_packages.py` (new, 8 tests), `scripts/ci/e2e-weights.json` (routes_wall_seconds 1360 -> 360), docs: observability spec R6.16 + change note CRSP750.
- Not committed (spec files): `docs/work/CRSP750/specs.patch` = CRSP742 + CRSP748 + CRSP750, `git diff -- e2e` against the branch head (new file dom-layout-section-gap-selftest.spec.ts included). Checked: applies cleanly on a fresh checkout of the head and reproduces the tree. Changed by CRSP750: ux-routes.spec.ts (collapsed), native-scrollbars.spec.ts (route cases moved into ux-routes), ux-keyboard.spec.ts (1 deleted), design-layout.spec.ts (2 deleted + prettier).
- Analysis: `inventory.md`, `deletions.md` (every deletion with its remaining cover, Go packages kept per OS).

## Before / after per CI run

| Job | Tests before | Tests after | Time before (run 47775966256) | Time after (estimate) |
|---|---:|---:|---:|---:|
| e2e shards 1-4 (Playwright, Terminal) | 4488 | 1463 | 13.6 / 8.6 / 9.0 / 8.2 min (39.4 job-min) | about 8.5 / 4 / 4 / 4 min (about 21 job-min): ux-routes wall 1360 s -> about 300 s, native-scrollbars route cases (276 page loads) gone |
| e2e shard 1 Bulletin re-run | 376 | 376 | 4.5 min | 4.5 min (unchanged, different layout) |
| Go race 1-4 (Linux, all packages) | 4574 | 4574 | 8.0 / 9.9 / 11.6 / 9.3 min | unchanged |
| Go tests windows-latest | 4574 (173 pkgs) | 2227 (60 pkgs) | 7.7 min | about 4 min (36 % of recorded test seconds) |
| Go tests macos-latest | 4574 (173 pkgs) | 2227 (60 pkgs) | 8.3 min | about 4.5 min |
| web-tests (vitest 2505 + lifecycle conformance) | 2505 | 2505 | 4.4 min | unchanged |
| lint (pytest scripts/ci) | 190 | 198 | 4.8 min | unchanged (+8 tests, ~4 s) |
| windows-msi-check (installer PRs) | inline check + MSI build | MSI build | - | a few seconds less |

Playwright runs per CI run: 4864 -> 1839 (-62 %). Machine time per full run: about -18 job-min e2e, -7.5 job-min Windows/macOS.

## Local proof
- Changed specs (ux-routes full, native-scrollbars, ux-keyboard, design-layout, ux-caret): 517 passed, 1 skipped (pre-existing), 1 failed, 5.7 min at 4 workers. ux-routes 362 tests in 1131 s summed (old: 3 routes took 67 s for 126 tests, new 13 s for 15).
- Fault injection: forcing one measure to fail made the merged test list every mode x width of that check, as the per-check tests did.
- Go OS subset: `GO_TEST_OS_ONLY=1 bash scripts/ci/go-test.sh` passed (90 s, Linux, no race). `pytest scripts/ci`: 198 passed. docs_check --strict: 0 errors, 0 warnings.

## Pre-existing failure (not from CRSP750)
`ux h1: /analytics/finding/:id/change (loading)` fails on this base: no h1 while loading at 1800 px (also 1300 px sometimes). The OLD per-check test fails 8 of 8 runs on origin/CRSP748-r129-e2e-fix + its patch; the collapsed test fails 6 of 8. CRSP748 did not run ux-routes in full. The release e2e gate will be red on it until the page shows its h1 while loading (or the owner decides a fixme). Not fixed here: never weaken a check.

## Not done / notes
- Force-push of the rebased branch was refused by the sandbox; the earlier branch head was merged in instead (tree unchanged).
- 15 design-layout `layout:` cases on ux-routes URLs may be redundant but use another mock data set; kept until a mock.calls comparison proves it.
- 11 other spec files from the CRSP742/748 patches are not prettier-clean (not CRSP750's files); format:check will flag them at the join.
- No PR opened yet at the time of this report; see below.
