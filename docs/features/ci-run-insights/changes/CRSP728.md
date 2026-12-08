---
change: minor
task: CRSP728
---
The job samplers also read the bytes a job wrote (cgroup io.stat wbytes, Job Object write counter) and send them on the final batch (disk_written_bytes); the controller stores them per job (see observability R5.82).
