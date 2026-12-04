# LOOK137 report: prototype machine page keeps every live fact (D214)

Status: in progress. Live page read from origin/main `apps/controller-console/src/screens/pool/PoolMachineDetail.tsx`,
`MachineStats.tsx`, `MachineTimeline.tsx`, `SlotTimeline.tsx`, `machineHealth.ts`.

## Live facts (F-n) and where each lives in the prototype

Prototype page = `MachineScreen` (screens.tsx, `/pool/machines/:id`). The Setup machine page (`MachineSetupScreen`)
links to it ("See this machine's jobs"); the Pool link and the Setup link open the same page.

| F | Live fact | Prototype place |
|---|---|---|
| F1 | Status word (online / draining / offline) | Header lead + Status word at the top |
| F2 | Health badges (healthy, report is old, disk almost full, disk fills soon, ran out of memory, cannot reach GitHub, DNS fails, restarted unexpectedly, restart may stop jobs, restart pending, clock is off, agent / runner app out of date, slowed by heat, on battery, can go to sleep) | Problems first (the ones that need a look) with a Doctor link; the rest are rows in Machine facts |
| F3 | "Has not reported yet" and "last report is old" notes | Problems first (old report) / one note line |
| F4 | Key numbers: uptime, disk free, days until full, swap, connectivity, restart pending, power, sleep, clock skew, versions, Docker disk, temperature, load | Machine facts rows + Disks table |
| F5 | Disks bars (used of size per volume) | Disks table (one row per drive, used shown as Meter) |
| F6 | Disks table: disk role, path, free (size, %), size, days until full or note | Disks table: one row per drive, roles merged ("C:\ - system, crsp data, Docker") |
| F7 | Memory and CPU load bars (budget marks), swap bar | Meters at top of the page (kept) + Swap row |
| F8 | Swap used of total / none set up | Machine facts: Swap |
| F9 | Memory kills: total, one recently; last memory kill; kills by scope table | Machine facts: Memory kills, Last memory kill; scope table folded under Machine facts |
| F10 | Network: round trip, last heartbeat, reconnects 24 h, GitHub, DNS, clock skew | Machine facts: Connectivity rows; GitHub or DNS down = a Problem |
| F11 | Restarts, sleep, power: uptime, last boot, restarted without being asked, restart pending, why, may restart now, may stop jobs, updates waiting, update active hours, automatic updates, power, sleep (modes), last wake | Machine facts rows; unexpected restart / restart pending = a Problem |
| F12 | Versions: agent (+out of date), controller, runner app (+out of date), Docker (kind), WSL | Machine facts rows |
| F13 | Docker disk in use + table (images, build cache, volumes, containers) | Disks: "Docker in use" own value; the four parts as Machine facts rows |
| F14 | Heat and load: temperature, slowed by heat, load 1/5/15, CPU taken by host | Machine facts rows |
| F15 | "unknown on <system>" for a missing value, with the API's reason | One footnote under Machine facts (Windows unknown values), not a row each |
| F16 | Job stats: 24 h / 7 days switch; outcome bars (succeeded, failed, cancelled, timed out, over memory, stopped); counts; average run and queue wait; busy; last failure (link); top failing jobs (links) | Job stats pane (kept, same shared parts) |
| F17 | Runners table: runner, jobs, succeeded, failed or cut short, average run, busy; "No runner is on this machine" | Runners pane (kept) + stats columns |
| F18 | Jobs over time: slot rows, bars by state, now line, past left / forecast right, states legend, keyboard keys, Show as table, "No job ran, runs or waits" | Jobs over time pane: busy-slots strip + running now / next list; Show slots opens the per-slot grid |
| F19 | Breadcrumbs and "To change it, go to Setup > Machines" | Crumbs and lead |

Details of each row (exact words, rules cited) are in the PR body once the build is done.

## Status: done. Checks
- Typecheck of the prototype: pass. ESLint on machine7.tsx: clean. The prototype has no unit tests or lint script; no e2e spec added (gate rule).
- `docs_check.py --strict`: 0 errors, 0 warnings.
- Screenshots (Radar, presets running/disk/offline/draining), in the commit "LOOK137: screenshots": docs/work/LOOK137-screens/{win-running,linux-disk}-{1300,393}.png, pi-offline-1300.png, winbuild-draining-1300.png. No horizontal scroll at 393 or 1300.
- Demo data (store.ts `machineHealthAt`): GameRoomPC Windows, system + crsp data + Docker all on C:; Linux server with separate data disk /mnt/data (Disk full preset, fixed by Clean up now); Pi offline (old report, GitHub unknown); Windows build box restart pending then restarted.
- Known limit: the shared Timeline draws 4 px a minute and the recording is 16 minutes, so the strip is short.
