# CRSP753 report: packages/ui three-way merge with the review build (D395, RELEASE-131)

## Rerun 3 (08 Dec 09:00, D396-D400 and CRSP758 Bulletin sweep D401)
Status: NOT READY (in progress).
- [x] origin/main (RELEASE-129, 17196bee) merged and pushed a595f03d: 39 conflicted files this branch never changed take main's version (e2e specs, docs, scripts); packages/ui keeps this branch's merged parts (main changed only bulletin.css, merged cleanly; radar Frame kept); our CHANGES entry renumbered C31 after main's C30; generated docs rebuilt; pre-push gate passed.
- [ ] D396 touch guard reads the declared hit box
- [ ] D397 selected compact chip text 4.5:1
- [ ] D398 sort control takes the stack gap
- [ ] D399 phone card names wrap
- [ ] D400 primary outside the Filters fold at 360/393
- [ ] D401 Bulletin look contrast sweep (dark, light), a11y spec gains Bulletin
- [ ] e2e slices, docs, pre-push gate

## Earlier run (rerun 2)

Status (rerun 2): NOT READY. The three-way merge is pushed and the console typecheck, lint and unit tests are green (pre-push gate passed), but local e2e slices show 29 new failures, all from the review build's look meeting the console's design-system guards. Each needs an owner decision (below).

Branch `CRSP753-ui-sync` (base `origin/CRSP744-integration` bafccc44). Review build `origin/LOOK145-review-1207` at a134888e (it moved from 1c6f539b since the first run). Merge base 3f750d9d.

## Steps
- [x] Setup: Node 24.23.0, pnpm 10.34.5, gitleaks 8.30.1, golangci-lint 2.15.0, docs scripts db9a623.
- [x] First run's local overwrite commit dropped (never pushed; this container started from the pushed branch).
- [x] `git merge --no-commit --no-ff origin/LOOK145-review-1207`; every path outside `packages/ui` restored to the console's (incl. `pnpm-lock.yaml`; `packages/ui/package.json` unchanged, so one react-router-dom 7.18.7). Merge commit aabae5ee touches `packages/ui` only (43 files).
- [x] 22 conflicts resolved (below).
- [x] `packages/ui`: typecheck, lint, 1325 unit tests green. `apps/controller-console`: typecheck, lint, 1763 unit tests green.
- [x] Docs: next-version CHANGES C30 (renumbered C31 after the main merge); change note `features/web-console/changes/CRSP753.md`; docs index rebuilt; `docs_check --strict` 0/0.
- [x] Pre-push gate passed; pushed f84737be (draft PR #919).
- [x] Local e2e slices: design-layout, a11y (full), ux-routes (2874 of 3346 before a container restart). Baseline: the same slices on the console base binary (bafccc44): 56 failures already there (stale routes, missing tablist/steps, Areas count); 29 failures are new with the merge, none fixed by it.

## How the conflicts were resolved
- Rule: the review build's look and API win where both sides changed the same thing; a part, export or prop the console still uses stays.
- `index.ts`: union of both export lists (the review build had dropped 17 console export lines: RowList, RangeControl, InlineConfirm, ProblemRow, FoldedChecks, PaneColumns, Freshness, Jobs, HeaderParts, StepList, MarkdownLite, LogViewer, ManualSteps, TrendRow, QuestionPanes, StatusRow, MeterRow). The part files themselves were never deleted by the review build; only their exports were lost in the conflict.
- Files both sides added after the fork (add/add: DocsLayout, FilterBar, JobLog, Look211.test, MoreSection, RowTimeline, SettingRow, TrendBars, Density199.test, DocsLayout.test, FilterBar.test): merged three-way against the review build's version the console had copied, so each side's later change is kept. Where the review side only re-formatted a line, the console's change stays (CRSP738 accessible names and 44 px rows, CRSP704 docs "On this page" only with a list, component numbers).
- FilterBar (hand merge): the review build's phone fold (LOOK221, Filters · n, chips, Clear all, Done) and native select; the console's More filters fold (CRSP742, wide screen), kept search box (CRSP738) and `search.autoFocus` (CRSP742). The review's FilterBar.test is kept as is; the console's fold tests moved to `FilterBarFold.test.tsx`.
- FactGrid: review `dense` plus console `unknownOn` / `FACT_UNKNOWN` (LOOK149).
- JobLog: review changes plus the console's lazy step lines (`loaded`, `loading`, `onOpenStep`, CRSP724).
- Table: the review build's sort marks (LOOK223), fold-lines slots (LOOK219) and its always-on HScroll; the console's second HScroll wrapper removed (it would scroll twice); the console's treegrid role and aria-level on open rows kept (valid ARIA). The review build removed the reverse-video selected row (LOOK211 states); that removal stands.
- Controls Tabs: both `data-section` (console) and the scroll shadows (review).
- Card, Viz.types, Waterfall: both sides had made the same change (the review copy had CRLF line ends); the console's LF copy is kept.
- radar Frame: area lookup by page (console, CRSP704); the prompt line only with a command field (review, LOOK222). With the prompt gone the frame no longer passes `placeInBand`, so the shared breadcrumb is drawn over the page (UX-112 one breadcrumb; the oneBreadcrumb test is green). `PlaceTrail` import dropped from the radar frame.
- `radar/setup/setup.css`: the console had deleted it and nothing imports it; it stays deleted.
- components.css: merged rule by rule (a line merge mis-aligned blocks both sides had moved). Both changed: review wins (fold-lines cells). Console-only rules kept. Rules the review build deleted are dropped unless they style a class the review CSS no longer has and the console uses. Rules both added since the fork: the console's version wins only where the review rule is still the copied original (job log step head and row timeline line keep `max(var(--ds-row-block), var(--ds-target-min))`, trend bars keep `min-inline-size: 0`).

## Page and test edits
- No page source changed: after the merge every console page builds against the merged parts.
- Tests: `TableFit.test.ts` (HScroll now always wraps the table), `frame.test.tsx` (both sides' tests kept), console tests Insights.waits, SizePage, MachinesPage, Runners read a column head through `src/testing/table.ts headName` (the head now holds a sort mark). No port-agent page file touched.

## For the port agents (CRSP745, CRSP746, CRSP747)
Their copies of these parts may differ from this branch's bytes: index.ts, components.css, FilterBar, FactGrid, JobLog, Table, Controls, radar Frame, DocsLayout, RowTimeline, MoreSection, SettingRow, TrendBars. At the join take this branch's version of these files.

## Open items for the owner
- The review build's new words (phone filter bar: Filters, Filters · n, Clear all, Done, Filters on, Remove …, Search: …; sort words) are in its components but not yet in the console's next-version content.md; C30 names this. Copying the review build's design-system docs is outside this brief (packages/ui only).

## New e2e failures with the merge (29) and their cause
- Touch targets, `ux touch` on 14 list routes (/jobs, /jobs/history, /runs, /runs/history, /runs/checks/:sha, /repositories, /repositories/history, /pool, /pool/machines, /pool/machines/add, /pool/runners, /pool/repositories, /pool/shared/registry, /analytics/savings): the review build's compact chip (LOOK226, D373) is 28 px tall ("button:All is 63x28 px"); its 44 px hit area is an invisible box the guard does not count (UX-16).
- Contrast, `a11y light` on 6 routes (/jobs, /jobs/history, /pool, /pool/repositories, /repositories, /runs/history): the selected compact chip's text is 4.47:1 (#17702f on #d6dce1, 11.9 px bold), under 4.5:1 (WCAG AA).
- Uneven gaps, `ux layout` /pool/shared/registry and `layout: settings access`: the review Table's new sort control (LOOK223, `div.ds-table-sort`) sits 8/16 px above the table box where the stack gap is 16/24 px.
- Cut text, `ux cutText` /pool/machines and /repositories/history (stress) and `layout: queue analysis`: the review build's phone card (LOOK219/LOOK227) keeps names on one line with an ellipsis; the console guard says a name is never cut.
- No primary, `ux primary` /pool/shared, /runs/history, /analytics/savings at 360/393 px: the review build's phone filter bar folds the controls behind Filters, and the guard finds no primary button on the folded screen.

## Owner decision needed (one per group)
1. Compact chip: keep the review build's 28 px chip and teach the touch guard the chip's hit box, or give the chip a 44 px box (a look change to the review part).
2. Chip contrast: darken the selected chip's text or lighten its fill so it reaches 4.5:1 (any fix changes the review build's chip colours).
3. Sort control gap: align `.ds-table-sort` to the stack gap, or accept it in the layout guard.
4. One-line names on phone cards: keep LOOK227 (and change the cut-text rule) or let the name wrap.
5. Folded filter bar and the primary rule: does a folded phone list need a primary?
I did not change synced look, guards, specs or known lists: each choice is a design-system rule decision (AGENTS.md: no entry added to a known list).
