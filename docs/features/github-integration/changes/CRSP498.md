---
change: minor
task: CRSP498
---
Each repository is scanned for the runners its jobs need (R5.118): on turning the pool on, every hour, when the App's repository list changes and from Scan again. Each need is matched against the machines and runners and gets one status and one next step (R5.119): ready, needs a runner (with the machine it fits on, or add a machine), needs a fix (variables, runner state, labels) or runs on GitHub only. New API: GET /api/v1/repositories/{id}/needs, POST .../needs/scan, needs_status on repositories; CLI: crsp repo needs. The doctor's workflow.labels check reads the same result and links to the needs pane.
