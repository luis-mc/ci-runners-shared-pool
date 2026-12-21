---
change: minor
task: LOOK492
---
Doctor port of the prototype (LOOK492, LOOK493): the run carries progress and a check plan and can be stopped (POST /doctor/runs/{id}/cancel); the page shows Checking N of M, Stop, the previous results dimmed (shared Stale part) and what a slow check waits on; five tabs (To fix, Checks, Failed, Warnings, OK) with one count each; the same problem on many objects is one row; the new Actions permission has a guided two-step dialog that waits for GitHub; one exact action a row, Check again where the owner acts elsewhere; the missing-runner finding opens the Runners tab of the machine. The More section and the suggestions line are gone.
