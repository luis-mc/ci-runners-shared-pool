# LOOK504 group 1 (rows 26-58, UX-1 to UX-33)

Branch LOOK504-guards-1. Rows with a guard already (UX-1, 4, 9, 10, 12, 13, 15, 16, 17) untouched.

## Guards added
- packages/ui/src/components/uxRules.test.tsx (10 tests): UX-20, 21 (above the box), 22 (6 rows / 7 drop-down), 23, 26, 28, 6, 31.
- scripts/design/ux-source-rules.test.ts (4 tests): UX-8 (no anchor that acts, no role=button div; shared Button exempt), UX-27 (BannerSlot in Shell and HeaderParts only).

## Existing tests cited
UX-2 raw-controls + no-app-css; UX-3 ux-routes (h1); UX-5 wizard-behaviour + Wizard.test; UX-18 format.test; UX-24 ActionBar.test; UX-25 TableSort + TableFold; UX-29 LiveProgress.test; UX-33 Timeline.test.

## Human check
UX-14 (whole row). Mixed (path plus a human part): UX-3, 8, 25.

## Left as none yet (2026-12-22)
- UX-7 count on an action = visible count: needs a per-flow e2e that ticks rows and reads the button; no generic hook.
- UX-11 shared pager with "See all N": no test or scan; the preview parts differ per page.
- UX-19 running state from one source: a scan finds 7 local busy/starting useState flags (api/hooks.ts, SignIn, SuggestionPage, SuggestionParts x2, RemoveRunnerPage, Export), so a guard fails on main until they are removed.
- UX-30 Review, work, Done order and wording: wizard-behaviour checks states, not step names; needs a per-wizard step-name check.
- UX-32 map of pages: no component or test named it.
Partial claims said in the cell: UX-21 (list at top, timing), UX-22 (switch vs check box), UX-27 (one line under a button), UX-31 (bar position).

## Other changes
- scripts/design/design-system-follow.test.ts: guardPaths reads `path` (note) plus prose and the `human check` mark; test cases added.
- ux-rules.md intro and How to add a rule name `human check`; CHANGES.md entry C-LOOK504-1.
- Local only: node_modules junctions in the worktree (not committed); .vite-temp files written in the main checkout node_modules by vitest.

## Tests run (all green)
vitest ui uxRules.test.tsx; vitest design scripts/design (15 files, 270 tests).
Not run: Playwright e2e (no new e2e added; cited specs unchanged).
