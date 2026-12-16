# LOOK401 parity: console vs prototype (LOOK400 shots, d77f6f325)

Screenshots: `proto/<tab>.png`, `proto/<tab>-360.png` (committed by LOOK400), `console/<tab>.png`, `console/<tab>-360.png` (mock API, vite preview).
Checked each tab for: tab row and labels with counts, tab in the address, frame titles and counts, frames in one column, row order, row end word, Last change line.

| Tab | Result |
| --- | --- |
| You | Same: You 2 (Look, Stay signed in). |
| Access | Same: People and access 4, GitHub 2. |
| Updates and notices | Same: Updates 2, Notices 1. |
| Data | Same: Data and history 5 (audit log last). |
| Network and jobs | Differs by one row: Network 2 (no Scan the local network), Jobs 2. Tab label "Network and jobs 4", the prototype says 5. |

Diffs left (listed, not fixed):
1. GAP: "Scan the local network" row. The console has no such setting (no API, no page); not invented. The Network frame and tab count are one lower.
2. Colours, layout chrome and live values differ by design (the shots use the console's default theme and a mock API that answers few endpoints, so some rows say "Open to see"; with the real API they show the live value). Not a port difference.
3. The Look row says "Terminal, dark" in the console and "Radar · Radar palette · system" in the prototype: the console keeps its own Look line (no change asked).
