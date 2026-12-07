# LOOK214 report: Doctor and Help in the shared parts

Branch LOOK214-doctor-help (from origin/LOOK145-prototype-review). Draft PR #898 to LOOK145-prototype-review.

## Done
- Setup per agent-common (Node 24.23.0, gitleaks 8.30.1 sha ok, golangci-lint v2.15.0 built with go1.27.4, hooksPath, pnpm install).
- Doctor redone: `apps/ci-run-prototype/src/doctor214.tsx` (doctor6.tsx moved and its old screen and ProblemRow removed).
  - Status line with the shared live mark: `N to fix, M pass · clock`.
  - To fix: shared `Table`, one row per problem (glyph, object link, short what), Fix button verb + object on the row,
    expand = Why / Fix does / crsp saw / Target / Needs an admin + command + by-hand steps. Busy state in the row; the
    row leaves when fixed. Asks-first fixes use the shared `Dialog`.
  - Fix all N (ActionBar) when 2+ safe fixes.
  - Passing: one folded line per group (`Pool 12 pass`), compact rows inside. Run checks again on the pane.
  - More (shared `MoreSection`, copied unchanged from CRSP724-integration into packages/ui): last check, webhook.
  - Demo states: `?show=healthy`, `?show=norun`, `?show=role=viewer`, `?problem=docker,disk,webhook,service,runners`.
  - `ProblemTable`/`ProblemsPane` is the one problem list; machine, runner, repository and Machines pages use it
    (elements9's own ProblemsPane removed; setup8 dead `TroubleRows` removed; overview's `fixPath` replaced by `objectPath`).
- Parity list: docs/work/LOOK214/parity.md.

## Checks (Doctor)
- `pnpm --filter ci-run-prototype typecheck` green (package has no lint or test script).
- Rendered with Playwright at 360, 393, 1300: normal, many (13 rows), expanded row, running fix, confirm dialog,
  viewer, healthy, no run, bulletin layout, machine page, repository page, Machines page. No horizontal scroll, no
  console errors.

## In progress
- Help (docs-site layout) on LOOK214-help-wip, merged here when green.

## CI
- `checks` job red: `scripts/design/action-bar.test.ts` lists primaries outside the ActionBar. 8 entries are on the base
  LOOK145-prototype-review already (red on the start-note commit 15228855: analytics6, research, runs7, screens, setup6,
  setup8, ui6). The one doctor214 added (no-run Run checks) is fixed; setup8 drops from 7 to 6 (dead TroubleRows gone).
  The rest is not this task's; left for the owner (no known-list entry added).
