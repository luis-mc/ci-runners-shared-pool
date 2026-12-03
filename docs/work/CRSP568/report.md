# CRSP568: Pool Map layout, part 1 (overview, pool, jobs, run): NOT READY

PR #692 (draft, into `CRSP568-layout-poolmap`), branch `CRSP568-poolmap-boards`, head 57004dfe (merges of CRSP555-integration, CRSP529-integration, main; no route code yet). Baseline pairs on `CRSP568-shots` (855421a8), `docs/work/CRSP464/shots/poolmap/`.

## Cell share (full page, dark, same data), baseline

| Route | 1300 px (limit 0.10) | 393 px (limit 0.16) | State |
|---|---|---|---|
| overview | 0.248 | 0.403 | share, no fix pushed |
| pool | 0.266 | 0.279 | share, no fix pushed |
| jobs | 0.259 | 0.285 | share, no fix pushed |
| run | 0.228 | 0.259 | share, no fix pushed |

## What I found

- The Pool Map layout in `packages/ui/src/layouts/poolmap/` is a 257-line CSS re-skin of the shared screens. The prototype (`apps/console-concepts/src/layouts/poolmap/`, 3211 lines, 1221 of CSS) draws different content: Overview has a "Needs you" banner, the "Where the jobs are" board (Queued, Finding a runner, Waiting for room, Starting, Running, Finished per repository), a pool strip and machine cards. Page heights differ (overview 2280 vs 3124 px, pool 4022 vs 2371, jobs 2613 vs 4371). A CSS pass moved overview 1300 from 0.248 to 0.250 (lens bar as equal cells, 44 px), so I reverted it.
- Reaching 0.10 needs new shared parts (job board, pool strip, machine cards, the Pool map with wires) per route, not CSS. That is the PoolTree and board work of CRSP549/CRSP550 for Bulletin; it does not exist yet for Pool Map.
- The prototype screen `run` is a 900 px stub at 1300 px; the app has no matching screen. The baseline compares it to `/pool/jobs`. Needs an owner call: skip `run` for Pool Map or define the screen.
- Tooling in a cloud session needed: Node 24 (npm package `node@24`), gitleaks and golangci-lint built with go1.27 for the pre-push hook, numpy and Pillow for Python 3.11. The shots tooling is the Bulletin copy with `LAYOUT` env (default poolmap) for the screen path and the preferences fixture.

## Next

One agent per route with the shared board parts from the Bulletin and Mission waves reused; decide `run` first.
