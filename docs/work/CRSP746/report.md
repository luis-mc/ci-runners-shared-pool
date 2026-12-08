# CRSP746 report: port Analytics (RELEASE-131), IN PROGRESS (run 2)

Branch `CRSP746-port-analytics`, draft PR #912, base `CRSP744-integration`.

## Run 2 findings (08 Dec)
- The first run's questions 2-3 were mostly moot: the controller API already has every Analytics source the prototype needs:
  findings with open/hidden state, hide/unhide/dismiss and apply plans (`/api/v1/insights/findings*`, `/insights/plans*`),
  run elsewhere (`/insights/elsewhere`), the failure-cause split (`/insights/failure-causes`), workflow failures,
  trends, waits, savings, compare, jobs/stats, forecast, tests, guardrails. No Go change needed so far; CRSP752's
  contract branch does not exist yet (`origin/CRSP752-analytics-apis` not found).
- Shared UI: the console's parts already exist by name with the props the prototype uses (checked by type-checking
  `analytics215.tsx` against the console's `@crsp/ui`). Only `PageHeader` lacked `facts`, `live`, `controls`.
  Copied unchanged from the review build: `components/layout.tsx`, `components/SummaryLine.tsx`; the matching
  CSS blocks (`.ds-page-header[data-compact]` .. `.ds-page-controls*`, LOOK222/LOOK225) copied verbatim into
  `components.css`. Copying `FilterBar`/`Table` would pull Shell, Controls, layouts registry (34 files): not done
  (full sync is the open owner decision).

## Plan (order)
1. Shell: Analytics second row (Overview, Suggestions, Savings, Compare, Charts, Run elsewhere, Run failures).
2. Range as the first FilterBar filter on every page (one value).
3. Landing, 4. Suggestions + one suggestion, 5. Savings, 6. Compare, 7. Charts, 8. Run elsewhere, 9. Run failures.
10. Words/CHANGES, remove old modules, tests, screenshots, parity list.

## Status
Pages ported: none yet.
