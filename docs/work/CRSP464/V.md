# Layout fidelity, wave 4 (V)

Read `N.md`, `common.md`, `Q.md`, `R.md` and `U.md` (the design system wins on behaviour, the prototype on look; list every deliberate difference) first. Wave 3 ended NOT READY on all three layouts. Your routine names your layout, task, branch and draft pull request. Continue ON the existing branch and pull request; do not start over, do not open a new one. Merge `origin/main` into your branch when you start (it clears the red `dev-standards` check). Never mark ready, never merge.

| Layout | Task | Branch | Draft PR | Shots branch | Wave 3 head |
|---|---|---|---|---|---|
| Radar | CRSP508 | `CRSP508-layout-radar` | #638 | `CRSP508-shots` | `ffb4b82f` |
| Mission Control | CRSP509 | `CRSP509-layout-mission` | #640 | `CRSP509-shots` | `d0977453` |
| Bulletin | CRSP511 | `CRSP511-layout-bulletin` | #641 | `CRSP511-shots` | `06072b1a` |

Start from the "Routes that still differ" section of your pull request body: it is your work list. The owner reviews your pairs on a browsable page that lists every route of every layout, prototype beside app, at 1300 and 393 px. Keep the file names `docs/work/CRSP464/shots/<layout>/<route>-<1300|393>-pair.png` (plus `-proto.png` and `-app.png`) so the page picks up your new shots. Re-shoot EVERY route each wave, not only the ones you touched, so the page never shows a stale pair.

## Per layout, in this order

**Radar (#638).** Wave 3 did only the Overview. Now: (1) re-shoot all routes with the same data on both sides and write the per-route difference list; (2) fix the Overview leftovers (header "Needs you", the map controls Pause, Open/Folded, "Minutes saved", the box titles under the board, the gate-strip counts, tile glyph and link lines); (3) port every other route's body (pool, jobs, run, machines, machine, runner, repositories, suggestions, look, ux). The stat tiles read different demo data from the prototype's own map: keep the app's tiles consistent with its board and list it as "needs owner". Add a machine: design system wins (U.md), list it.

**Mission Control (#640).** Jobs over time first (the owner named it): prototype window 12:00 to 17:00 with the `now 14:32` marker, thin slot lines per machine plus a waiting row, many small bars by real time, the States legend; load job history into the fixture through the existing seam. Then the Problem banner on every route (the console shows an offline-machine or label problem; use what the console already has, add no data), the Overview machine cards (state line, Load gauge, slot dots, the MACHINES panel), the jobs state strip, the three-column repositories view, the suggestions data in the fixture, JetBrains Mono as Radar ships it.

**Bulletin (#641).** First the 20 px offset: everything below the frame sits about 20 px lower than the prototype (page header and shell too tall); fix it, then lower the pixel threshold to what you reach. Then the `j / k Move` hint on the Overview, machines-online count (3 of 5 against 4 of 5 is an app rule: list it), Needs you lines, status words on machines and machine, one-line form fields, the breadcrumb with the machine name, the repositories tile and row words, rows not ticked at the start (design-system check first: list it if the app's rule differs), the action bar position. The pool map (about 2,800 lines in the prototype): port as much as fits, push after each part, say what is left. Add a machine: the wizard part wins (U.md); list it as a deliberate difference with the rule ID.

## Added 02 Dec 12:45 (owner, looking at the Radar Overview pair)

**Stat tiles keep the prototype's colours.** The prototype tiles (Running, Starting, Queued, No runner fits, Minutes saved today, Money saved today) each carry their own accent colour (left or top edge and label glyph), a glyph before the label, and a link line under the number. The app's tiles are plain. Wave 3 filed the tiles under "different data" and skipped them; the data difference explains the numbers only, never the colours, glyphs or link lines. Fix all three on every layout that has tiles: use the tone tokens the shared tile part already takes (state tone per tile, as the prototype maps them); add a new token only through `next-version` first. Check the same on Mission Control and Bulletin Overview tiles.

## Added 02 Dec 13:10 (owner, Mission Control Machine pair)

**Label over value, as the prototype shows it (the owner likes this).** In the Machine page's Facts pane the prototype sets each fact as a small-caps label above its value, two facts per row, a thin accent bar on the left of each, and the pane titled `01 FACTS` (the page's panes are numbered `01 Facts`, `02 Uptime`, and so on, with the same numbers in the left list). The app draws a plain two-column table (label left, value right) in a `{FACTS}` frame. Port the prototype's arrangement for every key-value pane of the layout (Facts, Service, Backends, Pool size and the same panes on Runner and Repository pages): layout-local markup and CSS in your folder, same words and same links as the app (the app keeps "Slots in use" and "Load budget" as links, its own state word "Taking jobs", and the machine memory as the console writes it; list any word that differs as a deliberate difference). If the owner's liking means every layout should have it, say so in the pull request body so it can go into `next-version` as a component; do not change the shared part yourself.

## Added 02 Dec 13:40 (owner, Mission Control add-machine pair): option choices are a layout look

The prototype presents a choice (System: Linux, Windows, macOS; How to join: ...) as a row of bordered chips, a radio dot in each, the selected chip outlined in the accent colour, a small-caps label above the row. The owner prefers this to the app's plain radios. This is the layout's look, not a design-system change: port it in the layout's own CSS over the shared option part, in every layout whose prototype draws choices as chips (check each prototype). Behaviour stays as the shared part has it: keyboard, label association, selected and focus state, disabled state. Only if CSS alone cannot reach the markup, say so in the pull request body and stop on that item; do not change the shared part. Same for label-over-value Facts above: layout-local. This replaces the earlier advice to send either to `next-version`.

## Added 02 Dec 14:05 (owner, Mission Control Repositories pair): one place for the area's pages

Mission Control puts the area's pages (Summary, Machines, Runners, Images and caches, Size and backends, Pool setup) in the left rail, as the prototype does. The console's own area page (`SetupLayout.tsx` draws a `Tabs` row, and the other areas do the same) still draws the same pages as a tab row at the top, so the app shows the pages twice. The prototype has the rail only. Remove the duplicate in the layout: the tab row of an area page is hidden when the layout shows those pages in its own menu (a layout-level rule over the shared tabs part, not a change to the part; the rail stays the keyboard and screen-reader path to the same pages, current page marked). Check every area (Setup, Pool, Analytics, Settings) on Mission Control, and the same duplication on Radar and Bulletin against their prototypes.

## Added 02 Dec 14:20 (owner, Mission Control Repositories pair): the action bar

The owner sees "Add a repository" and "Turn on" badly placed. The app's bar is "0 selected" at the left, "Add a repository" floating at the middle with its hint under it, and "Turn on" alone on the next line at the left; the prototype has one row: "0 selected" at the left, the buttons together at the right ("Add a repository", the primary one), in a boxed bar the width of the page. Fix the placement in the layout's CSS: one row, the count at the left, the buttons together at the right, each hint beside or under its button without moving the button. Keep the shared action bar's rule (UX-4: one primary button, locked until a row is ticked, and it says why). The prototype also puts Turn on and Turn off in each pane's header; that breaks the one-primary-button rule, so keep the app's single primary button and list the difference with its rule ID. Check the same bar on Radar and Bulletin Repositories (wave 3 already noted Bulletin's bar sits at the foot of the page).

## Approved deliberate differences (owner)

- 02 Dec 13:50: a tile whose state is an error or needs a fix keeps the app's red border (the app's tone rule), where the prototype draws a fixed colour. Approved on Bulletin Repositories ("2 need you" tile). Keep the app's error tone on every layout; list it as approved, not as "needs owner". Every other tile keeps the prototype's colour, glyph and link line.

## Gate

Per route, 1300 and 393 px, dark: pair image on your shots branch, pixel-difference test with the exempt regions named, "Deliberate differences" section in the pull request body (U.md), same-data statement. Push after every route. Keep the report in the pull request body current. Final answer: READY or NOT READY, pull request number, head sha, the routes that still differ and the deliberate differences that need the owner.

Rules that still hold: public repository, no security detail; no Co-Authored-By or AI attribution; never touch `.gitleaksignore` or `.gitleaks.toml`; cloud sandboxes cannot push e2e spec files (put each in the pull request body); `docs/work` stays on your branch and the shots branch, never in the pull request to main.
