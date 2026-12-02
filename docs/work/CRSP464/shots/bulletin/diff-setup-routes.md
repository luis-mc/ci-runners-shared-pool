# Bulletin setup routes: differences left (CRSP511, branch CRSP511-setup, wave 3)

Top-of-page difference (`pair.sh`, first 900 px), before -> after: repositories 16.2/24.2 -> 17.4/27.5 (1300/393; more
content now aligned lower down, the top still differs by the frame), suggestions 21.0/27.5 -> 17.8/25.8, add-machine
19.4/26.2 -> 19.4/26.2, ux 29.0/31.8 -> 26.1/33.0. The fixture now answers the same numbers on both sides for
repositories and suggestions (tooling/proto-fixture-setup.ts).

## repositories (/setup/pool)

Same now: the four tiles' numbers (4 online / 15 ready, 6 idle 9 busy / Installed, 1 missed / 5 of 7), the public-note,
the three boxes in a two-column grid in prototype order, yellow/green/grey box colours, group buttons under the title,
GitHub App beside Switch to crsp runners.

1. Tile words: app says "can run jobs" (prototype "use the pool"); the tile is a console part (PoolHealth).
2. Tiles: app shows "Open Machines" / "Open Runners" links only on hover-less tiles it does not draw; prototype shows
   the buttons and block meters inside the tiles. Shared StatTile part.
3. Needs-you rows start ticked in the app ("2 selected", "Repair 2"); prototype shows 0 selected. Console behaviour
   (CRSP340 seeds them), not changed.
4. Using rows carry the word "ready" at the end (needsWord); prototype has none.
5. Using / Not using boxes lack the `crsp repo list --pool on|off` line (PoolGroup passes no cli).
6. octo/site shows its lock reason inline in the row; prototype shows it only as a tooltip.
7. The action bar docks at the foot of the page (ActionBar dock=page), not between the boxes and the App box.
8. Extra boxes the prototype does not draw: Pool per organization (OrgPools), kept below.
9. GitHub App box: dotted leaders and "x 1 repository missed a delivery" glyph in the app; plain in the prototype.

## suggestions (/analytics)

Same now: five rows in the same order with the same titles, fixes, minutes, "who decides", the chips in one row with the
views. Left:

1. "Sure?" is a tag in the app and a block bar plus word in the prototype (shared Tag).
2. Row 4 reads "sure" and row 5 "likely" in the app; the prototype says "likely" and "a guess": the API has no
   confidence field, the console derives it (action_kind / minutes), so "a guess" with 12 minutes cannot occur.
3. Rows are taller and the title is a link (underlined) in the app.
4. There is no "All" chip in the app (the chips toggle).
5. The Review button is the primary action bar at the foot in the app, yellow and above the foot in the prototype.

## add-machine (/setup/machines/add)

The wizard is the shared wizard part, drawn whole (tabs 1 Machine, 2 Review, 3 Joining, 4 Done, the Back/Next bar);
the template only places it, so the prototype's own boxes (Steps, Live progress, Command, the state chips) cannot be
matched and are not ported (the state chips are the review gallery). NOT matched: whole page body. The Bulletin template
is still the console page.

## ux (/settings/appearance)

Same now: Graphs, Text size and Mode sit in one row; the layout cards are packed more tightly. Left:

1. Layout cards show the shared layout pictures; the prototype shows a small block-letter preview per layout.
2. Cards are numbered and ordered differently (the shared picker orders by the registry, prototype 1..16).
3. The Theme box and Layout box are one box (the shared Look part's Section), the prototype has two boxes with
   magenta for Theme and one box each for Graphs (yellow), Text size (green), Mode (red).
4. Theme swatches are the shared swatches, not the prototype's.
5. Route title: the app shows "Settings / Configuration only." and the tab "Look"; the prototype "UX".
