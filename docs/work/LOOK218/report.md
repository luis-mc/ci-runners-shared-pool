# LOOK218 report

Branch `LOOK218-images-github-settings`, draft PR to `LOOK145-prototype-review`. Review prototype only (D328).

## Status
- [x] Step zero: setup, base = merged review of LOOK214-217 (patch review-1207), typecheck green.
- [x] 0 Table sideways scroll (Doctor 'To fix')
- [ ] 1 D346 one Images page
- [ ] 2 D347 GitHub App Repositories read-only
- [ ] 3 D348 remove Update channel
- [ ] 4 Settings parity map
- [ ] 5 D349 TimePicker
- [ ] Checks, screenshots

## 0. Table overflow (shared Table)

Cause: the row action column was capped at the token width (`max-inline-size: --ds-row-action-width[-wide]`, 12rem = 192 px for ProblemTable's wide column) while its button has `min-inline-size: max-content`. 'I did this, check again' is 200 px, so it spilled 16 px out of its cell: frame 1250/1234 at 1300 px, HScroll drew its bar and scrolling cut the first column. Reproduce: `/doctor?preset=now-queue` (Raspberry Pi 5 offline). At phone width the same happened in the `fold="lines"` row grid (+8 px), because the later `[data-wide]` rule beat the phone rules.

Fix (packages/ui components.css + Table.tsx, nothing per page): action column has a min width, no cap, so it widens to its widest button and all buttons share it; at phone, `fold="lines"` action is `max-content` and the `[data-wide]` variant is covered by the phone rules; in a non-one-line table a `grow` column wraps (`data-wrap`). Test added in parts.test.tsx. next-version components.md 15/57 + CHANGES.

Overflow check (`.ds-hscroll__box` and `.ds-table-frame` scrollWidth vs clientWidth, document too), after fix:

| Page | 1300 | 393 | 360 |
|---|---|---|---|
| /doctor (default and ?preset=now-queue) | ok (7 tables) | ok | ok |
| /pool/repositories | ok | ok | ok |
| /pool/machines | ok | ok | ok |
| /jobs, /jobs/history | ok | ok | ok |
| /pool/runners | ok | ok | ok |
| /pool/shared/images, /pool/shared/registry | ok | ok | ok |
| /pool/shared/github | ok (2 tables) | ok | ok |

Before the fix: /doctor?preset=now-queue 1250/1234 at 1300, 343/335 at 393, 310/302 at 360. No console errors on any of these routes.
