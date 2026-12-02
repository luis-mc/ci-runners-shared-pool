# Wave 5: layouts match the prototype, route by route (AC)

Read `V.md` (wave 4, still binding), `U.md` (layer rule: the design system wins on behaviour, the prototype wins on look), `common.md`, `N.md`, `Q.md`, `R.md` first. Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Never mark a pull request ready and never merge. Cloud sandboxes cannot push e2e spec files: put each in the pull request body or in the shots branch as `.txt`.

## Why wave 5 exists

The owner reviewed the wave 4 pairs on 02 Dec and found that most routes still look different. Wave 4 gave one agent a whole layout (11 routes) and each ran out of context after the Overview and the frame. Two measuring defects hid it: each route's pixel limit was set to its own measured value (so "all pass" meant nothing), and some app shots were cut at about 700 px. Wave 5 splits the work by route, uses one pass bar, and fixes the shots.

## The pass bar (same for every route, every layout)

1. Pair shots are the full page on both sides (no clip at the viewport height; scroll height captured), same data, 1300 and 393 px, dark.
2. A route passes when the share of differing 8x8 cells (the existing pair tool) is **at most 0.10 at 1300 px and 0.16 at 393 px**, with only named, owner-approved regions masked. A limit may never be raised above those numbers, and a route's own measure may not be used as its limit.
3. Every remaining difference is listed as: where, what the prototype does, what the app does, why (a rule ID from the design system, or a data reason), and is either FIX (you did it) or DELIBERATE (needs the owner). Counts, state words and numbers that differ between prototype and app with the same data are **never** deliberate: they are defects (see "Known defects").
4. Look at the pair yourself before you report. If a person comparing the two would say "different", it is different, whatever the number says.

## Known defects from the owner's review (02 Dec), fix in the route's group

- **Counts and state words (shared, not yours):** tiles say 9 / 1 / 12 / 7 where the prototype says 8 / 1 / 11 / 5; a machine is "taking jobs" where the prototype says "Busy"; header "3 of 5 machines online" where it says "4 of 5". CRSP-shared agent (task `CRSP5xx shared`) fixes the app's counting on the shared screens. Do not change shared screens for this; if your route still differs on a count after that agent merges `origin/main`, list it.
- **Spacing is too loose** in every layout (row gaps, control height, section padding, Facts rows). Bring each of your routes to the prototype's vertical rhythm. 44 px targets stay only where UX-16 needs them (coarse pointer, narrow widths); at desk widths with a fine pointer the prototype's density wins. If this needs a rule change, write it into `docs/design-system/next-version/` with a `CHANGES` entry first.
- **Pool as a map:** the shared `PoolTree` part exists in `@crsp/ui` (`packages/ui/src/components/PoolTree/`) and no screen uses it. Pool > Overview draws it from the live pool in the layouts that show a map (Radar orbit map, Bulletin trees). Bulletin needs the wires from each job through its gate to the machine and slot, the Map / Tree / Table switch, Pause and picking a node for Details. Remove the Bulletin hand-made `pool/PoolMap.tsx` once the shared part is in.
- **Suggestions:** rows are compact and numbered; the Sure? column is a confidence meter (Bulletin), the "All" chip is present, the confidence words match (sure, sure, likely, likely, a guess).
- **Repositories (Bulletin first, check all three):** Needs you, Using the pool and Not using the pool side by side, one action bar under them (n selected, Add a repository, Repair). The test data needs the missing and the wrong variable states so Needs you appears and Repair shows.
- **Machines (Mission first):** State column with its icon and word (Busy, Taking jobs, Not taking jobs, Offline) and the second line ("over its load budget"), an Action column ("Change the pool size"), row tints and left bars by state.
- **Radar machine page:** the radar picture shows its legend below it (each runner and slot, idle or busy, held for integration), from the shared part.
- **Radar runner page:** the prototype's Runner screen is the runner's jobs board at full width ("The jobs of one runner, each in its step. Nothing to configure here."). The app pair compares to the machine health page. First find which app screen is the right one (the app also has `RunnerPage` at `setup/runners/:id`); then put the board first and full width and fold the health sections or link to Machine.
- **Look and settings (route `ux`)** keeps the app's version on all three layouts and is exempt from the pixel test (owner decision 02 Dec).
- **Add a machine** keeps the shared wizard (deliberate), only its frame and spacing follow the layout.

## The route groups

Each agent owns one group in one layout, on its own branch `<TASK>-<layout>-<group>` cut from the layout branch (`CRSP508-layout-radar`, `CRSP509-layout-mission`, `CRSP511-layout-bulletin`), draft pull request **into that layout branch** (not main). Files outside your group's route files (the layout frame, shared CSS) belong to the frame owner: ask in your report, do not edit them unless a route needs a one-line change, and then say so.

| Group | Routes |
|---|---|
| boards | overview, pool, jobs, run |
| setup | machines, machine, runner, add-machine, repositories |
| analytics | suggestions, ux (frame only), spacing pass over the frame |

## Your steps

1. Fetch `origin/CRSP438-performance-notes`, read this file and the files above. Check out your layout branch, cut your group branch, merge `origin/main`.
2. Re-shoot your routes with the layout's shots tooling on its shots branch (`CRSP508-shots`, `CRSP509-shots`, `CRSP511-shots`, folder `docs/work/CRSP464/shots/<layout>/`), fixing it to capture the full page first.
3. Fix route by route, re-shoot, look at the pair, repeat. Push after every route.
4. Keep the route's unit tests, DOM layout at 360, 393 and 1300 px, the no-app-CSS scan and the design-system checks green. Words only from `content.md`. Docs: the feature spec change note (`docs_fold.py note`), `docs_check.py` green.
5. Pull request body: table of your routes with before and after numbers and the list of differences (FIX or DELIBERATE), pairs pushed to the shots branch (name the commit), tests, checklist with rule IDs. Final answer: READY or NOT READY, pull request number, head sha, routes that still differ, deliberate differences that need the owner.

PC-bound: none. Cloud only.
