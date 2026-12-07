# LOOK218 report

Branch `LOOK218-images-github-settings`, draft PR to `LOOK145-prototype-review`. Review prototype only (D328).

## Status
- [x] Step zero: setup, base = merged review of LOOK214-217 (patch review-1207), typecheck green.
- [x] 0 Table sideways scroll (Doctor 'To fix')
- [x] 1 D346 one Images page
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

## 1. D346 one Images page

- One page `ImagesScreen` (pages217.tsx) at /pool/shared/images, tabs Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings. Downloads (offline packages) sit under Mirror (the owner's tab list has no Downloads tab).
- One data source: `images218.ts` joins the registry versions (registry217) with their builds (services217data). The build of an image (building now with step, failed, built when) is folded into the head version's row (Build column). Build data renamed to the registry names (linux-base, rust-cross, moobable/node22, finance/python312) so the same image has one name and one state everywhere; profiles renamed to match.
- Status line: `N of M images up to date · registry X of Y GB · caches X of Y GB · build running: … · pulling …`, computed from the same rows (up to date = head with no failed build, no build running, no update waiting).
- Notices: build failures (Build again) and registry needs (scan failed, critical, budget, Replace) each once above the tabs.
- /pool/shared/registry redirects to /pool/shared/images keeping `?tab=` (images, mirror, retention, scans, settings keep their ids) and other query params. Demo presets open /pool/shared/images.
- Shared services: one 'Images' row, its state and line from the same summary.
- Removed second implementations: `RegistryScreen` (services217 and the older setup8 one), `ImagesPageScreen`, setup6 `ImagesScreen`, setup8 `ImageFolds`/`ImageProblems`, elements9 `SharedScreen` (unused second Shared services list). 'Open Image registry' links removed (same page now).
- Table fit: Images tab merged 'Last pulled' into 'Pulls, 7 d' and lets Build/Pulls wrap; Size is secondary at phone. All tabs: no sideways scroll at 1300/393/360.
- Known shared limit (not changed): with `fold="lines"` at phone width, more than two cells on one line spill into implicit grid columns; pages keep at most three line-2 cells.
