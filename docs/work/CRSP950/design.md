# CRSP950: disk and memory budget, cache service

Design study, 02 Jan 2027. Read against main at `dfd39542`. No code changed. Paths without a prefix are under `apps/controller/`.
"Owner machines" are the Windows PC (GameRoomPC: WSL2 and Docker) and the Linux NUC VM. GitHub-hosted and AWS runners are out of scope and get nothing from this design.

## 0. Short version, and what the facts turned out to be

The design in five lines:

- A pool that runs no job costs no disk and no memory: its container and its home volume are removed after 30 minutes, and the home is emptied as soon as the last job ends.
- A home volume over 10 GiB, a disk under 10 GiB free, or a host over 90% memory stops **new** jobs, each with its own named reason. The job waits; it does not fail.
- One small cache container per machine serves every job there, with one 20 GiB cap, one partition per repository, and a token per job. Only trusted jobs write.
- The WSL cap comes from what WSL really needed in the last 7 days and from what Windows needs, not from a fixed share. crsp proposes it; the owner approves it each time.
- Later, each job gets its own container. That makes the home per job, as D286 asked, and closes the last gaps between jobs.

Facts checked in the code:

- **(a) Home volume: confirmed gap.** `internal/backend/container/pool.go` (`PoolHomeVolume`) makes one volume per pool container with no size limit. `container.go` (`cleanUp`) removes only `/home/runner/jobs/<runner>` after a job. So `~/.cache`, `~/.npm` and `~/.nuget` pass to the next job. Runners spec R5.63 says a volume per job is "not possible" because one container holds several jobs; R5.26 says no state passes between jobs. Both cannot be true. D286 itself is only cited in the repo, so I could not read its wording.
- **Also found:** `cleanUp` counts "the container is not running" as success, so a job folder stays after a crash. `/tmp` and `/var/tmp` are memory (tmpfs) and are not emptied after a job either, so leftovers hold RAM. And `poolIdle` calls a pool idle only when its jobs folder is empty, so one leftover folder keeps the container and its volume for good.
- **(b) OPS151: read.** Volumes hold 47.5 GB of 55.6 GB. The report did not prove **which** volume; that needs `docker system df -v` on the machine (row 17).
- **(c) WSL cap: the fact is out of date, and this matters most.** crsp already applies a cap. `internal/agent/wslcap.go` (LOOK476, decision D769, machines R5.105) writes `memory` and `processors` and runs `wsl --shutdown` when no job runs, **with no approval**. Its formula is total RAM x share: 32 GB x 85% = 27 GB. That is exactly the `memory=27GB` on GameRoomPC, so crsp very probably wrote it. It does not look at what Windows uses. The new owner rule contradicts D769.
- **(d) Caches: more exists than stated, but jobs do not get it.** Built: a content store with a cap and oldest-first eviction plus an `actions/cache` receiver (`internal/lancache/`), package proxies, a git mirror, a tool store. But the receiver is made with no address and no login (`cmd/crsp/mirror_wiring.go`), and the package proxy skips container runners (`internal/agent/pkgproxy.go`).
- **Live and without a cap: cache lanes.** `internal/runnercache/lane.go` mounts `/ci-tools`, `/rust-target`, `/opt/hostedtoolcache`, `/wine` and `/ms-playwright` read-write from the host. The code that caps and sweeps them (`LaneCaps`, `SweepLane`, `LaneTotal`) is never called. `cache_cap_bytes` is stored and sent to the agent, and nothing reads it there.
- **(e) Read-only root and tmpfs: confirmed**, except that `/dev/shm` (1 GB) is left out of the sum that `capTmpfsSizes` keeps under the limit.
- **Also found: the Windows PC has no disk floor in the container backend.** `disk_other.go` returns nothing on Windows, so `checkWorkDisk` always passes there, and the disk budget for images does not work either. A separate agent floor (`disk_low`, R5.83) watches the drive of the data folder only.

## 1. Work area on disk

**What is emptied, and when**

- **Job ends:** remove `/home/runner/jobs/<runner>`. New: each job gets `HOME=/home/runner/jobs/<runner>/home`, so its package caches go with it and two jobs at once do not share them.
- **Last job in the container ends:** stop leftover processes of the pool user, then empty all of `/home/runner`, `/tmp` and `/var/tmp`. Lane mounts are outside these folders and are not touched. A runner that is still waiting for its job counts as a job here. The check and the wipe run under the backend lock, so no job can start in between.
- **Pool idle for 30 minutes:** remove the container and its volume with the existing `removeIdlePool` (`dockerjob_budget.go`). The next job makes them again.
- **Wipe fails, or the container is stopped:** remove the container and the volume. Never report a clean-up that did not happen as done.

Files: `internal/backend/container/{container,workdisk,pool,poolwatch,dockerjob_budget}.go`.

**How the size is held.** Docker's local volumes have no quota, so crsp measures:

- Free disk: read every 15 seconds. It is cheap and catches a job that writes fast.
- Home size: `du -sx` inside the container after each job, and every 2 minutes while a job runs, at low priority.
- Admission: free disk, less what running pools may still grow to (10 GiB each, less their measured size), must stay at or above 10 GiB.

At 200 MB/s a job can write 24 GB between two size readings. The size limit is therefore a budget, and the free-disk reading is the real guard.

**What refuses new jobs.** The job stays queued and no try is counted (`WaitError`):

- `home_full`: "The work area of owner/repo holds 12 GB; the limit is 10 GB. It is emptied when its running jobs end." It clears itself.
- `disk_low` (exists): "The disk has 8 GB free; a job needs 10 GB." Add the same words to the container backend on Windows.
- `disk_unknown`: free disk could not be read three times in a row. Today this counts as "enough room"; it should not.

**Free disk, read correctly.** Use the smaller of two numbers: free space where Docker stores its data, and on Windows also free space on the drive that holds the Docker disk file. `runnercache.OSDisk` already reads the Windows drive. On Linux, today's code reads the user's cache folder, not Docker's data folder. Files: `disk.go`, `disk_unix.go`, `disk_other.go` (split out `disk_windows.go`).

**Sweep of leaked volumes.** `SweepJobVolumes` runs once after agent start and removes only unused volumes with crsp's label. Keep that, run it hourly as well, and add: job folders with no live runner, and Docker-job volumes whose pair is gone. Never touch a volume without crsp's label; only list it as "not made by crsp".

**Size report.** Add a list to `DockerUseHealth` in `packages/contract/proto/agent/v1/agent.proto`: name, kind (`home`, `docker_job`, `cache`, `other`), repository, bytes, last used. Read with `docker system df -v --format json` at most every 30 minutes and only when no job runs, because it is slow on a full disk. Running pools use the `du` number. File: `internal/agent/health/monitor.go`.

**The test.** Ten jobs in a row, each writing 200 MB to `~/.cache`, `~/.npm`, the job folder and `/tmp`. After every job the volume is within 5 MB of its size before job 1. Run it with the fake engine for the order of calls, and with real Docker in Linux CI, next to `dockerjob_real_test.go`. Variants: two jobs at once, a killed job, a stopped container.

**Windows needs one more step.** Space freed inside WSL does not return to drive C by itself. The existing compact (`internal/dockercompact`, caches R5.51 to R5.58) does that when idle. Trigger its check after a wipe that freed 5 GB or more; keep its own idle rules.

## 2. One cache service per machine

**Where it runs.** A container named `crsp-cache`, started by the agent from the crsp program itself (`crsp cache serve`, a new command). I chose a container over a port in the agent because:

- jobs reach it the same way on Windows and Linux, with no Windows firewall rule;
- its files stay on the Linux side of WSL, which avoids the slow path to drive C;
- it has its own memory limit (512 MB), read-only root, no capabilities and no Docker socket.

Each pool has its own Docker network with only that pool and `crsp-cache` on it (the pattern of `connectDB` in `poolstart.go`). Pools cannot reach each other through it. (Pool containers are started without a network option, so today they all share Docker's default network; row 8 moves them off it.) Nothing is published on the machine's own network. Docker jobs (pairs) join the same way.

**What it serves, in order of build**

1. Package proxies (npm, PyPI, crates, apt). Only settings in the job's environment are needed, so this works with today's runner.
2. Tool downloads, checked against a pinned SHA-256 (`internal/caches/toolcache/`).
3. `actions/cache`. The runner overwrites the cache address, so this needs the patched runner of decision D2 (caches section 7.2), still open. The same address also carries artifacts, so the service must pass every other call on to GitHub.

Before step 3, `internal/lancache/server.go` also needs the Azure block upload calls for large files, and a test with the real `@actions/cache` package. Its index file is rewritten on every read and write; batch that first.

**Token per job**

- The controller creates it and the agent hands it over at job start. It holds repository id, runner name, machine id, right (`read` or `write`) and expiry (job time limit plus 10 minutes). It is signed, and revoked when the job ends.
- The repository comes **only** from the token. Today `server.go` takes `repository_id` from the request itself. That would let any job read and write another repository's cache, so the receiver must not be exposed before this is fixed.
- GitHub decides which queued job a runner takes, so the job is not certain at start. Every token starts as `read`. It becomes `write` only after the controller has matched the runner name to the real job and `internal/cachetrust` says Trusted. Saves happen at the end of a job, so there is time.

**Who may write.** `cachetrust.Of` already says: trusted is a push, schedule or manual run on the default branch. Fork pull requests, pull requests and unknown cases read only. A refused save must answer with a message that starts `cache write denied:`, which the cache client knows (caches spec section 7.1); the contract test checks that the job goes on.

While a container can hold two jobs of one repository, an untrusted job could read its neighbour's token. Until row 6 is done, no job gets `write` while an untrusted job is in the same container, or has been since the last wipe.

**Partition.** One folder and one index per repository id. Identical package files from public registries may share bytes by SHA-256, but only the service itself puts them there, after checking the registry's hash. Sharing job-written caches between repositories stays a non-goal.

**Cap and eviction**

- One cap for the machine: `cache_cap_bytes`, default 20 GiB (already in `internal/machines/types.go`). It covers the service **and** the lanes.
- Over the cap, remove the least recently used entry on the whole machine until use is at 90% of it. An entry being read is skipped.
- No repository may hold more than 50% of the cap while another one needs room. Entries unused for 7 days go first.
- Free disk below the floor plus 5 GiB: shrink the cache to half its cap. Below the floor: stop all saves. The cache never makes a job wait.
- Lanes have whole-folder rules, so they get 8 GiB of the 20 and are swept only when no container holds them. The service gets 12.

**Is the persistent-runner quota code reused? In part.**

- Reused: folder scan, oldest-first order and the Rust rules (`internal/runnercache/{evict,rustcap,lane,guard,floor}.go`) for lanes; the store and eviction of `internal/lancache/store.go` for the service.
- Not reused: per-runner quotas and the job hooks that run them (`internal/hooks/jobdone.go`, `internal/agent/cachebudget.go`). They belong to a runner that stays. They keep working for the kept Windows and macOS runners, with no change.

**What changes in an older decision.** D5 put the mirror hub in the controller. This design puts the job-facing cache on each machine. The controller hub may stay as an upstream; it is not needed for this.

**Disk budget.** See the table in section 3. Above the floor, images and build cache are trimmed first, then caches, and work areas last. `PruneImages` only removes `crsp-pool:` images today; it must also remove old published base and daemon images that no container uses, keeping the current and the previous version. Build cache gets a cap of 5 GB.

**What the machine page shows.** One block, "Disk used by crsp": Work areas, Caches, Images and build cache, Not made by crsp, Free. Each has used and limit. Opening Work areas or Caches lists repositories by size. The one action is "Clear the cache of this repository". The page names the reason when new jobs wait. Prototype first.

## 3. Memory

**WSL cap formula** (GiB, rounded down to a whole number):

- `margin` = the larger of 2 and 10% of RAM.
- `room` = RAM - Windows' own use (7-day p95, already measured in `internal/load/hostuse.go`) - `margin`.
- `need` = 1.25 x the 7-day peak of memory really in use inside WSL (`MemTotal - MemAvailable`), and never below the largest job size admitted here plus 1.5 for the system and the cache service.
- `cap` = the smallest of `room`, `need` and the owner's share slider; never below 4.

Rules around it:

- Peak for WSL and p95 for Windows are both on purpose. A job that runs short is killed, so its peak counts. One short Windows spike must not shrink the pool for a week.
- A cap hides the real need: WSL can never use more than it has. So when use passed 85% of the cap, or a job was killed for memory, `need` is at least 1.25 x the current cap.
- If `room` is below 4, propose nothing and say that this PC has no room for Linux jobs next to its own use.
- No proposal before 24 hours of samples. Propose only when the change is 2 GiB or more and has held for 24 hours.

Example for GameRoomPC (32 GB): if Windows' p95 is 20, `room` is 8.8. The peak of 9 gives a `need` of 11.2. The cap is 8, not 27. The 20 is my assumption; the real number is on the machine. The 9 was measured from outside and includes file cache, so the real need may be lower.

Today nothing stores the WSL peak; `internal/load/sampler.go` has only the current value. Add a second 7-day tracker of the same type as `HostUse`.

**Consent flow** (replaces the automatic write of D769)

1. The agent reports a proposal: old and new values, and the numbers behind them. State `proposed`. Nothing is written.
2. The machine page shows: "WSL may use 27 GB. In the last 7 days it needed 9 GB, and Windows needs 20 GB. Change the limit to 8 GB? WSL and Docker restart once, when no job runs." It lists running containers that are not crsp's, because they stop too. Buttons: Approve, Not now.
3. Approve makes a one-time approval for exactly these values, with who and when in the audit log. It ends after 24 hours. A changed proposal needs a new approval.
4. The agent waits for idle (`approved_waiting`): no job or Docker pair, no runner starting, no open WSL session, no compact running. It takes no new jobs during the last check and the restart.
5. It makes a backup, writes the keys, runs `wsl --shutdown`, waits for Docker and reads the limit back. State `applied`, or `failed` with the old file restored. The file is put back, but WSL takes the old value only at its next restart.
6. Not now hides the proposal for 7 days, or until it changes by 2 GiB more.

The agent itself refuses to write or restart without a valid approval; the console is not the only lock. A change of the share slider also only makes a proposal. Files: `internal/agent/{wslcap,policy,wslconfig}.go`, `internal/machines/policy.go`, `internal/api/handlers_machines.go`, the proto and `packages/contract/openapi.yaml`, and console `screens/crsp/setup/machines/MachineShare.tsx`.

**autoMemoryReclaim.** Write `autoMemoryReclaim=gradual` under `[experimental]` in the same approval. `MergeWSLCap` only knows `[wsl2]` today, so it must learn a second section and keep all other lines. Keep a value the owner set by hand, and show it. `gradual` is the agreed value; I could not open Microsoft's page to check its current notes, so row 12 re-checks it, and row 17 tries it with Docker running.

**Giving memory back when idle**

- Removing the idle container after 30 minutes frees its processes and its tmpfs files. Emptying `/tmp` after the last job frees most of it sooner.
- File cache inside WSL is returned to Windows by `autoMemoryReclaim`. On the NUC, Linux reuses file cache by itself and it does not count as used, so crsp does nothing there.
- crsp does not write to `drop_caches`: it needs root in the guest and slows everything else there.

**Limits per pool and per container**

- Pool share = WSL cap (on the NUC: `room`, same formula) - 1 for the system - 0.5 for the cache service.
- The sum of `--memory` of all crsp containers never passes the pool share. `SplitShare`, `alignPool` and `admitPair` already do this; count `crsp-cache` too.
- `--memory-swap` stays equal to `--memory`, so a job never swaps.
- tmpfs counts inside the limit. All tmpfs sizes together, now with `/dev/shm`, may be at most half of it; today `capTmpfsSizes` allows all of it. At 4 GB: `/tmp` 1, `/var/tmp` 0.5, `/dev/shm` 0.5. The 4 GB tool-cache tmpfs goes away where the cache service runs.
- When the machine's size is unknown there is no limit today. Use 4 GB instead.

**Early warning.** Host memory at 80% or more for 5 minutes: a Doctor warning and a line on the machine page, naming how much is WSL, crsp and everything else. At 90% for 1 minute: no new jobs, reason `memory_low`, until it is under 85% for 2 minutes. Running jobs are not stopped. Files: `internal/load/sampler.go`, `internal/machinehealth/{derive,thresholds}.go`, `internal/agent/gate.go`, `internal/doctor/checks/`. `machine.pool.memory` stays and links to the proposal.

**Budget table.** Starting values until a machine has 24 hours of its own numbers. "Own use" is an assumption. Sizes in GB.

| Class | Own use, margin | WSL cap or room | Pool share | 4 GB jobs at once |
|---|---|---|---|---|
| 16 GB RAM | 8, 2 | 6 | 4.5 | 1 |
| 32 GB RAM | 14, 3.2 | 14 | 12.5 | 3 |
| 64 GB RAM | 20, 6.4 | 37 | 35.5 | 8 |
| **Class** | **Caches, images and build cache** | **Work areas (pools x 10), Docker jobs** | **crsp at most** | **Kept free; left for OS and owner** |
| 250 GB disk | 20, 15 | 20, 10 | 65 | 25; 160 |
| 500 GB disk | 20, 30 | 40, 20 | 110 | 50; 340 |
| 1 TB disk | 20, 50 | 80, 40 | 190 | 100; 710 |

The RAM rows show what the room allows; `need` usually makes the cap smaller. The disk limits are most-case numbers: idle pools use none of the work-area part. The NUC's disk is 110 GB, smaller than any class: caches 20, images 15, one or two work areas 10 to 20, Docker jobs 10, kept free 11. That leaves about 34 for the system.

## 4. Security and failure modes

**Cache poisoning between repositories.** Closed by taking the repository from the signed token, one partition per repository, one network per pool, and no job-written bytes in shared storage.

**Poisoning inside one repository.** A pull request cannot save to the service. Lanes are the open hole **today**: `/ci-tools` and `/rust-target` are writable by every job of the repository, forks included, and the next default-branch job uses them. Short term (row 7): after an untrusted job, clear that lane before a trusted job uses it. Long term (row 6): an untrusted job gets its own container with no writable lane.

**Disk full during a job**

- Under 10 GB free: no new jobs. Caches shrink, unused images go.
- Under 5 GB free: stop the job whose work area grew most in the last 10 minutes, with the reason "stopped by crsp: the disk of NAME was almost full". Then wipe. One job lost is better than Docker, WSL and every job failing together.
- The cache writes to a temporary file and renames it, so a full disk leaves no half entry.

**WSL restart during a job.** crsp never causes one: it needs approval and idle. If Windows or the owner does it, the running jobs are lost. On return the agent must see stopped containers, report those jobs as cut off by a restart, and remove containers and volumes **before** the auto-start in `poolwatch.go` starts an old container again. `WatchPairs` already removes stopped pairs. An approval whose restart was cut off is checked by reading the real limit back, not by trying again.

**A second controller.** Pool containers and volumes are named after the repository, and carry no controller id. I found no lock that stops a second agent on the same Docker. Two agents could use the same container and sweep each other's volumes. Design: add the label `crsp.controller=<id>`; an agent acts only on its own; the first agent holds a lock on the machine, and a second one refuses to run container jobs with the reason `other_controller`. Only the lock holder may change `.wslconfig`. Old containers with no label are adopted by the lock holder once.

**Cache service down.** Jobs go on. Package tools need a fallback to the public registry, or the variables are left out when the service is not healthy at job start. The agent restarts it with the existing back-off. Losing its data is harmless.

## 5. Existing tasks, re-scoped

I know these tasks only from the brief; their texts are not in the repository.

- **CRSP941 (runner home bounded): grows.** From "set a limit" to wipe, measure, refuse and remove when idle. It becomes rows 1, 2 and 3. Per-job containers (row 6) are a new task.
- **CRSP944 (machine page Docker split): changes.** It shows crsp's own groups with limits instead of Docker's totals, and the repositories behind them. It needs row 4 first. Prototype first. It takes the WSL approval in the same prototype, because both are on the machine page.
- **CRSP945 (disk warning): smaller and separate.** Report each filesystem once with all its roles (`internal/agent/health_wiring.go`). Give a "full in N days" only with 24 hours of samples; today 30 minutes is enough (`internal/machinehealth/derive.go`). The fix text must name what to remove. Can ship at once.
- **CRSP949 (WSL memory cap): turns around.** The cap already exists and is applied without asking. The task is now to stop that, change the formula, and add the approval (rows 11 and 12).

## Decisions for the owner

1. **May crsp stop writing `.wslconfig` by itself now, before the approval screen exists?** Recommended: yes. D769 breaks your new rule today and gives WSL 27 of 32 GB. Until row 12 ships, the cap then changes only by hand, and the 27 stays until someone changes it.
2. **One container per job later, in place of one per repository?** Recommended: yes, as row 6, with the wipe of row 1 now. It is what D286 asked for and the only full separation between a fork's job and a trusted one. Cost: a large change and a slower start per job, to be measured.
3. **What happens to a running job that passes 10 GiB?** Recommended: let it finish while the disk has room, and stop it only when the disk is under 5 GB free. A hard stop at 10 would break large builds on an almost empty disk.
4. **Is the 20 GiB cache cap for everything, lanes included?** Recommended: yes, 12 for the service and 8 for lanes. Otherwise the lanes stay a second cache with no limit. Large Rust repositories will rebuild more often; the cap is a setting.
5. **May branches and pull requests of your own repository save caches?** Recommended: not at first; only the default branch saves. It is the rule crsp already has. GitHub allows more, so some branches will see fewer hits.
6. **Patch the runner so `actions/cache` uses the local service (D2)?** Recommended: yes, but last. Package and tool caches need no patch and can be measured first. Until then `actions/cache` keeps using GitHub's cache. If your rule 1 forbids that too, the patch must come earlier.
7. **Remove an idle pool container after 30 minutes?** Recommended: yes. It is the simplest way to reach zero disk and memory when idle. The next job waits for a new container.
8. **Does crsp stop new jobs at 90% host memory, also when the cause is your own program?** Recommended: yes. The jobs wait and start again under 85%. You asked that a machine never runs out.

## Proposed

Order: 12a, 1, 3, 5 first, because they stop today's harm. Then 2, 4, 7, 10, 11, 14, 15, 16. Then 12b, 13, 8, 6, 9. Row 17 is at the start and the end. Each row also updates its feature spec and adds a change note.

1. **Empty the home after the last job; a HOME per job; no false "cleaned".** Files: `internal/backend/container/{container,workdisk,poolwatch}.go`. Size M. Tests: ten jobs flat (fake and real Docker), two jobs at once, killed job, stopped container. Cloud.
2. **Measure the home; `home_full`; the 5 GB stop line.** Files: `internal/backend/container/{workdisk,disk,poolwatch}.go`, `internal/agent/gate.go`, `internal/machines/taking.go`. Size M. Tests: limit crossed, clears itself, reservation sum, the right job is stopped. Cloud. New words go through the design system content first.
3. **Read the right disk on Windows and Linux; `disk_unknown`.** Files: `internal/backend/container/disk*.go`, `internal/runnercache/disk_windows.go`. Size S. Tests: smaller of two disks, unreadable disk, Windows build. Cloud.
4. **Size per volume in the health report.** Files: `internal/agent/health/monitor.go`, `agent.proto`, `openapi.yaml`, `internal/api/handlers_machines.go`. Size M. Tests: parse real `df -v` output, unlabelled volume, slow engine. Cloud.
5. **One disk warning per filesystem, with a believable trend (CRSP945).** Files: `internal/agent/health_wiring.go`, `internal/machinehealth/derive.go`, `internal/doctor/checks/health.go`. Size S. Tests: three roles on one disk give one finding; no trend under 24 hours. Cloud.
6. **One container per job, with its own home volume.** Files: `internal/backend/container/{container,pool,poolstart,poolshare,lanes,services,wine}.go`, runners spec R5.26, R5.63 and R5.229. Size L; split into start, memory split, lanes, and removal of old pools. Tests: no state between jobs, sum of limits, an untrusted job has no writable lane, start time. Cloud.
7. **Cap the lanes, and clear a lane after an untrusted job.** Files: `internal/runnercache/lane.go`, `internal/backend/container/{lanes,poolstart}.go`, `internal/agent/run.go`, `internal/runners/jit.go` (send the trust for container jobs too). Size M. Tests: cap enforced, held lane skipped, fork then default branch. Cloud.
8. **The `crsp-cache` container: job token, partitions, cap, package and tool cache.** Files: new `cmd/crsp` command, `internal/lancache/*`, `internal/caches/toolcache/`, `internal/cachetrust/`, `internal/agent/pkgproxy.go`, `internal/backend/container/poolstart.go`. Size L; split into service and token, then eviction, then proxies. Tests: a forged repository id is refused, read token cannot save, eviction order, service down, pools cannot reach each other. Cloud.
9. **`actions/cache` on the service.** Files: `internal/lancache/server.go`, the runner install and images, `internal/runners/pins.json`. Size L. Tests: real `@actions/cache` for small and large files, artifacts still work, unknown runner version gets no patch. Cloud. Needs decision 6 and row 8.
10. **Remove old base and daemon images; cap the build cache.** Files: `internal/backend/container/images.go`, `internal/dockercompact/prune.go`. Size S. Tests: current and previous kept, image in use kept, foreign image kept. Cloud.
11. **7-day WSL peak and the new formula.** Files: `internal/load/{hostuse,sampler}.go`, `internal/poolsize/budget.go`, `internal/agent/wslcap.go`. Size M. Tests: table of examples, censored peak, under 24 hours, no room. Cloud.
12. **Ask before changing WSL.** (a) Stop the automatic write and restart: size S. (b) Proposal, one-time approval, idle check, `autoMemoryReclaim`, read back: size M. Files: as listed in section 3. Tests: no approval means no write and no restart, old approval, changed values, job arrives at the last moment, failed write restores the file, other lines kept. Cloud, with a fake `wsl.exe`.
13. **Machine page: disk block and WSL approval (CRSP944, CRSP949).** Files: `apps/controller-console/src/screens/pool/machine/{MachineFacts,DisksPane}.tsx`, `screens/crsp/setup/machines/MachineShare.tsx`. Size M. **UX prototype first.** Tests: every state, layout at 360, 393 and 1300 px. Cloud. Needs rows 4 and 12b.
14. **Remove idle pools after 30 minutes; count all tmpfs; a default limit.** Files: `internal/backend/container/{poolwatch,poolshare,dockerjob_budget}.go`. Size S. Tests: a job arriving during removal, `/dev/shm` in the sum, unknown machine size. Cloud.
15. **Warn at 80% host memory, hold new jobs at 90%.** Files: `internal/load/sampler.go`, `internal/machinehealth/`, `internal/agent/gate.go`, `internal/doctor/checks/`. Size S. Tests: short spike ignored, hold and release, both systems. Cloud. New words go through the design system content first.
16. **Controller label and machine lock.** Files: `internal/backend/container/{pool,workdisk,dockerjob}.go`, `internal/agent/run.go`. Size M. Tests: a second agent is refused, foreign volumes survive the sweep, old containers are adopted once. Cloud.
17. **Measure on the two machines, before and after.** `docker system df -v`, size of the lanes, Windows' p95, and one approved WSL change with Docker running. No code. Size S. PC-bound: needs the signed-in machines.

## Not proposed

- **A real quota on volumes** (XFS project quotas, a disk image per pool). Docker's local volumes do not offer it, and it would change the owner's filesystem. Measuring plus the free-disk guard is enough.
- **The home in memory again.** It held RAM, which is the other thing to save.
- **One volume per job in today's shared container.** A mount cannot be added to a running container. Row 6 is the way.
- **One cache shared by all machines, or any outside storage.** Owner rule 1. The AWS S3 cache (CRSP929) is untouched.
- **Sharing job-written caches between repositories.** Poisoning risk, and already a non-goal.
- **Redirecting the cache by DNS and an own certificate.** It would break the trust in GitHub's address for everything in the job.
- **A cache port in the agent.** Needs a firewall rule on Windows and mixes job traffic with the agent's rights.
- **Writing to `drop_caches` on a timer.** See section 3.
- **Shrinking the cap while jobs run, or restarting WSL at night without asking.** Against the consent rule.
- **A sparse WSL disk.** The existing compact does the job without another Windows setting.
- **Pruning volumes crsp did not make.** They may be the owner's data. crsp lists them only.
