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

## Help (joined from LOOK214-help-wip)
- New shared part `DocsLayout` (packages/ui, component 109, CSS `.ds-docs*` tokens only, 8 vitest tests): topic tree in
  groups, search that filters as you type, On this page at the right from 1300 px, Previous/Next, Topics menu on phone.
- `help214.tsx` + `helptopics214.tsx`: 32 topics at `/help/<topic>` (Getting started 4, Concepts 5, Guides 19 incl. one
  per Doctor fix, Reference 4: Words, Settings, Ports, CLI). `/help` opens `/help/what`; unknown topic shows the nav and
  a message. help6.tsx deleted. Details in help-report.md.
- Doctor row expand links to its guide (`helpPath(fixTopicOf(id))`); fix commands now real `crsp` commands
  (reconnect / webhook test had no real command and are left out).
- Removed dead second implementations: elements9 ProblemsPane, setup8 TroubleRows, machine7 ProblemsPane.

## Checks (final)
- ci-run-prototype typecheck and build green (no lint or test script in the package).
- @crsp/ui: DocsLayout tests green; full run has 4 failures (SearchTable x2, TableExpand x2) that fail the same on
  origin/LOOK145-prototype-review (checked in a clean worktree).
- docs_check --strict: 0 errors, 0 warnings.
- Renders (Playwright, 360/393/1300, no horizontal scroll, no console errors): Doctor normal, many, expanded, running
  fix, confirm, viewer, healthy, no run, bulletin layout; machine, repository, Machines pages; Help index, concept, fix
  topic, unknown, search, settings, Topics menu, bulletin and classic layouts; Doctor row -> /help/fix-docker.

## Left / open for the owner
- CI `checks` red on base entries of scripts/design/action-bar.test.ts (see CI above).
- Help topic tree is not sticky (scrolls away on long pages).
- Real CLI has no `machine reconnect` or `webhook test`; the console's Doctor uses server-supplied commands.

## CI
- `checks` job red: `scripts/design/action-bar.test.ts` lists primaries outside the ActionBar. 8 entries are on the base
  LOOK145-prototype-review already (red on the start-note commit 15228855: analytics6, research, runs7, screens, setup6,
  setup8, ui6). The one doctor214 added (no-run Run checks) is fixed; setup8 drops from 7 to 6 (dead TroubleRows gone).
  The rest is not this task's; left for the owner (no known-list entry added).
- 15:18 UTC: dev-standards `checks` on 57b6922a failed with DS4 (next-version review gallery stale after component 109). Rebuilt with `design_system.py visuals next-version` at the CI pin db9a623; head 2e0a5606.
- Note for the owner: CI pins dev-standards db9a623, agent-common names 7f582c8; the two give different generated docs. Build generated docs with db9a623.
- 2026-12-08 21:40 UTC: PR #898 reports a merge conflict because its base `LOOK145-prototype-review` was deleted. LOOK214 is already in `LOOK145-review-1207` (3f6bd1bd "LOOK218: base = merged review of LOOK214-217"), and the owner changed it since (Help drops On this page, 9e455d46, adaff66d). Nothing left to merge from this branch; closing #898 or retargeting it is the owner's call. No conflict resolution pushed.
