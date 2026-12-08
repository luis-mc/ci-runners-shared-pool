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
in the console's `@crsp/ui` with the props the prototype passes. Design-system next-version: components C28, content C29.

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
- Unit tests: controller-console 174 files / 1789 tests pass; packages/ui 124 files / 1266 tests pass.
- `scripts/design` kit: 13 files / 250 tests pass. `oldPaths.test.ts`: 3 pass.
- `docs_index build`, `docs_check --strict`: 0 errors, 0 warnings.

## Parity
PARITY_PENDING
