# CRSP746 report: port Analytics (RELEASE-131)

Branch `CRSP746-port-analytics`, draft PR #912, base `CRSP744-integration`. Source of truth `origin/LOOK145-review-1207`,
`apps/ci-run-prototype/src/analytics215.tsx` and `runs7.tsx` `Failures7Screen`; docs pin db9a623.

## Pages ported
The area now has a tab row in the prototype's order, with one Range (*24 h*, 7, 14, 30, 90 days, `?days`, remembered)
in every page top's control row:

| Tab | Route | What is there |
| --- | --- | --- |
| Overview | `/analytics` | facts line (changes to make, jobs waiting), live clock, tiles Could save, Saved, Pass rate, Pool busy; Suggestions (top 3, All suggestions); Slower, Waiting why, Runner or code; fold More |
| Suggestions | `/analytics/suggestions`, `/analytics/suggestions/:id` | one ranked table, Status chips (open default, applied, hidden, All), one action per row (Apply, Show again, Applied, Details), row detail; one suggestion: Measured (why, measured, first seen, plan changes What/Now/After, snippet), its action, Hide 7 days, folded Steps |
| Savings | `/analytics/savings` | By repository / By machine switch in the control row, three tiles, the table with the rates footer |
| Compare | `/analytics/compare` | Repository filter (slowest first), medians, slow-end wait, trend, jobs table |
| Charts | `/analytics/charts` | lead with forecast hit, Export as CSV in the control row, five charts and Busiest hours in two columns |
| Run elsewhere | `/analytics/elsewhere` | Reason chips, table Job/Ran on/Reason/Cost/Action, row detail with the runs-on line |
| Run failures | `/analytics/failures` | note with Open the latest failed run, Failure rate by workflow, Flake rate; no filter row, as in the prototype |

Kept by address, out of the tab row (answer 4): `/analytics/tests`, `/analytics/guardrails`, `/analytics/insights`,
`/analytics/finding/:id`, `/analytics/finding/:id/change`, and `/analytics/queue` (Queue analysis, wired by App.tsx).

Removed modules: `AnalyticsLayout(.test).tsx`, `AnalyticsHome(.test).tsx`, `ReviewBlock.tsx`, `TestsGuardrailsPages.tsx`;
the old Savings and Compare tests in `screens/savings/savings.test.tsx` moved to `screens/analytics/{Savings,Compare}.test.tsx`.
`oldPaths.test.ts` is green.

## Shared UI (answer 1)
Copied unchanged from the review build, nothing else synced: `packages/ui/src/components/layout.tsx` (PageHeader
`facts`, `live`, `controls`, `count`; `PageControls`, `PageLive`), `components/SummaryLine.tsx` (`SummaryItems`),
`components/PageTop222.test.tsx`, and the CSS blocks LOOK222 (compact page top) and LOOK225 (tabs in the control row),
each at the same place relative to its neighbours as in the review build. Every other part the pages use already exists
in the console's `@crsp/ui` with the props the prototype passes. Design-system next-version: components C30, content C31.

## API gaps (answers 2-3; no Go code changed)
The controller already serves nearly every source. `origin/CRSP752-analytics-apis` does not exist yet. Gaps, each with
the honest state on screen:
1. **Move to the pool** (Run elsewhere): no endpoint opens the pull request. The button is disabled with its reason;
   the row detail shows the runs-on line to copy.
2. **Flaky re-run pane**: no per-failure re-run data; Run failures shows the flake rate only.
3. **Suggestion minutes** are the API's figure a week (Q-A7); the prototype counts them over the range.
4. **Charts per hour for 24 h**: the stats are per day only, so 24 h shows one day.

## Owner questions
1. Endpoint for *Move to the pool* (open the pull request with the runs-on change): CRSP752, or later?
2. Re-run data for flaky failures: wanted on Run failures?
3. Suggestion minutes over the range instead of a week (Q-A7 said a week)?
4. Compare now loads on each repository and range change, as the prototype does; Q-A10 said load on a button. Keep?
5. The range word *24 h* replaces *1 day* (Q-A2), to match the prototype. Keep?
6. Hourly charts for the 24 h range need per-hour stats from the controller: wanted?
7. Full shared-UI sync with the review build (FilterBar, Table and their 34-file closure) stays open.

## Checks
- `pnpm -r typecheck`, `pnpm -r lint` (pre-push gate): pass.
- Unit tests: controller-console 174 files / 1789 tests pass (re-run before the last push); packages/ui 124 files / 1266 tests pass.
- `scripts/design` kit: 13 files / 250 tests pass. `oldPaths.test.ts`: 3 pass.
- `docs_index build`, `docs_check --strict`: 0 errors, 0 warnings.
- e2e (not committed; `docs/work/CRSP746/specs.patch`, removed in the last commit, kept in history): rewritten
  `analytics-layout.spec.ts` (every page at 360, 393, 1300 px) and `analytics-suggestions.spec.ts` (Apply, Hide 7 days,
  Show again), new `analytics-fixtures.ts`, updated `design-layout.spec.ts`, `console-review.spec.ts` (Compare
  auto-loads) and `jobs-doctor.spec.ts` (the Analytics tab row). Pass against the built binary. `ux-jobs-rows.spec.ts`
  Run elsewhere: pass (3) after the row fix. Failures seen in other areas' specs (Pool, Setup, Help) are not Analytics.

## Parity
Screenshots: `docs/work/CRSP746/shots/` (removed in the last commit; kept in the branch history), `proto-<page>-<width>.png`
(prototype at `origin/LOOK145-review-1207`, `pnpm --filter ci-run-prototype dev`) and `console-<page>-<width>.png` (console
with mocked data) for overview, suggestions, suggestion, savings, compare, charts, elsewhere, failures at 360, 393 and
1300 px. Console errors: none from Analytics. Sideways scroll: none in the console; the prototype's own Run failures
scrolls sideways at 360 and 393 px.

Same as the prototype: tab row and order, titles, leads, facts line and live clock, Range first in the control row,
tiles and their order, pane names, order and counts, table columns, Status and Reason chips with counts, the Savings
view switch in the control row, Export as CSV after the Range, the six chart panes in two columns, Run failures
without a filter row, the suggestion's Measured and Steps panes and Hide 7 days, Apply / Show again / Keep on the pool /
Move to the pool row actions, Details row detail.

Differences, per detail:
1. Frame: the console draws its own frame (status line, the shell's breadcrumb, notes, key-hint bar); the prototype
   shows no breadcrumb on the tab pages. Shell, not this task.
2. Tab row at 360/393 px: the console's shared tab row wraps onto rows (UX-68); the prototype's scrolls. Shared part.
3. Control row at 360/393 px: the prototype folds filters behind *Filters* with a *Range: 14 days* tag, and phone
   tables get a *Sort* button; the console's FilterBar and Table do not have these yet (not synced, question 7).
4. Tiles: the prototype shows a glyph before each tile label (◔ $ ✓ ▶); the console's StatTile has none.
5. Overview, Waiting why and Runner or code: the console's BarList draws segmented meter bars; the prototype a thin bar.
6. Suggestion actions: the prototype names each action by its change (*Add a machine*, *Turn the cache on*); the API
   has no such word, so the console says *Apply* (or *Details* when crsp cannot make the change).
7. Suggestion minutes: *a week* in the console, *in the last 14 days* in the prototype (gap 3).
8. One suggestion: Now and After are facts in the prototype; the console shows the plan's changes as a What/Now/After
   table, since a plan can hold several changes. Its breadcrumb names the suggestion.
9. Run elsewhere: *Move to the pool* is disabled (gap 1) and its reason is in the row detail; the prototype prefixes
   Ran on with *GitHub-hosted*, the console shows the runner's labels as the API gives them.
10. Charts: per day only (gap 4); the axis says the day (*21 Nov*) as in the prototype.
11. Compare loads on each repository and range change (question 4).
12. The tab-row-to-title gap on `/analytics` and `/analytics/savings` is 2.75 px off the design-layout check's 1.5 px
    limit (that check does not yet list these routes; the compact page top is copied unchanged from the review build).
