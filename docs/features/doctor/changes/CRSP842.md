---
change: minor
task: CRSP842
---
Start Docker sends the new machine report before it answers, so the check right after a start that worked no longer reads the old report and calls it failed.
