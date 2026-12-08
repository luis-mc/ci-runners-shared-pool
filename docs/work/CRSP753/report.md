# CRSP753 report: packages/ui three-way merge with the review build (D395, RELEASE-131)

## Rerun 4 (08 Dec, owner decisions D427-D431, "do not block")
Status: READY. Gate (cloud recipe, full e2e suite) PASS on 706c7025; pushed.
- [x] D427: the primary guard (`ux-guards.ts`) skips `.ds-table-sort` (phone Sort). Selftest case added.
- [x] D429: the primary guard skips the page header's live mark (`.ds-page-header__live`). Selftest case added. /runs/history, /pool/shared and /analytics/savings now pass `primary`.
- [x] D428: a phone-card link (`fold="lines"`) keeps its look and declares an invisible hit box of at least 44 by 44 px. Choice taken (owner away): the box is placed on the card by CSS anchor positioning (`anchor-name`/`anchor-scope` on the link, `position-anchor` on its `::after`, containing block the card row) and clamped inside the card. Why: a box positioned on the link itself was (1) counted in the clipped line's scrollWidth, so `cutText`/`clipped-text` flagged "app" on /runs and /runs/history, and (2) cut by the table's HScroll box at the card's start and top, so real presses missed up to 10 px. Probe with `elementFromPoint` at all four corners of every card link box on /runs, /runs/history, /runs/checks/:sha, /repositories, /pool/runners at 360 px: 0 misses; no HScroll or cell overflow. "Limited to its own line height plus the row gap" read as: the card's lines keep their height and gap; only the invisible box is 44 px, so boxes of two lines may overlap.
- [x] D430: the sort button of a sortable head cell narrower than 44 px (CRSP770 saw 33 px wide) reaches its `::before` into the cell before it (later cells paint on top, so the overlap takes this cell's press); the first column reaches into the next cell and is drawn on top (z-index 1); never past the table's end. Compact view tabs (32 px, LOOK225) get a centred `::after` of at least 44 by 44 px. Guards unchanged.
- [x] D431: this branch already carries the C32 token `--ds-chip-on-ink-mix: 85%` (D397); CRSP770's base (CRSP767) does not, which is where 4.47:1 was measured. Selected compact chip on the terminal light tint is 5.3:1. a11y full (default and Bulletin, dark and light): 300/300 green. No token change needed; CRSP770 gets it when it merges this branch.
- [x] Spec patch (d3c1040d) applied as real spec files: `e2e/tests/web-console/a11y.spec.ts`, `e2e/tests/web-console/ux-guards-selftest.spec.ts` (plus the D427/D429 cases). `docs/work/CRSP753/specs.patch` removed.
- [x] Docs: ux-rules UX-4 (D427, D429), UX-16 (D428, D430), UX-93 (the word's hit box); components.md 3 Tabs and 15 Table; next-version CHANGES C34; web-console change note CRSP753 extended; review visuals and docs index rebuilt; docs_check --strict 0/0.
- [x] Unit: packages/ui 1328 (new `HitBox430.test.ts`, 3), console 1763, scripts/design 250; e2e typecheck, lint, prettier clean.
- [x] e2e local: ux-guards selftest 47/47; ux-routes full spec 362/362; a11y 300/300.
- [x] Gate (cloud recipe, `--no-publish`, base origin/CRSP744-integration): PASS on 706c7025 at the 4th run, full e2e suite (1403 tests). Earlier runs:
  - run 1: unit FAIL on `images` TestSupervisorRestartsARunnerOnlyWhenIdle ("runner not started again"). `images/` is identical to base; the test fails about 6 in 10 alone in this container (a shell supervisor test that waits for the old process session to go). Not changed, not skipped. It passed in runs 2 to 4. Worth a look by the owner of `images/`.
  - run 2: e2e 24 failures, all from the earlier review-build merge (rerun 2), never seen before because spec changes were kept out of the gate. Fixed in the specs (706c7025), following the review look (D395): ux-look parity (LOOK216: a row has no selected or cursor fill), pool-jobs and machines-panes (LOOK221: on a phone the filters and search open from the folded bar's Filters button; the page's one primary is counted with the bar folded, as the open panel has its own Done), pool-machines and ux-queue-rows (a table's always-on HScroll box, LOOK223, is a region named "<pane>, scroll sideways": the pane is found by its exact name).
  - run 3: e2e 1 failure, choice-align "the five Budget and slots boxes share one top line" at 1300 px (400 px apart); 120/120 on 5 repeats locally, passed in run 4. A timing flake (RELEASE-129 already added a reload retry there).
- [x] Last commit removes docs/work (this report is in the PR body).

## Rerun 3 (08 Dec 09:00, D396-D400 and CRSP758 Bulletin sweep D401)
Status: NOT READY. D396, D397, D398, D399 and D401 are done and pass. Two items need an owner decision, because the facts differ from what D400 and D396 assumed:
- **D400**: no page's primary is hidden in the Filters fold. /runs/history, /pool/shared and /analytics/savings have no primary action at all. At 360/393 px the only action the primary guard finds is the review build's phone **Sort** button (LOOK223, `div.ds-table-sort`, outside the table). The guard already says a table head's sort buttons are not screen actions; the phone Sort is that same control moved out of the head. Options: (a) the primary guard also skips `.ds-table-sort` (one selector; you said the guard stays as it is, so I did not do it); (b) move the phone Sort into the filter bar's folded line (a look change to two review parts). Recommendation: (a).
- **Phone-card links (part of the 14 touch routes)**: with the chip fixed (D396), 10 routes still fail `ux touch` on links inside phone cards (LOOK219 `fold="lines"`: "a link in the card is a word in a line of text, not a 44 px box"), e.g. `a:app is 20x14 px`, `a:ci.yml · ci.yml #102 is 143x16 px`, `a:build-1 is 50x16 px` on /runs, /runs/history, /runs/checks/:sha, /repositories, /repositories/history, /pool/machines, /pool/runners. In rerun 2 the chip failure hid them (the baseline binary a595f03d fails the same way with the D396 guard). Options: (a) give the card link a declared invisible 44 px hit box, like the ? word (UX-93) and the chip; the boxes of two card lines then overlap; (b) the link stays a word, and the guard counts the row (which opens the item) as its target; (c) the card link becomes a 44 px tall line. Recommendation: (a), with the box limited to its own line height plus the row gap.

Branch head: see the PR. Base `origin/CRSP744-integration`, main merged at a595f03d.

### Done
- [x] origin/main (RELEASE-129, 17196bee) merged and pushed a595f03d (within 10 min). 39 conflicted files this branch never changed take main's version (e2e specs, docs, scripts). packages/ui keeps this branch's merged parts: main changed only bulletin.css (CRSP757), which merged cleanly, and the radar Frame is kept. Our CHANGES entry is renumbered C31 after main's C30. Generated docs rebuilt.
- [x] D396: `ux touch` (e2e/tests/web-console/ux-guards.ts) measures the larger of the painted box and a positioned ::before/::after box that takes presses (not `pointer-events: none`). The ? word's special case is now this general rule. Selftest case added (spec patch). No unit guard measures touch.
- [x] D397: token `--ds-chip-on-ink-mix: 85%`. A selected compact chip (and a selected choice chip) draws its words as `color-mix(primary 85%, text)`. Terminal light was 4.47:1 and is now 5.3:1 (#d6dce1 tint). Dark mixes toward the light text ink. a11y dark and light are green on every route.
- [x] D398: the phone `.ds-table-sort` has no margin and takes its stack's gap. The /pool/shared/registry gap and `layout: settings access` are green.
- [x] D399: a phone card's name wraps (`white-space: normal; overflow-wrap: break-word`) and is never narrower than its longest word. cutText on /pool/machines and /repositories/history (stress), `layout: queue analysis` and wordBroken are green.
- [x] D401 Bulletin sweep: every route in the a11y route list, Bulletin dark and light (148 tests). Only the selected chips failed: the bar blue on the dark board, 1.38:1 and #2424b6 at 1.6:1. In `bulletin.css` the selected compact and choice chips now take the link ink (cyan on dark, bar blue on light) for words, border and ring. Now 148/148 green. Nothing else in the Bulletin look was under 4.5:1 (or 3:1 large).
- [x] a11y spec: a `looks` loop (default, bulletin), dark and light. Bulletin tests are named `a11y bulletin <mode>: <screen>` and check that `.layout-bulletin` is drawn (sign-in and first run have no frame). It is in specs.patch, not committed.
- [x] Docs: next-version CHANGES C32 (D396-D399) and C33 (D401); ux-rules UX-16, tokens.md, components.md 12 and 15; change note features/web-console/changes/CRSP758.md; docs_check --strict 0/0.
- [x] Unit tests: packages/ui 1325, console 1763 green. Typecheck and lint green.

### e2e (local, current build)
- a11y full (default and Bulletin, dark and light) and design-layout: 379/380 green before the choice-chip fix. The one failure (Bulletin dark /pool/machines/add choice chip) is fixed, and its rerun is green.
- ux-routes on the 15 routes of the old failure list: the only remaining failures are D400 primary (3 routes) and the phone-card links (7 routes), both above. ux-guards selftest 43/43.
- Not run here: the full ux-routes sweep (3346 tests).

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
