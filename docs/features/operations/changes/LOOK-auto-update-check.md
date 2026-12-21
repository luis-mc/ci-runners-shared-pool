---
change: minor
task: LOOK-auto-update-check
---
The update check runs every 10 minutes (plus or minus 10 percent) with a conditional request on the release ETag, and at once after "When to update" is saved; under "Whenever the pool is idle" a new release installs without a click once the pool is idle (R5.11, R5.32, LC-5).
