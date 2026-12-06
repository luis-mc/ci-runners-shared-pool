---
change: minor
task: LOOK158
---
Job log service built (R5.198). getJobLog serves a finished job's GitHub log split by step, with error and warning lines marked and secrets redacted, paged by step and line, cached per job and attempt. A running job answers available false with reason running; a missing actions: read permission answers 409 needs_permission. No contract change.
