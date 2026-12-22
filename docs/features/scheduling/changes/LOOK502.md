---
change: minor
task: LOOK502
---
The agent that serves only the job database answers a hook's queue calls with 'no queue link', not 'not reachable'; the hook then waits on local load only and the job gets no warning. The hook scripts and the clean-up leave the job's folder first, so the folder can be removed.
