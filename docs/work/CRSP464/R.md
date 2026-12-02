# Layout fidelity, wave 3 (R)

Read `Q.md` (wave 2 brief, all rules still hold), `N.md`, `common.md`. Continue ON your branch and draft pull request (same table as Q.md). Merge `origin/main` first. Wave 2 stopped NOT READY on all three layouts. The owner looked at the Radar Overview pair (01 Dec, 1300 px) and asked whether the app is being made to look like the prototype. It is not close enough. Goal of this wave: every route's pair looks the same as the prototype to a person, at 1300 and 393 px.

## What the owner sees, to fix first (all layouts: check the same kind of gap on yours)

1. **The two sides do not show the same numbers.** Radar Overview: the prototype shows "crsp: 10 running, 12 waiting, 33 finished", Finished 33, Machines 5; the app shows "9 running, 11 waiting", Finished 0, and a different job count per repository. Rule 1 of Q.md is not met. Load the prototype's data (`radar-data.ts` and the prototype `data.ts`) into the app fixture until every count, name and time is identical, including the Finished column, "Data as of 2026-11-29 14:32" and the clock. A pair with different numbers is a failed pair.
2. **Board.** Prototype: the repository groups (octo/app 15 jobs, octo/api 12 ...) list their jobs across the state columns Queued, Finding a runner, Waiting for room, Starting, Running, Finished. App: different grouping and columns, jobs in the wrong cells. Match the prototype cell by cell.
3. **The strips under the map.** Prototype: a seven-box numbered strip (Labels, Machine, Room, Reservation, Queue order, Slot, Runner) then three boxes side by side (Best next change, Next to start, Routing labels). App: the numbers and widths differ and the three boxes sit in another order and size. Match them.
4. **Machines.** Prototype: the machine cards in a grid of three per row, each with CPU and Memory bars, a job line and "Open in Pool > Machines", with the `crsp machine list` line over them. App: four across, other bar widths, a stray offline card on its own row.
5. **Jobs over time.** Prototype: compact rows (slots as thin lines, a few bars, a waiting row, a States legend line, the arrows hint, "Show as table"). App: tall empty slot rows, one block per machine, a long scrollbar. Match the density and the legend.
6. **Font.** The prototype uses JetBrains Mono (`@fontsource`); the console falls back to a system monospace, which keeps every pair about 15 % off. Ship the font with the console build as a layout-local asset (UX-111 and the Text size choice still apply) so the same glyph widths show.
7. **Bulletin, Mission Control:** the same list from your own pairs: open every `*-pair.png` on your shots branch and list each visible difference (numbers, order of boxes, widths, bars, missing lines, wrong columns) before you code. Then fix them route by route. Bulletin: the overview, machines, machine, pool, repositories, suggestions, add-machine and ux bodies.

## How to work

For each route, in this order: open the prototype and the app side by side at 1300, write the list of differences in the pull request body, fix, re-shoot, push, repeat until the pair matches. Do not move on while the numbers differ. Keep the pixel-difference test and lower its threshold per route as the pair improves; state the number reached for each route and width in the pull request body (the share of pixels off). A route you cannot match gets its reason, never a wider threshold.

Also still open from wave 2: light mode, 360 px and 70 %/130 % text pairs (Radar); the undefined `--rdr-tile`, `--rdr-mono` and `--rdr-dim` custom properties in `overview.css` (Radar); the page bodies at 393 and 360 px (Mission Control).

Gate, rules and final answer: as in Q.md. Do not mark ready. Never merge. Public repository, no attribution lines.
