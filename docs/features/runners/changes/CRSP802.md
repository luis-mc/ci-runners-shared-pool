---
change: minor
task: CRSP802
---
The pool supervisor never spins (R5.214): it starts only the runners crsp lists in a manifest, a removal or re-add ends the old listener and deletes its folder and markers, a live listener that cannot reach GitHub for five minutes or lost its registration is ended and shown as a runner problem, and the helper scripts run one at a time with a time bound.
