# LOOK361 report (includes LOOK364)

Status: in progress. Implementation written in the working tree; existing tests that must change are listed below (D629). They are NOT changed; they wait for the owner's answer.

## Existing tests that break because the behaviour must change

| Test | Old expectation | New expectation |
| --- | --- | --- |
| `packages/ui/src/components/TextSizeChoice.test.tsx` (all 6 tests: seven buttons, three lines on a phone, aria-checked and one tab stop, arrows/Home/End, stops at the ends, polite sample line) | A radio group of seven `role=radio` buttons in three lines (3+1+3), `aria-checked`, one tab stop on the chosen button | The seven sizes are one `Segmented` row (a group of buttons with `aria-pressed`, one line); arrows, Home and End still move focus (restored on the wrapper) |
| `packages/ui/src/components/LookSettings.test.tsx` "lists the layout, colour scheme, graphs, text size and mode in that order" | A `radiogroup` named "Text size"; Graphs and Mode as radio choices | Graphs, Text size and Mode are Segmented groups (buttons, `aria-pressed`) in one Display section; CRT is the first one when the page passes `crt` |
| `packages/ui/src/components/LookSettings.test.tsx` "draws one frame for each of Layout, Colour scheme, Graphs, Text size and Mode" | Five section frames | Three section frames: Layout, Colour scheme, Display |
| `packages/ui/src/components/look14.test.tsx` "aligns the radio to the first line, divides options and marks the chosen one" | `.ds-choice__option` has `border-block-start`, structured row has a start bar (`border-inline-start`) that turns primary when chosen | LOOK364: no divider between options, no left bar; each option is a light bordered box, the group is a tight stack, the chosen row gets a tint |
