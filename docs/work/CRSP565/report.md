# CRSP565 report: neon part 1 (overview, pool, jobs, run). NOT READY

Branch `CRSP565-neon-boards` (cut from `origin/CRSP565-layout-neon`, merged CRSP555-integration, CRSP529-integration, main), draft PR 684 into the layout branch. No route layout work landed; the head is the merge only.

## Baseline (full page, dark, same data, 8x8 cell share, `tooling/cells.sh`)

| Route | 1300 px | 393 px | Bar |
|---|---|---|---|
| overview | 0.336 | 0.546 | 0.10 / 0.16 |
| pool | 0.341 | 0.433 | |
| jobs | 0.273 | 0.382 | |
| run | 0.201 | 0.482 | app shot is 900 px high: route `/pool/runs` is probably wrong, needs the right app route |

Pairs and tooling (`.txt` copies of the specs) are on `CRSP565-shots` at `fd1bacf9`, `docs/work/CRSP464/shots/neon/`.

## Why it stopped

- The neon layout has only CSS and a thin Frame; every screen is the shared one. The prototype's Overview has a different composition (hero with "4 of 5 machines online", the jobs board "Where the jobs are", Next to start / Routing labels column, machines cards, timeline form). Closing 0.34 to 0.10 needs layout-specific screen parts, as the radar and mission branches did (thousands of lines per pair of routes). One CSS try (six stat tiles in a row, tighter padding) moved overview 0.336 to 0.332 and made pool worse (0.341 to 0.351); reverted.
- The prototype is also missing from `main` (`apps/console-concepts` exists only at `0b81634b`); I used a worktree of that commit.
- Time went to the push gates: Node 24 (installed from npm), gitleaks and golangci-lint built with Go 1.27.4 locally.

## Left

All four routes: FIX, none done. Pool map from the shared `PoolTree`, jobs board and run screen need neon screen parts. Counts match the prototype (8 / 1 / 11 / 5, "4 of 5") after CRSP555/CRSP529.
