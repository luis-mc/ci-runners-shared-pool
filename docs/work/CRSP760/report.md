# CRSP760 report

Status: NOT READY (see "Left").

## Done
- Contract: `DoctorFinding.saw`, `DoctorFinding.affects[]` (`DoctorFindingAffect`), regenerated Go and TS.
- Engine: `ComputeAffects` after the checks (machine and runner findings warn/fail), routing from runner scope to repos with `Where` crsp; redact covers `saw`.
- `saw` filled: `machine.online`, `machine.disk`, `machine.cpucap`, `github.webhook_late`, `github.app.repo_permission`, `runner.labels.expected`, every skip made by `skipFor`.
- New check `runner.labels.expected`. The other two prototype checks (CPU cap, App cannot read Actions settings) already exist from CRSP749.
- Spec R5.71, check row, JSON example, change note written by hand (docs_fold.py not on this machine).

## Left
- `saw` is not yet set on the other not-ok checks (about 40 files). Never invent it; each needs its measured value read.
- Node 24 not available here (22 only); TS codegen run with engine check off.
