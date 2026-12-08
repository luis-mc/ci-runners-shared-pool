# CRSP750 report (in progress)

Task: analyse every test CI runs, delete redundant ones (owner 08 Dec).

- 00:36 UTC setup done (Node 24, Go 1.27.4, gitleaks 8.30.1, docs pin db9a623). Branch CRSP750-test-trim from origin/CRSP742-r129-finish, CRSP742 specs.patch applied (not committed).
- CRSP748 status at 00:35 UTC: in progress (not READY). Edits wait for it.
- 00:45 UTC step 1 inventory pushed: docs/work/CRSP750/inventory.md (CI run 47775966256 times; 4864 Playwright runs per CI, 4574 Go tests x3 OS, 2505 vitest, 190 pytest).
- 00:55 UTC step 2 in progress. Drafted (not committed, step 3 waits for CRSP748 READY):
  - ux-routes.spec.ts: one test per route+state (data, stress, empty, failed, loading), same checks/widths/modes inside; 3108 -> ~362 tests.
  - Go OS matrix: Windows/macOS run only the 60 packages with OS-specific code (scripts/ci/go-os-packages.mjs, GO_TEST_OS_ONLY=1); Linux keeps all 173 with -race. Recorded time share 321 s of 884 s (36 %).
  - Analysis of ux-action-bar, a11y, design-layout, ux-keyboard, native-scrollbars, guard self-tests, cross-file duplicates: running.
- CRSP748 at 00:48 UTC: not READY. Edits start when it is.
