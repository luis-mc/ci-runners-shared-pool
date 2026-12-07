---
change: minor
task: CRSP701
---
CI runs on the release pull request only: drafts run nothing by themselves, and a push to main skips its workflows when the tree equals a green pull request head (scripts/ci/same_tree_gate.py, fail closed).
