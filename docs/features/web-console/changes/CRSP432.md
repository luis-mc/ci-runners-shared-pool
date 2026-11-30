---
change: minor
task: CRSP432
---
No native browser scroll bar inside a console page, on either axis: the key cap of the ? overlay no longer makes its shortcut list scroll, and a new guard (scripts/design/native-scrollbars.ts, own empty known list) scans every console route at 360, 393 and 1300 px (R5.189; design system UX-97, UX-49).
