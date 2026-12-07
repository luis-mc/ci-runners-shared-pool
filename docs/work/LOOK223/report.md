# LOOK223 report: sortable columns always show arrows (D366)

Branch `LOOK223-sort-arrows` from `origin/LOOK145-review-1207`. No PR, no CI (owner, 07 Dec).

## Status
- [x] Step zero: setup, branch, start note
- [x] 1. Table and GroupedTable: active column solid ▲/▼, other sortable columns faded ↕ (`--ds-color-text-muted`), none on a column that does not sort
- [x] 2. Whole head cell is the button (`aria-sort` on the th: ascending / descending / none; name "Sort by Repository, ascending"); Enter/Space sort; hover and focus show the mark at full strength; the focus ring is the cell
- [x] 3. Phone: compact "Sort: Started ▼" control (shared Button + PickerSheet + ChoiceField) where the head row is hidden (Table < 600 px, GroupedTable < 700 px)
- [x] 4. Every prototype table through the shared part (list below)
- [x] Checks

## What changed
- New shared part `packages/ui/src/components/TableSort.tsx` (`SortHead`, `SortControl`, `SortMark`, `sortCellProps`, `sortRows`, `nextSort`, `DEFAULT_TABLE_SORT_WORDS`), exported from `@crsp/ui`.
- `Table`: uses the part; new optional `sortStart`, `sortWords`.
- `GroupedTable`: column `sort` (sorts the groups; items keep their order), `sortStart`, `sortWords`.
- `components.css`: th keeps its padding (head lines up with its cells in every layout), the button's ::before covers the cell; mark styles; `.ds-table-sort` phone control.
- Prototype `runjobs220.tsx`: run lists sort by Repository, Run and job, Branch or PR, Time, Started; start on Started descending. `words.ts`: `SORT_WORDS`.
- Docs: next-version components 15 and 121, content.md "Sort words, LOOK223", CHANGES entry, web-console spec line, change note LOOK223.
- Not touched: Segmented (LOOK225), chips (LOOK226).

## Tables that get it (57 pages found by crawling the prototype at 1300 px)
Every `Table` with a column `sort` and every `GroupedTable` with a column `sort`: history6, runs7, shared213, states209, services217, doctor214, research, analytics215, elements9, pages217, pool11, reporting11, settings215, tests6, runjobs220 (Jobs, Runs, machine and runner job lists).
- /repositories
- /pool
- /doctor
- /analytics
- /runs/history?repo=luis-mc%2Fmoobable
- /runs/history?repo=luis-mc%2Fci-runners-shared-pool
- /runs/history?repo=luis-mc%2Flan-link
- /pool/repositories?state=needs
- /runs
- /runs/history?result=failed
- /jobs
- /jobs?state=waiting
- /jobs/history
- /pool/machines
- /pool/machines/gameroompc
- /pool/machines/linuxsrv
- /pool/machines/winbuild
- /pool/runners
- /pool/configuration/machines/linuxsrv/runners/docker-4
- /pool/repositories/luis-mc/padevia
- /pool/shared/github
- /pool/configuration/machines/gameroompc
- /pool/machines/defaults
- /settings/audit
- /runs?repo=luis-mc%2Fmoobable
- /runs?repo=luis-mc%2Fci-runners-shared-pool
- /runs?repo=luis-mc%2Fdev-standards
- /pool/repositories
- /pool/shared
- /analytics/savings
- /analytics/compare
- /analytics/elsewhere
- /jobs/history?result=failed
- /jobs/history?q=label:macos
- /jobs/history?q=label:arm64
- /jobs/history?q=label:windows
- /jobs/history?q=label:linux
- /jobs/history?result=cancelled
- /pool/runners/rpi5/host-1
- /pool/runners/gameroompc/pool-1
- /pool/runners/gameroompc/pool-2
- /pool/runners/gameroompc/pool-3
- /pool/runners/gameroompc/pool-4
- /pool/runners/gameroompc/pool-5
- /pool/runners/gameroompc/pool-6
- /pool/runners/macmini/tart-1
- /pool/runners/macmini/tart-2
- /pool/runners/macmini/host-3
- /pool/runners/linuxsrv/docker-1
- /pool/runners/linuxsrv/docker-2
- /pool/runners/linuxsrv/docker-3
- /pool/runners/linuxsrv/docker-4
- /pool/runners/linuxsrv/docker-5
- /pool/runners/linuxsrv/docker-6
- /pool/runners/winbuild/native-1
- /pool/runners/winbuild/native-2
- /pool/runners/winbuild/native-3

## Checks
- Prototype typecheck: pass. packages/ui typecheck: pass.
- packages/ui vitest: 136 files, 1416 tests pass (new `TableSort.test.tsx`; `parts.test.tsx` sort test now uses the name "Sort by Name").
- scripts/design vitest: 12 files, 240 tests pass.
- Headless (Playwright) at 360, 393, 1300 px on all 57 pages (171 checks): 0 console errors, 0 sideways scroll, 0 overlap (button inside its head, mark not over the next head, phone control on screen, no phone control at 1300). Corner press on a head cell sorts; Enter and Space sort.
- docs_check --strict: 0 errors 0 warnings.
- Screenshots: one page of each kind at 360, 393, 1300; `sort-sheet-360.png` (the sheet), `sort-control-after-360.png` (after Done), `hover-machines-1300.png`, `focus-machines-1300.png`.

## Design system checklist
- CORE-1, CORE-3, CORE-5, CORE-7 checked. v4 followed, next-version changed: components 15, 121; content Sort words; tokens `--ds-color-text-muted`, `--ds-color-focus`; UX-16, UX-25, UX-49, UX-100.
- Shared parts: `Table`, `GroupedTable`, `TableSort`, `Button`, `PickerSheet`, `ChoiceField`. No hand-made button/table, no style=, no page CSS.

## Human check
- The faded ↕ reads as "can sort" without shouting; the phone control sits at the right above the rows.
