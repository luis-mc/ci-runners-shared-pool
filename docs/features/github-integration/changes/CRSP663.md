---
change: minor
task: CRSP663
---
The job poller no longer waits for a machine and is not held by the demand loop; it records its last good round and errors. Doctor check jobs.ingest shows a stalled poller.
