# CRSP724 WP0 report (shared contract)

Status: IN PROGRESS (step 1 of 3 done: packages/ui forward patch).

## Step 1: packages/ui (done)
- Added: RowTimeline, JobLog (+ `onOpenStep`, `loadingText`, step `loaded`/`loading`), FilterBar/useQueryFilters (SelectField `compact`), ExpandAll/useFold, SettingRow(s), PercentMeter, RowDetail; tests Look211, Density199, statReadout.
- Merged: Status iconOnly, Table found/wrap (main's HScroll placement kept), FactGrid dense, CardGrid columns, StatTile/StatReadout, Shell area-current, Radar/Prompt Frame, tokens (type scale), components.css (+656 lines; duplicate trend-bars block dropped), TrendBars `TREND_BARS` alias.
- `.ds-table` overrides of proto.css were already in ui (`:has(.ds-row-detail)`): no app CSS needed.
- Docs: next-version components 129-135, amended list, tokens, CHANGES C11.
- Checks: ui typecheck, lint, vitest (120 files) green.
