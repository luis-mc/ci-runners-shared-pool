---
change: minor
task: CRSP847
---
The demand loop blocks a job after three runners that never connected or did not start (`demand.MaxAttempts`), with the reason `3 runners were made for this job and none connected: <last reason>` and one Doctor warning (`assign.blocked`) for each blocked job; the block ends with the job, a new run attempt, or a machine or rule change. A runner nobody used past its start-up time and two minutes no longer holds a machine slot, and a failed delete is retried with a growing wait. Finished, failed and not-registered one-job runner records are removed after 10 minutes (`runners.SpentRecordGrace`, audit `runner.auto_removed`). Spec R5.228.
