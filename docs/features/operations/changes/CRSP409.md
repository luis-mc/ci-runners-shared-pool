---
change: minor
task: CRSP409
---
The update status carries the engine's progress (stage, from, to, percent, jobs, no answer since, cancellable) and follows its state, so a drain never reads Installing; POST /api/v1/update/cancel ends an update that waits or downloads (R5.138).
