READY

# LOOK181 report (port plan P27: Suggestions and Apply)

Base `origin/CRSP682-integration` (4bfd15e9). Owner answers followed: Q-A1 (More rows, not mine), Q-A4 (no chips), Q-A7 (per week), Q-A8 (Review + Apply with plan state).

## Built
- `screens/analytics/Suggestions.tsx`: Ranked pane, rows with `#n`/applied status, fix, "Saves about N min a week", confidence, Details, fold "Review before applying: {title}"; fold "Hidden for 7 days" with Show it again (P9 unhide).
- `screens/analytics/SuggestionPage.tsx`: crumbs, lead with estimate and first/last seen, What was measured, Steps, Review before applying, Not now / Hide for 7 days, Show it now when hidden, "No such suggestion".
- `screens/analytics/ReviewBlock.tsx`: What changes / Now / After / Who decides, Apply with busy "Applying", plan state from the plan API (polls while running).
- `screens/insights/api.ts`: `useFindings(..., state)`, `getPlan`, `unhideFinding`. `words.ts`: `SUGGESTION_WORDS`.
- Docs: content.md words, CHANGES entry, web-console spec paragraph and change note.
- e2e: `docs/work/LOOK181-e2e.patch` (new `analytics-suggestions.spec.ts`), not committed under `e2e/`.

## Not done (needs the owner of the switch task, P31)
- DoNext, ActionWizard, Finding, steps are NOT deleted: still used by `routes.tsx`, `InsightsScreens.ts`, Overview (`findingPath`), `OverviewLine`, `RepositoryPanes` (`changePath`). `steps.ts` is also used by the new page. P31 wires routes to the new components and then deletes them.
- Routes `/analytics/suggestions` and `/analytics/suggestions/:id` not wired (P31).

## Tests
- vitest `src/screens/analytics src/screens/insights`: 10 files, 70 tests pass (7 new). tsc, eslint, prettier clean. `docs_check --strict` 0 errors 0 warnings.
- Parity pairs and 16-layout smoke: not run (cloud has no prototype browser harness here, routes not wired yet); run at the join.
