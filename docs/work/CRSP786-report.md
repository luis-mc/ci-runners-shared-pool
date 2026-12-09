# CRSP786 report: crsp runner-repair defects (OPS102 D1-D5)

Release: RELEASE-138. Branch CRSP786-runner-repair off origin/main.

## Done
- D1/D4 backend: `StartPersistentPool` starts a stopped pool container or recreates it; `LocalAgent.ControlListener` routes container refs to it; `StartRunner` starts the pool container for container runners.
- D2: stop and deregister on a stopped or missing pool container count as stopped; a stopped container is started first so the registration is removed.
- D5 (pool remove text): the same failure is said once.

## To do
- D1 type mismatch, D3 clean up result, D5 Issues duplicates, tests, spec, docs note, e2e, gate.
