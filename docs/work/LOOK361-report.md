# LOOK361 report (includes LOOK364)

Status: in progress. Implementation written in the working tree; existing tests that must change are listed below (D629). They are NOT changed; they wait for the owner's answer.

## Existing tests that break because the behaviour must change

| Test | Old expectation | New expectation |
| --- | --- | --- |
| `packages/ui/src/components/TextSizeChoice.test.tsx` (all 6 tests: seven buttons, three lines on a phone, aria-checked and one tab stop, arrows/Home/End, stops at the ends, polite sample line) | A radio group of seven `role=radio` buttons in three lines (3+1+3), `aria-checked`, one tab stop on the chosen button | The seven sizes are one `Segmented` row (a group of buttons with `aria-pressed`, one line); arrows, Home and End still move focus (restored on the wrapper) |
| `packages/ui/src/components/LookSettings.test.tsx` "lists the layout, colour scheme, graphs, text size and mode in that order" | A `radiogroup` named "Text size"; Graphs and Mode as radio choices | Graphs, Text size and Mode are Segmented groups (buttons, `aria-pressed`) in one Display section; CRT is the first one when the page passes `crt` |
| `packages/ui/src/components/LookSettings.test.tsx` "draws one frame for each of Layout, Colour scheme, Graphs, Text size and Mode" | Five section frames | Three section frames: Layout, Colour scheme, Display |
| `packages/ui/src/components/look14.test.tsx` "aligns the radio to the first line, divides options and marks the chosen one" | `.ds-choice__option` has `border-block-start`, structured row has a start bar (`border-inline-start`) that turns primary when chosen | LOOK364: no divider between options, no left bar; each option is a light bordered box, the group is a tight stack, the chosen row gets a tint |

## State (14 Dec)

- The implementation (LOOK360 Display section, LOOK364 choice group CSS, arrow keys on Text size, console passes `crt`) is saved as `docs/work/LOOK361-impl.patch` (apply with `git apply`). It is not committed as code because the 4 tests above must change first and may not be changed before the owner answers (D629); the gate would fail on them.
- Ui suite with the patch: 3 files, 9 tests fail, all in the table above; the other 1472 pass.
- Waiting for: the owner's answer to change those tests. Not done yet: tests, docs spec + change note, next-version content/CHANGES, DOM checks at 360/393/1300, screenshots.

## Run of 14 Dec 13:20 UTC (LOOK361b): STOPPED by D629

Done: set up, applied `LOOK361-impl.patch`, updated the 9 approved tests (saved as `docs/work/LOOK361-tests.patch`, apply with `git apply` after the impl patch). With both: `pnpm --filter @crsp/ui test` = 157 files, 1481 tests, all pass.

Other existing tests break (not in the approved 9). `apps/controller-console`: 6 failures in 2 files, all in the Settings Look page (baseline without the patch: 2005 of 2005 pass):

| Test | File | Why it breaks |
| --- | --- | --- |
| Colour themes (UX-60) > offers the graph style as its own setting in every theme and keeps it in this browser (CRSP398) | apps/controller-console/src/screens/settings/Settings.test.tsx | Graphs is now a Segmented button group, the test finds radios |
| Colour themes (UX-60) > offers the text size as seven equal buttons, applies it at once and saves it (CRSP399, CRSP469, component 105) | same | Text size is a Segmented group, not a radio group |
| Colour themes (UX-60) > shows Layout, Colour scheme, Graphs, Text size and Mode in that order, Graphs and Mode one row each (UX-100) | same | Graphs/Text size/Mode now sit in one Display section |
| Appearance (UX-60) > saves the mode at once and applies it | same | Mode is a Segmented button (`findByRole('radio', { name: /^Light/ })`) |
| Settings list columns and Look page (CRSP658) > says a change in one status line | apps/controller-console/src/screens/settings/SettingsList.test.tsx | same radio lookups |
| Settings list columns and Look page (CRSP658) > the Look page has no Change it frame, no Save bar and no Nothing changed yet | same | same radio lookups |

Not changed. Waiting for the owner to approve updating these 6 (same design change: radio -> Segmented button, 5 frames -> 3).
