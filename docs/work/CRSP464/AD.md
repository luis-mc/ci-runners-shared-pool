# Wave 6: one or two routes per agent (AD)

Read `AC.md` first (the pass bar, the known defects, the steps; all still binding), then `V.md`, `U.md`, `common.md`, `N.md`, `Q.md`, `R.md`. Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Never mark a pull request ready, never merge. Cloud sandboxes cannot push e2e spec files: put the spec in the pull request body or on the shots branch as `.txt`.

## Why wave 6 exists

Wave 5 gave one agent a group of 3 to 5 routes. All nine stopped partway (NOT READY), most after fixing the shots tooling and one route. Wave 6 gives each agent **one or two routes**, so it finishes. Budget: if you pass about half your context with a route unfinished, push, write the report and stop; never end with unpushed work.

## What to inherit

Your layout branch is `CRSP508-layout-radar`, `CRSP509-layout-mission` or `CRSP511-layout-bulletin`. Wave 5 left partial work on group branches, each a draft pull request into the layout branch:

| Layout | boards | setup | analytics |
|---|---|---|---|
| Radar | `CRSP530-radar-boards` (#654) | `CRSP531-radar-setup` (#652) | `CRSP532-radar-analytics` (#655) |
| Mission Control | `CRSP533-mission-boards` (#656) | `CRSP534-mission-setup` (#658) | `CRSP535-mission-analytics` (#660) |
| Bulletin | `CRSP536-bulletin-boards` (#657) | `CRSP537-bulletin-setup` (#659) | `CRSP538-bulletin-analytics` (#?, may not exist) |

Also `CRSP529-integration` (#653): shared counts (header "4 of 5 machines online" fixed; tiles, Busy word and No-runner-fits still open for the owner).

Steps: fetch everything. Cut your branch `<your task>-<layout>-<routes>` from your layout branch. `git merge` the group branch your routes belong to (keeps the shots fix and any route work already done) and `origin/CRSP529-integration`; resolve conflicts keeping both. Then `git merge origin/main`. Open a draft pull request **into your layout branch**. Read the group branch report (`docs/work/<its task>/report.md`) for what is done and what is left on your routes.

Several agents work on the same layout at once, each on different routes. Edit only your routes' files. A change to the frame or shared CSS is allowed only when your route cannot match without it: make it as small as you can, and say so in the report so the frame owner can reconcile.

## What to do

For each of your routes, in order: re-shoot (full page, 1300 and 393 px, dark, same data), look at the pair yourself, fix, re-shoot, until the share of differing 8x8 cells is at most 0.10 at 1300 px and 0.16 at 393 px and a person comparing would say "same". Push after every route. Put a table in the pull request body: route, before and after cell share at both widths, and every remaining difference as FIX or DELIBERATE with a reason. Counts and state words differing with the same data are defects. Words only from `content.md`. Keep unit tests, DOM layout at 360, 393 and 1300 px, the no-app-CSS scan and `docs_check.py` green; `docs_fold.py note` for the feature spec.

Final answer: READY or NOT READY, pull request number, head sha, per route PASS or the share, deliberate differences that need the owner.

## Pieces

| Task | Layout | Routes | Extra |
|---|---|---|---|
| CRSP539 | Radar | overview, pool | map from the shared `PoolTree`; machine radar legend |
| CRSP540 | Radar | jobs, run | |
| CRSP541 | Radar | machines, machine, add-machine | add-machine keeps the shared wizard, frame and spacing only |
| CRSP542 | Radar | runner, repositories | Runner: board first, full width; find the right app screen (`setup/runners/:id`); Repositories three groups, one action bar, Repair |
| CRSP543 | Radar | suggestions, ux frame, spacing pass | ux keeps the app version, exempt |
| CRSP544 | Mission Control | overview, overview-timeline | |
| CRSP545 | Mission Control | pool, jobs | |
| CRSP546 | Mission Control | machines, run | Machines: State column with icon and word, second line, Action column, tints |
| CRSP547 | Mission Control | machine, runner, add-machine | |
| CRSP548 | Mission Control | repositories, suggestions, ux frame, spacing pass | Suggestions: all 5 rows, compact, All chip, confidence words |
| CRSP549 | Bulletin | pool | the map: shared `PoolTree`, wires from each job through its gate to machine and slot, Map / Tree / Table switch, Pause, node pick for Details; delete `bulletin/pool/PoolMap.tsx` |
| CRSP550 | Bulletin | overview, run | |
| CRSP551 | Bulletin | jobs, machines | |
| CRSP552 | Bulletin | machine, runner, add-machine | |
| CRSP553 | Bulletin | repositories | Needs you, Using the pool, Not using the pool side by side; one action bar (n selected, Add a repository, Repair); fixture with missing and wrong variable states |
| CRSP554 | Bulletin | suggestions, ux frame, spacing pass | blue number cells, confidence meter, All chip |

PC-bound: none. Cloud only.
