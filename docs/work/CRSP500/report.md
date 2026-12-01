# CRSP500 report (working copy, branch only)

## Confirmed
- Item 1 (box 14 px left of text): NOT reproduced on origin/main (e55de67). Measured in the real console (vite dev, mocked API) on Setup > Add runners, Machines detail: drawn box left = label left within 0.1 px at 360 and 1300 px, in all 16 layouts and in the themes terminal, phosphor, nord, gruvbox, text size 100 and 150 %. The input draws no border; the 44 px area is borderless; the 13.6 px box is `::before` at inset (44 - icon)/2 and the rule pulls the area by exactly the negative of that. No second rule added; CSS unchanged. Test + e2e measurement lock it.
- Item 2: confirmed, wrapper div left the grid. Fixed with `NumberField anchorId`.
- Item 4a: ticking the box enables Save and saves (also for Recommended half): proven by tests. Not a logic bug; a visibility bug.
- Item 4d: no lowering option is selected on load (only the saved size); "Changed (1)" needs a pick (`changed` requires `choice`). Test added.

## Changed
See PR body.
