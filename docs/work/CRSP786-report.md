# CRSP786 report: crsp runner-repair defects (OPS102 D1-D5)

Release: RELEASE-138. Branch CRSP786-runner-repair off origin/main. Draft PR #962.

## Fixed
- D1/D4: `StartPersistentPool` (container backend) starts a stopped pool container or recreates it; `LocalAgent.ControlListener` routes a container ref to it; `StartRunner` starts the pool container once per machine for container runners. Type on the runner page reads "Persistent, container" like the list.
- D2: `stopPersistent` and `Deregister` count "is not running" / "No such container" as stopped; a stopped pool is started first so the registration is removed; a missing pool has nothing to remove.
- D3: Clean up now ends with a message (cleaned, could not clean with the reason that names the holder, or no answer in 90 s).
- D5: pool remove says the same failure once; problem tables show an identical finding once.

## Limit
D5 rise 19 to 22 was not reproduced here (no Windows PC, no Docker). Finding ids are stable per check and subject, so the growth is from distinct rows saying the same thing; the console now collapses those. Re-check on the PC.

## Tests
go test -race: backend/container, runners, agent, agentlink; golangci-lint clean; vitest runners/doctor/crsp; e2e runner-repair.spec.ts 4 passed.

## Docs
runners spec R5.209, change notes for runners, web-console, dependency-setup; docs_check strict 0/0.
