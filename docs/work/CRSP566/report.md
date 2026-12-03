# CRSP566 report: Phosphor part 1 (overview, pool, jobs, run)

Status: NOT READY. Stopped after setup and the baseline shots; no route fixed. Reason below.

## Done
- Branch `CRSP566-phosphor-boards` cut from `origin/CRSP566-layout-phosphor`; merged `CRSP555-integration`, `CRSP529-integration`, `main`. Draft PR #686 into the layout branch.
- Baseline pairs (full page, 1300 and 393, dark) on `CRSP566-shots` (5d8cedb6), `docs/work/CRSP464/shots/phosphor/`. Tooling: the Bulletin tooling with `LAYOUT=phosphor`.

| Route | 1300 | 393 | Bar |
|---|---|---|---|
| overview | 0.437 | 0.439 | 0.10 / 0.16 |
| pool | 0.436 | 0.444 | |
| jobs | 0.385 | 0.472 | |
| run (`/pool/runs/100`) | 0.323 | 0.480 | |

## Blocker (needs owner)
Phosphor is a chrome-only re-skin and cannot reach the bar with CSS on the shared pages: the prototype Overview has numbered panes
(NEEDS YOU, DOCTOR, BEST NEXT CHANGE, NEXT TO START, MACHINES) in a different order and structure from the console page.
Bulletin and Radar solved this with the screen-template mechanism (`LayoutInfo.screens`, `packages/ui/src/layouts/screens/*`,
page wiring in the console). That mechanism is on `CRSP508-layout-radar` / `CRSP511-layout-bulletin` and not on `main`, so the
Phosphor layout branch (cut from `main`) has none. Porting it here would copy shared registry and page wiring that the other 12
layout branches would copy as well (conflicts at the join). Not decided alone.

Decision needed: (a) land the screen-template mechanism on `main` (or one integration branch) and re-base the 13 layout branches, or (b) allow each layout branch to cherry-pick it. Then this task resumes with route-by-route work.

## Notes
- Run route: prototype `run` is the single-run board; the app route is `/pool/runs/<id>`; the fixture's run id for the prototype data is not confirmed (used 100).
- Env: sandbox needs node 24 (`/opt/node24/bin`), gitleaks 8.30.1 and golangci-lint 2.15.0 with GOTOOLCHAIN=go1.27.4 for the pre-push hook.
