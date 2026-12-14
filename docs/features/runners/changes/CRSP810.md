---
change: minor
task: CRSP810
---
Runner removal is one job with a fixed plan (wait, unregister, stop, files, record per registration), starts from any state, is idempotent, keeps what it did, can be stopped and retried, and never starts a runner being removed; the plan is on the API; a stuck Docker is named in clean-up and removal (R5.218).
