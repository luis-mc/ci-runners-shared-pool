# CRSP570 report: Pulse, part 1 (overview, pool, jobs, run)

Status: NOT READY. No route fixed. Blocked on a missing shared mechanism (below). Draft PR #696 into `CRSP570-layout-pulse`; baseline pairs on `CRSP570-shots` under `docs/work/CRSP464/shots/pulse/`.

## Done

- Cut `CRSP570-pulse-boards` from `origin/CRSP570-layout-pulse`; merged `CRSP555-integration`, `CRSP529-integration`, `main` (no conflicts). Draft PR #696 opened.
- Shots tooling copied from `CRSP511-shots`, made layout-aware (`LAYOUT` env, default `pulse`), pairs shot full page at 1300 and 393 px, dark, same data through the e2e mock seam.
- Baseline cell share (8x8 cells, 19 % threshold; pass bar 0.10 at 1300, 0.16 at 393):

| Route (app path) | 1300 | 393 |
|---|---|---|
| overview `/` | 0.205 | 0.385 |
| pool `/pool` | 0.212 | 0.380 |
| jobs `/pool/jobs` | 0.265 | 0.335 |
| run `/pool/runs/100` | 0.147 | 0.399 |

## Blocker

The Pulse layout in the app is CSS only (`Frame` with a rail menu, `pulse.css`). The prototype's Pulse pages are different page bodies: a strip of big numbers with block sparklines, Needs you, Doctor, a Machines table, and a step board (overview); similar bodies for pool, jobs and run. Cell share at or under 0.10 cannot come from CSS over the console's shared screens.

The way a layout arranges its own page body (`LayoutInfo.screens`, `layouts/screens/*.ts`, `lazyLayout(..., { screens })`) exists only on the Radar and Bulletin layout branches (CRSP508, CRSP511), in two different versions (Radar's has `statTile` and `headerNeeds`, Bulletin's has `numberKeys` instead). It is not on `main` and not on `CRSP570-layout-pulse`. Mission's layout branch has neither.

The AE brief says to fix "the layout's own files and shared parts" and does not name this mechanism. Picking one version of it for Pulse would conflict with the 12 other layouts at the join, so I did not guess.

## Decision needed (owner / orchestrator)

1. Land one version of the screens mechanism on `main` (or on a shared integration branch) and merge it into the 13 layout branches; then re-run CRSP570 (screens: overview, pool, jobs, run). This is the cleanest.
2. Or tell CRSP570 which branch's mechanism to cherry-pick; the join then reconciles it.

## Other findings

- The app's run page (`/pool/runs/100`) is 1522 px wide at a 1300 px viewport: horizontal overflow in the Pulse layout (a defect, FIX once the run body is built).
- Prototype's run screen takes `?run=<key>`; the pair uses the default run vs app run 100, so the run pair is a rough match until the fixture names the same run.
- Environment: this sandbox has Node 22 (repo wants >=24) and lacked `gitleaks`; `golangci-lint` was built with an older Go. I installed `gitleaks` and rebuilt `golangci-lint` with go1.27.4 under `~/go/bin`, and ran pnpm with `engine-strict=false`, so the pre-push hook ran in full (no `--no-verify`).

## Differences (all FIX, none done)

Structure of every route in the prototype (strip, Needs you, Doctor, machines table, step board, Map / Tree / Table) differs from the app's shared body; after CRSP555 / CRSP529 the header says "4 of 5 machines online", Running is 8 and No runner fits is 5 on both sides. The tile set itself differs: the prototype strip has Running, Queued 10, Failure, Jobs today, Slots busy, Money saved; the app has Running, Starting, Queued 11, No runner fits, Minutes saved, Money saved. Queued 10 vs 11 is a count defect to check once the strip is built.
