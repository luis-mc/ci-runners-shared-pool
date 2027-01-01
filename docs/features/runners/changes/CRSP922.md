---
change: minor
task: CRSP922
---
The runner home of a pool container is a named volume on disk, outside the memory cap (owner decision D286): made and owned with the pool container, removed with it, swept at start-up when a crash leaked it; /tmp stays in RAM; a job waits with a named reason when the disk has under 10 GiB free.
