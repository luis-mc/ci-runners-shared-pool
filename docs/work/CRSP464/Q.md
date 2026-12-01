# Layout fidelity, second wave (Q)

Read `N.md` (the layout fidelity brief) and `common.md` first. This is wave 2: wave 1 (01 Dec, 18:08 to 19:17 UTC) ported the first screens and stopped NOT READY. Your routine names your layout, task, branch and draft pull request. Continue ON the existing branch and pull request; do not start over, do not open a new pull request.

| Layout | Task | Branch (continue) | Draft PR | Shots branch | Prototype folder |
|---|---|---|---|---|---|
| Radar | CRSP508 | `CRSP508-layout-radar` | #638 | `CRSP508-shots` | `apps/console-concepts/src/layouts/radar/` |
| Mission Control | CRSP509 | `CRSP509-layout-mission` | #640 | `CRSP509-shots` | `apps/console-concepts/src/layouts/mission/` |
| Bulletin | CRSP511 | `CRSP511-layout-bulletin` | #641 | `CRSP511-shots` | `apps/console-concepts/src/layouts/bulletin/` |

Prototype source: `origin/LOOK76-console-concepts` head `0b81634b`. Base `main` (`CRSP464-integration` is gone; merged as #628). Merge `origin/main` into your branch when you start.

## What the owner said (01 Dec, looking at the wave 1 pairs)

Bulletin, Pool > Jobs, 1300 px, prototype left, app right: "close on the frame, wrong on the body". The owner will approve a layout only when each route looks the same as the prototype. Find what is wrong on your own layout the same way: open every pair on your shots branch (`docs/work/CRSP464/shots/<layout>/*-pair.png`) and read your wave 1 pull request body "not done" list.

## Rule 1: both sides use the same data

The wave 1 pairs compared the prototype with 48 demo jobs to an empty app. An empty app always looks wrong. For every pair, load into the app the same data the prototype shows (the prototype's `src/data.ts` demo data, through the console's test fixture or the fake controller the e2e suite uses; find the existing seam, do not add a demo mode to production code). State in the pull request how the data was loaded. If a number differs for a real reason, say why.

## Rule 2: what is not ported

The prototype's review scaffolding is not part of the layout: the gallery bar ("Design: ... Code: ...", page numbers 1 to 11, Gallery, the layout and theme pickers at the foot of the header) and any demo-only label. Port only what a user of the console sees.

## What to build

Every route of the console, in your layout's arrangement, built from the shared `@crsp/ui` parts, layout-local pieces in your folder only (`packages/ui/src/layouts/<slug>/`). The route list is the one `e2e/tests/web-console/ux-routes.spec.ts` walks. Do not change layouts the owner liked (D162). For each route: the page title block, the pane arrangement, the filters and tabs, the table header and footer lines, the key hints, as in the prototype. Keep: registry entry, theme and contrast tests, the wizard behaviour test, UX-106 reduced motion, the Text size choice (component 105).

Bulletin defects the owner found, fix all (the same kind of check applies to Radar and Mission Control):
1. Sub-menu: Overview, Live, Queue Analysis, Jobs, Machines is a boxed row right under the main menu, then the blue `Pool > Jobs /pool/jobs` bar; not plain links under a notice.
2. Header status box: includes the "Data as of <time>" text, the user and role (not a bare name), the Commands button; same width as the prototype.
3. Key hints bar: five chips (`/ search`, `Enter open`, `? keys`, `j / k Move`, `Ctrl+K Commands`).
4. Filters pane: nothing clipped; every select visible with its label (Range, Group by, Repository, Machine, Runner type, Branch); Export CSV below the pane, not over its border.
5. Pane head `JOBS 48` with the helper line; the `crsp job list` command line under the page title and under each state tab; state tabs with counts (All, Queue, Running, Done) each with its command; the `Filters: State: All · Last 90 days · Group: none` summary line; the blue table header bar; the "Showing 28 of 28 finished jobs ..." footer.

Mission Control: the menu placement fix of wave 1 stays; finish every page body. Radar: Overview is done; build the other routes (boards, scope, the orbit map where the prototype has it).

## Gate (the owner approves pairs)

For each route, at 1300 and 393 px, dark theme: a pair image (prototype left, app right, same data) pushed to your `<task>-shots` branch under `docs/work/CRSP464/shots/<layout>/`, and a pixel-difference test that fails when a route drifts (tolerance stated). Routes that cannot match exactly are listed in the pull request body with the reason. Put the list of pair files in the pull request body. Do not mark the pull request ready; the orchestrator does after the owner approves the pairs. Never merge.

## Rules that still hold

Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each in the pull request body. `docs/work` files stay on your branch (`<task>-shots` and the notes branch), never in the pull request to main. Push after every route. Keep the report in the pull request body current.

Final answer: READY or NOT READY, pull request number, head sha, and the list of routes that still differ.
