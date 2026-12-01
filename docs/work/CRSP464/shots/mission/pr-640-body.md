# PR #640 body, wave 2 (draft: the edit through the API was refused in the routine run)

CRSP509 (RELEASE-88 layout fidelity, briefs N and Q): Mission Control in the approved prototype's arrangement. Wave 1 placed the menu; wave 2 starts the page bodies and puts the same data on both sides of every pair.

**Status: NOT READY.** Head `9f4ef2c2f9cae6d7753d2ad5d1b5a1f9228b8062`.

## Changed in wave 2
- **Same data on both sides (rule 1):**
  - `e2e/tests/web-console/proto-data.ts` and `proto-data.json` hold the prototype's `data.ts` (LOOK76 `0b81634b`), mapped to the controller API through the existing e2e `Mock` seam. No demo mode was added to production code.
  - The app clock is fixed at the prototype's `2026-11-29 14:32 UTC`.
  - The event stream is left open, so no "live updates paused" note appears.
  - The counts match: Running 8, Starting 1, Queued 11, 1 384 min, $11.07, `JOBS 48`.
  - **One number differs for a real reason:** No runner fits is 6 in the app and 5 in the prototype. The console counts `machine_drained` jobs as no runner fits; the prototype does not.
- **Seam (additive):** `MissionFrame` puts `data-screen` on `.mission-shell` (`overview` or `page`).
- **Every page:** the prototype's title line, pane heads in small capitals with a boxed count, and the content padding.
- **Overview:**
  - six counters in one row from 1100 px (3 per row from 720 px, 2 on a phone), each with the state bar on top and a large value
  - machine cards as units with a state bar
  - sections in the prototype's order
- **Docs:** `web-console/spec.md` paragraph and `changes/CRSP509.md`.

## Tests
- 5 new `mission.test.tsx` tests: they fail before and pass after.
- `@crsp/ui` 1039/1039; `scripts/design` 240/240.
- Typecheck, eslint, prettier: clean. `docs_check --strict`: 0/0. The pre-push gate passed.
- **Pixel gate:** a pair is cut into 8x8 px cells; a cell counts when its colour differs by more than 40/255. The tolerance is the wave 2 measure + 0.02, so any further drift fails. Nothing is ignored. It is a drift gate, not proof of sameness.

| route | px | cells off |
|---|---|---|
| overview | 1300 | 0.140 |
| machines | 1300 | 0.105 |
| machine | 1300 | 0.114 |
| pool | 1300 | 0.129 |
| jobs | 1300 | 0.123 |
| repositories | 1300 | 0.117 |
| suggestions | 1300 | 0.126 |
| add-machine | 1300 | 0.118 |
| ux | 1300 | 0.184 |
| runner | 1300 | 0.116 |
| overview | 393 | 0.247 |
| machines | 393 | 0.230 |
| machine | 393 | 0.235 |
| pool | 393 | 0.215 |
| jobs | 393 | 0.266 |
| repositories | 393 | 0.237 |
| suggestions | 393 | 0.240 |
| add-machine | 393 | 0.256 |
| ux | 393 | 0.214 |
| runner | 393 | 0.213 |

## Pairs
Branch `CRSP509-shots`, this folder: `<route>-<1300|393>-pair.png` for overview, machines, machine, pool, jobs, repositories, suggestions, add-machine, ux, runner. The e2e spec is in `mission-shots.spec.ts.txt`.

## Routes that still differ: all 10
- **overview:**
  - no status-sentence caution box
  - no counter lamps, trends or visible links
  - machine units have no Load meter, lamp or slot bulbs, and no `MACHINES` panel around them
  - no annunciator and no countdown
  - the timeline is not mapped
- **machines, machine, runner, repositories, add-machine, suggestions, ux:** the shared console bodies.
- **pool, jobs:**
  - the sub-tab row is duplicated in the page
  - missing: the state strip, the state chips with commands, the filter summary and the restacking table
- **All routes:**
  - no `crsp` command line and no breadcrumb trail
  - light mode, 70/130 % text and 360 px pairs not captured
