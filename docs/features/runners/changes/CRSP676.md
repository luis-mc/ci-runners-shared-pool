---
change: minor
task: CRSP676
---
A Windows add sets up a same-named service of crsp's own in place instead of failing with already exists, and the clean-up after a job ends processes that run from the runner's _work folder, retries the removal with a growing wait and names the process that still holds the files (R5.202, R5.91).
