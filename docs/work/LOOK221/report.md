# LOOK221 report: filters collapsible on phones (D362)

Branch `LOOK221-collapsible-filters` (from `LOOK219-mobile-lists-menu`), draft PR #907 to `LOOK145-prototype-review`.

## What changed
- One shared part: `packages/ui/src/components/FilterBar.tsx`. Under 700 px (`usePhone`, the shared phone break) it folds to one line: **Filters** (`Filters · n` when n filters are on), the count ("23 jobs"), and the page's own `extra` (export button, view switch). Under it the filters that are on show as small chips (`State: Running ×`), each a button that turns its filter off (read out "Remove State: Running"); an always-set filter (Analytics range) shows as muted text.
- Filters is a disclosure (`aria-expanded`, `aria-controls`) that opens the search and every filter **in place** under the line, one per line, full width, with **Clear all** (off with a read-out reason when nothing is on) and primary **Done**. Focus goes to the first control on open and back to Filters on close; Escape closes.
- Picked in place over the PickerSheet: filters apply at once (as on desktop), so a sheet's Cancel would lie; one form everywhere.
- Folded by default; open/folded is kept per list (address + list name) while the app runs, so a data refresh or remount never folds it. Filter values stay in the address (`useQueryFilters`) as before.
- 700 px and wider: the old control row, unchanged (`WideFilterBar`).
- Styles: `ds-filter-bar[data-phone]`, `__line`, `__chips`, `__chip`, `__panel`, `__foot` in `packages/ui/src/components.css` (tokens only).
- Words: `DEFAULT_FILTER_BAR_WORDS` / `FilterBarWords` in the shared part, `FILTER_BAR_WORDS` in prototype `words.ts`, content.md "Filter bar phone words, LOOK221".
- Docs: components.md 11, CHANGES entry, content.md section, web-console change note LOOK221; visuals and index regenerated with the CI-pinned dev-standards (db9a623).
- Not touched: Table, rows, jobs/runs row code (LOOK220).

## Pages that get it (all use the one FilterBar)
Repositories (`/repositories`), Runs (`/runs`, `/runs/history`), Jobs (`/jobs`, `/jobs/history`), Pool > Repositories (`/pool/repositories`), Pool > Machines (`/pool/machines`), Pool > Runners (`/pool/runners`), Analytics (`/analytics`, `/suggestions`, `/savings`, `/compare`, `/charts`, `/elsewhere`), Settings > Audit (`/settings/audit`), Research (`/research`).
Checked with no filter bar (nothing to change): `/repositories/history`, `/pool/configuration`, `/doctor`; machine, runner and repository detail pages draw no FilterBar.

## Checks
- `packages/ui` vitest: 133 files, 1395 tests pass (new `FilterBar.test.tsx`: fold, chips remove, open/focus/Escape, Clear all/Done, open across refresh, desktop unchanged).
- `scripts/design` vitest: 12 files, 240 tests pass.
- Typecheck: ui, prototype, console, web pass (pre-push).
- docs_check --strict: 0 errors, 0 warnings.
- Headless (Playwright) 19 routes x 360/393/1300 = 57 loads: 0 console errors, 0 sideways scroll, 0 overlapping elements in the bar; on phone every bar opens (aria-expanded true, focus inside, no sideways scroll), Escape closes and focus returns to Filters. Folded bar height 44 px on Jobs at 393 (was ~300 px); 96 px with two filters on. Filters set via the panel land in the URL and survive reload.
- Screenshots: `docs/work/LOOK221/<route>-<width>.png`, `-open.png` (panel open), `jobs-filtered-360/393.png` (chips).

## Steps
- [x] Step zero: setup, branch, draft PR #907
- [x] Shared FilterBar phone fold + tests + CSS
- [x] Words and design-system docs
- [x] Headless checks and screenshots
- [ ] CI green on head: BLOCKED. Since 19:12 Lisbon the repo has 8 workflow runs queued with no jobs and 0 in progress (also LOOK220, LOOK222, LOOK224); the push of f7a73da0 created no run at all. Not a failure of this branch; needs the Actions queue unstuck, then the runs on the head.
