# CRSP966 to CRSP968: report

## Brief
One build agent. Design: `docs/work/CRSP950/design.md` (branch `CRSP950-work-notes`), rows 1 to 3.
Branch `CRSP966-home-disk`, draft PR 1200. Do not mark ready, do not merge.

- CRSP966: empty the runner home after the last job of a pool container; each job its own HOME; never report cleaned when it was not.
- CRSP967: measure the work area; `home_full` at 10 GiB for new jobs; stop one running job only under 5 GB free (most growth in 10 minutes); under 10 GB free no new jobs.
- CRSP968: read the smaller of the disks that matter; `disk_unknown` when unreadable.
- Unchanged: one container per repository.

## State
- Pushed: design-system words, rebuilt docs, draft PR 1200.
- Code written, real-Docker tests pass; commit, feature specs, change notes and gate still to do.
