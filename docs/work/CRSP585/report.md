# CRSP585 report: Sheet layout, part 2 (NOT READY)

Draft PR #694 (`CRSP585-sheet-setup` into `CRSP571-layout-sheet`), head 57004dfe. Baseline pairs: branch `CRSP585-shots`, `docs/work/CRSP464/shots/sheet/`.

## Done
- Branch cut from `origin/CRSP571-layout-sheet`; merged `CRSP555-integration`, `CRSP529-integration`, `main`. Draft PR open.
- Shots tooling restored and made layout-aware (`LAYOUT=sheet`); full-page pairs at 1300 and 393 px, dark.
- Sandbox fixes needed to push (not in the repo): Node 24 (`npm i node@24`), gitleaks and golangci-lint 2.15.0 built with go1.27.4. All pre-push guards pass.

## Measured (8x8 cell share, limit 0.10 / 0.16)
| Route | 1300 | 393 | Status |
|---|---|---|---|
| machines | 0.242 | 0.438 | FAIL, no fix landed |
| machine, runner, add-machine, repositories, suggestions, ux frame | not shot | not shot | not started |

## Findings for machines
- Frame, shared by every route and so also by CRSP571: the app uses `menuPlacement="rail"`; the prototype has a top tab row (numbered), a sub-tab row, an A1 bar with Copy, and a status line with the cursor. Trying `menuPlacement="top"` looked closer but raised the share to 0.282, so it was reverted.
- Rows: the prototype is dense (about 49 px rows, two-line Pool cell with meters, State icon+word, Action column "Change the pool size", offline row dimmed, "Add a machine" in the sheet's last row). The app shows 69 px rows, no Action column, 3 of 5 rows (page height 1658 vs 958 px), and no meters.
- Counts and words: header "4 of 5" now matches. Machine page word "Busy" matches after CRSP555. The prototype's "Needs you 2" in the header is missing in the app.
- The prototype shows "Pool setup" as a tab with a solid border; the app wraps it to a second line at 1300 px.

## Left for the next agent
Frame first (one owner, coordinate with CRSP571), then machines (rows, State, Action, meters), then the other routes in the order of AE.md. No spec change note or docs_check was done because no code changed.
