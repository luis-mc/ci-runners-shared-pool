---
change: patch
task: CRSP804
---
A scale-set JobCompleted result (succeeded, failed, canceled, abandoned) is mapped to GitHub's conclusion words, so a job completed by that path has a result; the poller's report of a job that left the open list no longer sets a job done without GitHub's result (ci-run-insights R5.123).
