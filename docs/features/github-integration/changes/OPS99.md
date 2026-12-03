---
change: minor
task: OPS99
---
New field needs_why on a repository (need_id, action, problem, more): why needs_status is needs_fix or needs_runner, taken from the first waiting need of the needs report (a runner to add comes before a fix). Absent when the repository is ready, runs on GitHub only or is not scanned.
