# CRSP970, CRSP977, CRSP979 report

Branch `CRSP970-pool-lanes-idle-label`, draft PR #1204. Base `origin/main` dfd39542.

## Done
- CRSP970: lane cap 8 GiB, dirty mark and clear after an untrusted job, held lane skipped, `cache_trust` sent to container jobs, unknown event = untrusted.
- CRSP977: idle pool removed after 30 min; `--tmpfs` and `/dev/shm` together at most half of the limit; 4096 MB when the machine size is unknown; `PoolConfigVersion` 2.
- CRSP979: `crsp.controller` label; lock volume `crsp-controller-lock`; second agent refused (`other_controller`); sweeps skip foreign volumes; unlabelled containers adopted by the holder; uninstall removes the lock. Real Docker 29.10.2: a second `volume create` keeps the first labels.

## Tests changed (none deleted)
- `TestPoolStartsCarryShmSize`: D324, design row 14. 1g shm at any limit -> 1g where the limit has room (test uses 16 GB).
- `TestAnOldUncappedPoolIsLoweredToItsPart`: D324, design row 14. Setup only: a new pool always has a limit, so the test removes `--memory` to make an old one.

## Not verified / limits
- Sandbox is a container: two SSH-join tests fail there. The gate ran with `/usr/bin/systemd-detect-virt` moved aside, then restored.
- One gate run failed `TestBuiltInAgentWaitsOutOfThePoolThenJoinsAfterAddThisPC` (6 s wait). It passed 8 times alone and in the next gate; its package is not touched.
- Release-only LC-* and e2e runs were not run. No real second agent or real job was run.
- Agent link: `SpecFromProto` never sets `Pool`, so lanes seem not mounted for jobs sent over the link (older than this work).
- Scale-set demand marks every pull_request as from a fork, so own-repository PRs there count as untrusted.
- An untrusted job running in the same pool can still write the lane while a trusted job runs (design row 6). A fork job queued after a trusted runner starts could be taken by it.
- The persistent pool has no default limit and no shm cap: its home is a tmpfs and would shrink.
- Lock: former ids are held in memory only. Re-joined after a restart: `docker volume rm crsp-controller-lock` by hand. Containers of an old id are made again at their next job.
- A half-made Docker pair with no job container is removed without a label check. `healPoolVolumes` is not gated by the lock.
- `.wslconfig` by the lock holder only: not done here (CRSP975 area).

## Join with CRSP966-home-disk
Trial merge conflicts: `container/container.go` (two new struct fields, keep both), `next-version/CHANGES.md`, `content.md`, `runners/spec.md` (keep both). Rebuild the docs index after.

## Seen on plain main
`TestSessionRefusesUnknownRevokedAndMismatchedKeys` failed once (`auth_test.go:46: revoked key: <nil>`) in a gate of `origin/main` plus this report; it passed 20 times alone. A removed machine opened a session once: worth a look as a race.

The push hook requires rebuilt generated docs for a docs/work file, so this notes branch also carries `docs/index.html`, `docs/llms.txt`, `docs/features/index.md` and `docs/architecture/decisions.md`. Do not merge them.
