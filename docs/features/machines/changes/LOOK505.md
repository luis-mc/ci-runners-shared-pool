---
change: minor
task: LOOK505
---
The agent now sets the CPU cap on its first sync after it starts, also at 100, and every minute; it reads the Windows job rate back and reports Failed with the real value when it differs (R5.64). An old 50% cap left on a runner's Job Object by an earlier agent is lifted.
