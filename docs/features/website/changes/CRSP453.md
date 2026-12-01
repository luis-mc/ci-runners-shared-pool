---
change: minor
task: CRSP453
---
The site no longer hydrates the React tree in the browser. A 3 kB script (`src/islands.ts`) makes the theme switch, menus, Copy, pickers, tabs and the install wizard work on the finished HTML; the look is unchanged. The size check now counts every script on every page against 50 kB (R6.1).
