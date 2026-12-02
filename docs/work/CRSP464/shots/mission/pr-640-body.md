CRSP509 (RELEASE-88 layout fidelity, briefs N, Q, R): Mission Control in the approved prototype's arrangement. Wave 1 placed the menu. Wave 2 started the page bodies. Wave 3 makes both sides of every pair show the same numbers, then lists what still differs, route by route.

**Status: NOT READY.** Head `d097745356d5611eb3cfdfd7d71b6b8d2488be44`.

## Changed in wave 3
- **Same numbers on both sides (R.md item 1).** The prototype fixture `e2e/tests/web-console/proto-data.ts` now also gives:
  - the pool size of each machine (`pool_cpus`, `pool_memory_gib` from the prototype's `pool`)
  - the `demo-admin` account
  - an open live stream whose first event is the prototype's snapshot, so the rail reads "live updates" (a stand-in `EventSource`, test side only)
  - the queue forecast (`queue_eta` from `startsAt`) and the planned machine and runner of each waiting job
  - "not known" load for the stopped mac, as in the prototype's card
  - the machine uptime (windows 99.6 / 99.9 / 99.7 % online, the eight periods)
- **Overview machine card (web-console R5.20, behaviour):** the title is the pool size the owner set, else the machine facts (`build-linux-01 8 CPU / 24 GiB`). CPU and Memory are measured against that size (`5 of 8`, `14.9 of 24 GiB`). The card's own doc already said "pool size in the title"; the code read the facts. Spec R5.20 and `changes/CRSP509.md` updated.
- Data loading: unchanged seam. The e2e `Mock` answers every call through `protoData(mock)` and `protoStream(page)`. No demo mode in production code.

## Numbers that differ for a real reason
- **Machines online, 3 of 5 (prototype: 4 of 5).** The console counts only active machines as online. The stopped mac-mini-01 is online but not taking jobs; the prototype counts it.
- **No runner fits, 6 (prototype: 5).** The console counts `machine_drained` jobs as no runner fits; the prototype does not.
- **mac-mini-01 card title** shows `10 CPU / 16 GiB` (no pool size set, so the facts). The prototype shows the bare name.
- **Memory on the machine page:** `34.4 GB` (decimal) against the prototype's `32 GiB`.

## Differences per route at 1300 px (prototype left, app right)
- **All routes:**
  - no Problem banner (prototype: "Problem 2", build-linux-03 offline, octo/infra label). The console has no offline-machine or label banner yet.
  - no `crsp ...` command line beside the title and pane heads
  - the console's own sub-tab row repeats the rail's sub-pages
  - the key strip has no `Ctrl+K Commands` chip and no "Data as of 2026-11-29 14:32"
  - JetBrains Mono not shipped; the console falls back to a system monospace
- **overview:**
  - counters have no state lamps, trend lines or link lines
  - no `MACHINES 5` panel around the units
  - units lack the state line (Busy, Taking jobs), the Load gauge with its budget tick, the slot bulbs and the "over its load budget" lamp
  - bars are smooth, not segmented
  - **Jobs over time (R.md item 5): not matched yet.** The fixture has no job history (start, end, machine, slot), so the app rows stay empty. The window is a fixed 3 h, not the prototype's 12:00 to 17:00 with `now 14:32`. The rows, labels and legend are not the prototype's thin slot lines either.
  - after the units: the prototype has Next to start (countdown), Doctor annunciator, Best next change + Routing labels, Jobs over time, and the board. The app has Next to start + Routing labels, and Jobs over time below.
- **machines:**
  - the prototype is one table: CPU / GiB per machine, a state lamp, Change the pool size
  - the app adds the pool size cards below
  - the chips have no counts
- **machine:**
  - no breadcrumb in the bar
  - no left section index (01 Facts ... 09 Remove crsp) with the Load gauge
  - facts as a two-column grid in the prototype, a list in the app
  - uptime tiles and table are now filled in the app (same numbers), but drawn differently
- **pool:**
  - counters lack lamps and trends
  - queue plan rows: same jobs, starts and runners now; the prototype has T-n min, starts below, Needs you rows tinted, and an "Open Queue Analysis" link
- **jobs:**
  - the prototype has the state strip (bar and counts), the state chips with commands and the filter summary line
  - the app's filter pane is open and the job table shows one row in its scroll box
- **repositories:**
  - the prototype has three columns (Needs you 2, Using the pool 3, Not using 2), the public-repository note and the GitHub App facts
  - the app has one list, 0 of 7 ready (no readiness or scan data in the fixture yet)
- **suggestions:**
  - the app fixture has no suggestion data: the app shows 2 demo suggestions, the prototype 5
  - repository chips All / octo/app / octo/api / octo/data
- **add-machine, ux, runner:** shared console bodies, not ported.
- **393 px:** all routes: the page bodies above stack differently; rail band matches.

## Tests
- `OverviewPanes.test.tsx`: a new test (pool size before facts). It fails on the old code and passes now. `screens/overview` + `scripts/design`: 262/262.
- Typecheck, eslint, prettier clean. `docs_check --strict` (dev-standards pin 6c7bb04): 0 errors, 0 warnings. Pre-push gate passed.
- **Pixel gate:** each pair is cut into 8×8 px cells. A cell counts when its mean colour differs by more than 40/255. The tolerance is now per route **and** per width: the wave 3 measure + 0.02, rounded up. Nothing is ignored.

| route | px | wave 2 | wave 3 | tol |
|---|---|---|---|---|
| overview | 1300 | 0.140 | 0.140 | 0.16 |
| machines | 1300 | 0.105 | 0.110 | 0.13 |
| machine | 1300 | 0.114 | 0.130 | 0.15 |
| pool | 1300 | 0.129 | 0.126 | 0.15 |
| jobs | 1300 | 0.123 | 0.124 | 0.15 |
| repositories | 1300 | 0.117 | 0.117 | 0.14 |
| suggestions | 1300 | 0.126 | 0.126 | 0.15 |
| add-machine | 1300 | 0.118 | 0.118 | 0.14 |
| ux | 1300 | 0.184 | 0.184 | 0.21 |
| runner | 1300 | 0.116 | 0.116 | 0.14 |
| overview | 393 | 0.247 | 0.249 | 0.27 |
| machines | 393 | 0.230 | 0.233 | 0.26 |
| machine | 393 | 0.235 | 0.235 | 0.26 |
| pool | 393 | 0.215 | 0.221 | 0.25 |
| jobs | 393 | 0.266 | 0.269 | 0.29 |
| repositories | 393 | 0.237 | 0.239 | 0.26 |
| suggestions | 393 | 0.240 | 0.243 | 0.27 |
| add-machine | 393 | 0.256 | 0.257 | 0.28 |
| ux | 393 | 0.214 | 0.216 | 0.24 |
| runner | 393 | 0.213 | 0.212 | 0.24 |

The share barely moved. The data changed text, not the arrangement of the page bodies, and those bodies make up most of the off cells.

## Pairs
Branch `CRSP509-shots`, `docs/work/CRSP464/shots/mission/`: `<route>-<1300|393>-proto.png / -app.png / -pair.png` for overview, machines, machine, pool, jobs, repositories, suggestions, add-machine, ux, runner, plus `pixels.json`. The e2e spec (cloud sandboxes cannot push spec files) is `mission-shots.spec.ts.txt` there.

## Routes that still differ: all 10
overview, machines, machine, pool, jobs, repositories, suggestions, add-machine, ux, runner. Also open: light mode, 360 px and 70/130 % text pairs, and the JetBrains Mono font.

## Next (wave 4)
1. A layout screen seam for per-route bodies. Radar's `packages/ui/src/layouts/screens/` on #638 is the candidate. Mission should reuse it, not add a second seam.
2. Port the Overview wall from it: the MACHINES panel, units with Load/Slots, the annunciator, the countdown and Jobs over time.
3. Fixture data for suggestions, repository readiness and the Doctor findings.
