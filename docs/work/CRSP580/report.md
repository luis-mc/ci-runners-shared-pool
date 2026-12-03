# CRSP580: Phosphor layout, part 2 (report, 03 Dec 2026)

Result: **NOT READY**. Draft PR #691 (`CRSP580-phosphor-setup` into `CRSP566-layout-phosphor`), head on origin `57004dfe` (setup merges only). One route has a code change, committed locally as `7d4026cd` and not pushed (see Blockers); its patch is `machines-action-column.patch.txt` in this folder.

## Done
- Branch cut from `origin/CRSP566-layout-phosphor`, merged `CRSP555-integration`, `CRSP529-integration`, `main` (no conflicts); draft PR opened.
- Tooling: the bulletin tooling from `CRSP511-shots`, with `LAYOUT` env for prototype path and preferences fixture (`pairs.spec.ts.txt`, `proto-fixture`). Needs Node 24 (`/opt/node24`) and `/usr/bin/python3` (numpy, pillow). Prototype run from a worktree at LOOK76 `0b81634b`.
- Full-page pairs, 1300 and 393 px, dark, all 7 routes, branch `CRSP580-shots` (`docs/work/CRSP464/shots/phosphor/`, half-size jpg pairs, prototype left).
- Machines: Action column with *Change the pool size*, per-machine pool size cards removed from the list (Overview card keeps them); test updated (43 pass), tsc and eslint clean; next-version `content.md` and `CHANGES.md` entries and `web-console/changes/CRSP580.md` note written first.

## Cell share (8x8, full page; bar 0.10 / 0.16)
| Route | 1300 before | 393 before | 1300 after | 393 after | State |
|---|---|---|---|---|---|
| machines | 0.377 | 0.524 | 0.397 | 0.507 | FAIL, Action column in, share not lower |
| machine | 0.419 | 0.543 | - | - | not started |
| runner | 0.300 | 0.492 | - | - | not started |
| add-machine | 0.368 | 0.455 | - | - | not started |
| repositories | 0.387 | 0.500 | - | - | not started |
| suggestions | 0.432 | 0.502 | - | - | not started |
| ux | 0.443 | 0.547 | - | - | exempt (frame only) |

## Why the share does not move
Differences are spread over the whole page (band share 0.2 to 0.8 from top to bottom on Machines), not in the table. The prototype's Phosphor is its own 1856-line TSX and 2138-line stylesheet: a banner with the prompt line `crsp > crsp machine list`, F-key tabs, sub-tabs in italics, a large title bar, boxed panes with a numbered header and a `$ crsp ...` command line, boxed filter chips with counts, and a footer key legend. The app's Phosphor layout is 287 lines of CSS on the shared frame. Matching 0.10 needs that frame and pane skin ported (layout frame and shared CSS, which belong to the frame owner and CRSP566), then per-route work. Doing the routes first would be re-done after the frame lands.

## Remaining differences on Machines (all FIX, not done)
State cell icon and word per state with the second line ("over its load budget") and tint plus left bar for problem rows (the shared Table has no row flag); chip counts (Online 3, Finishing jobs 0, Not taking jobs 1); pane header `1| MACHINES 5` and `$ crsp machine list`; primary button position; frame.

## Blockers
- Pre-push gate fails on code I did not touch: G1 (7 per-test timeout breaks) and G4 (6 sleep breaks, Go test files merged from `main`: `agentlink/deps_test.go`, `api/handlers_repos_refresh_test.go`, `notify/notify_test.go`, `runners/view_cache_test.go`, `updatewindow/web_test.go`, `images/persistent_test.go`), and the sandbox has no golangci-lint that reads the repo's Go 1.27.4 (installed 2.5.0 is go1.25). I did not use `--no-verify`. The code commit `7d4026cd` is in the sandbox only; apply the patch here.
- `docs_check.py` and `docs_fold.py` (luismc-docs) are not in the sandbox: the change note was written by hand in the file format of `CRSP529.md`; `change_notes.py check` passes. Run `docs_check.py` before ready.
- Node 24 is at `/opt/node24` (default is 22, which pnpm refuses).

## Next
1. Frame owner lands the Phosphor frame and pane skin (banner, tabs, prompt line, pane header, chips, footer legend); then re-shoot.
2. Apply `machines-action-column.patch.txt`, then State cell and row flag, then machine, runner (board first, full width), add-machine (frame and spacing only), repositories (three groups, one action bar, Repair), suggestions (compact numbered rows, confidence meter, All chip).
