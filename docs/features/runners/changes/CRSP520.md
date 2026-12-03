---
change: minor
task: CRSP520
---
Every Linux pool image carries the system libraries Chromium and Firefox load (R5.44), so a browser a job downloads itself starts; a Doctor check Browsers can start runs ldd in the pool container; pool containers start with --shm-size 1g.
