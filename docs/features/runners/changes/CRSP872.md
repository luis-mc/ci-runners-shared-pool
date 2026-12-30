---
change: minor
task: CRSP872
---
A job that needs Docker (a services block, a container key, a docker:// step or a run step that calls docker) is found from its workflow and goes only to a machine that reports it can give a job its own Docker daemon; a fork pull request gets no Docker daemon and the job says why (R5.230, R5.66).
