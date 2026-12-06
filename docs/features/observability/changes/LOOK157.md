---
change: minor
task: LOOK157
---
New R5.79: a job and a run carry the run title, actor and pull request title, a job its step progress and failed step; a job can wait for a reviewer or a concurrency group; a live job event says its source; History search (q, label) and the groups by result and day; and the run's annotations and artifacts with a 302 download or a 409 needs_permission. Stored with migration 00058, no backfill. Open: the App does not yet subscribe to workflow_run, fork_approval has no producer, WaitDetail is empty.
