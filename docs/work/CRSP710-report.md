# CRSP710 report

Fix: shared one-line Table (packages/ui). Reproduced in Chromium from the real CSS and the real Runners DOM (vitest dump, 4 runners incl. engine-down).
- Before: at 1100 px the table was 1124 px in a 1052 px pane, page scrolled 65 px; reason sat beside the status word and ran into the next column.
- After: reason under the state word, Full error under the reason, State column >= 24ch, table inside HScroll box. Measured 360/393/900/1100/1300/1850: page overflow 0, no cell overlap, no spill.
- j/k navigation skips the table's scroll box (Tab reaches it).
- Tests: ui 1220 pass, console 250 pass. e2e spec (not committed, in PR body) for the local join.
