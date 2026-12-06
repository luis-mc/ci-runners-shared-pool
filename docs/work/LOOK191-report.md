READY

# LOOK191: Analytics landing and switch (port P31)

Branch `LOOK191-analytics-home` off `origin/CRSP694-join2` (9c0a1261). Draft PR base `CRSP694-join2`.

## Built
- `screens/analytics/AnalyticsHome.tsx` + `words.ts`: lead from the three questions, live line, tiles Pass rate and Pool busy, panes Slower? (trends, 32 bars), Waiting why? (`getWaitSplit` group `os_arch`, fold Waits by runner label), Runner or code? (failure causes), folded Tests and Guardrails, More analytics (8 rows incl. Insights and Queue analysis, suggestions line Q-A13). Each pane loads and fails on its own.
- `routes.tsx`: every Analytics route wired (index, suggestions, suggestions/:id, tests, guardrails, insights, savings, compare, charts, failures, elsewhere; finding pages kept because `RepositoryPanes` links to them). Queue analysis stays routed in `App.tsx`.
- Deleted: `insights/{DoNext,InsightsLayout,Tests,Guardrails}` and DoNext test. `InsightsScreens.ts` now holds only the finding pages. `bundle-size.test.ts`: `range` chunk entry removed (one chunk now). `realNumbers.test.tsx`: empty Suggestions state read at `/analytics/suggestions`.
- Docs: `content.md`, `CHANGES.md`, spec R5.199, change note `docs/features/web-console/changes/LOOK191.md` written by hand (`docs_fold.py` not in this sandbox).
- Owner answers followed by recommendation: Q-A1 (More rows), Q-A5 (digest on Insights page: not added, see below), Q-A13 (one line), Q-X4 (Queue analysis at `/analytics/queue`).

## Tests
- tsc clean, eslint clean, vitest apps/controller-console: all pass except AuditLog and ConfigExport export tests, which fail the same on the base (not mine).
- New: `AnalyticsHome.test.tsx` (7).

## Left to the join
- e2e (cannot run here): `docs/work/LOOK191-e2e.patch`, on top of CRSP694-e2e.patch (replaces the Suggestions landing test in analytics-layout with a landing test; trends and failure-causes fixtures). Other specs that open `/analytics` expecting the old Suggestions table (a11y, keyboard, perf, ux-*) were not checked.
- Parity pairs 1300/393, Radar every preset, Terminal and Bulletin, 16-layout smoke; per-detail difference list not produced.
- `docs_check.py` not available here.

## Differences / open
- Waiting why? note says "N machines, M slots" (no "one Mac mini"; no machine model in the API). Footer says "More slots would cut the wait" for every system.
- Flaky cause links to History `?result=failed` (no flaky filter on History yet).
- Weekly digest (Q-A5) not moved to the Insights page: `Insights.tsx` untouched; needs owner/next task.
- Wait by system label link uses `?q=label:<os>`.
