# OPS151: why crsp-nuc8-linux goes offline, why its disk fills, why the registry is empty

Read-only study, 02 Jan 2027, controller and agent v0.1.134, code at `6dfceda26`. All times UTC. Code paths are under `apps/controller/` unless they start with another folder. Nothing was changed on any machine. Sources: console pages, the console's own read-only GET routes, and the code. The machine's own logs were not read.

## What we know / what we guess

Known (direct evidence):

1. The machine really reboots. It is not an agent crash, an agent update or a lost network link.
2. The machine is a QEMU/KVM virtual machine, not the bare NUC.
3. No crsp code path reboots it by itself. At the last four reboots no crsp job was running on it.
4. The "three full disks" are one 110 GB filesystem reported three times. It is 41% free now.
5. Docker holds 55.6 GB of it, and 47.5 GB of that is **volumes**. Images are 6.5 GB, build cache 1.6 GB.
6. No crsp clean-up removes files from a volume that is in use, except a job's own folder.
7. The registry is empty because the agent never gets a place to push to. Two settings are declared in the code and never set. It affects every machine.

Guessed (fits the evidence, not proven):

1. The whole NUC (the VM's host) resets, not only the VM.
2. The reset is unclean: power, firmware, heat, a kernel crash or a hardware watchdog.
3. "Hardware changed" comes from a small change in the memory total after a boot.
4. The 47.5 GB is mostly files that jobs left in the runner home volumes.

## A. The restarts

**Proven: the operating system restarts.**

- The health read gives `last_boot_at` 08:55:23 and `unexpected_restart: true`. The offline period is 08:54:14 to 08:55:34, so the kernel started inside it and the agent was back 11 s later.
- The flag needs a moved boot time and an uptime that went back (`internal/agent/health/boot.go:49-78`). An agent restart cannot set it.
- Agent updates at 08:47 and 09:26 caused neither "hardware changed" nor exit 255 rows.
- The health read shows one boot time only. The other five short gaps today have the same length (77 to 84 s) and the same event pattern, so they are very likely reboots too.

**Proven: it is a virtual machine.** The display card is `1234:1111`, QEMU's emulated card. The i5-8259U has 8 threads and the system shows 6. There are no thermal or CPU frequency files. The console says "on mains, never sleeps" about the VM, not about the NUC.

**It is not hourly.** Gaps between today's reboots are 13 min to 2 h 43 min. The same pattern started on 29 Dec at 17:33.

| Kind | When |
|---|---|
| Short (74 to 87 s) | 29 Dec: 8 times from 17:33 to 22:48. 30 Dec: 11:41. 31 Dec: 17:55, 18:38, 20:50. 02 Jan: 03:43, 03:56, 06:39, 07:33, 08:06, 08:54 |
| Long | 29 Dec 23:17 (33 min), 30 Dec 00:05 (8 h 9 min), 30 Dec 17:37 (18 h 22 min), 31 Dec 22:48 (27 h 11 min) |

**Candidates**

| Candidate | Verdict | Why |
|---|---|---|
| Agent crash or watchdog | Ruled out | The OS booted. The unit has only `Restart=always`, 5 s (`internal/agent/plan.go:147-162`) |
| Agent update | Ruled out | Updates leave a different trace, see above |
| Docker daemon restart alone | Ruled out | The OS booted |
| Restart by crsp | Very unlikely | The only path is the user's "Restart now" (`internal/agent/install/runner.go`, RestartHost). No such row in the audit back to 05:16; older rows were not loaded |
| Automatic OS updates in the VM | Very unlikely | The health read says unattended-upgrades is not set up, and no restart is pending |
| Load from crsp jobs | Not needed | CPU and jobs were idle at 06:39, 07:33, 08:06 and 08:54. The 03:43 gap came about 2 min after a job, so load may still help on some occasions |
| The NUC host resets | Most likely, a guess | At 08:54, 69 s passed between the last sign of life (`internal/machines/state.go:60`) and the kernel start. A reset of the VM alone is normally faster. Long outages fit a host that stayed off or hung |
| The host stops or resets only this VM | Possible | Cannot be told apart from inside the VM |

**Exit 255.** Docker reports 255 when it starts and finds a container that was running with no recorded exit. A clean shutdown normally records 0, 137 or 143, so this points to an unclean stop. It is not proof by itself: GameRoomPC showed 255 for its containers at 09:47 today with no Windows reboot. "Try 1" each time fits a new agent process, because the count is in memory (`internal/backend/container/poolwatch.go:431-490`).

**"Hardware changed".** The text appears when cores, threads, memory bytes, disk total, GPUs or WSL differ by any amount (`internal/machines/factchange.go:50-55`). Memory is the exact `MemTotal` of the kernel (`internal/agent/facts.go:150-160`), which can differ a little between boots. That field is a guess: the event does not name what changed. No part needs to have been replaced.

**What decides it:** the host's own log and uptime. On the NUC host (not in the VM), an owner can run `uptime`, `last -x | head -40` and `journalctl -b -1 -e`. If the host's uptime is longer than the VM's, the host did not reboot and its VM task log is the next place. If the host rebooted and the previous log ends abruptly, check the power adapter, the outlet, heat and the firmware.

CRSP910 (Live, 01 Jan) studied the same question. Its report was not found on this PC, so its result is not used here.

## B. The disk

**What is used**, from the health read at 09:58:

| Docker part | crsp-nuc8-linux | GameRoomPC |
|---|---|---|
| Volumes | 47.5 GB | 47.1 GB |
| Images | 6.5 GB | 9.3 GB |
| Build cache | 1.6 GB | 6.2 GB |
| Containers | under 1 MB | under 1 MB |

The console does not show this split on the machine page's short facts, so the cause was not visible there.

**Why volumes (code proven, size share guessed).**

- Since CRSP922 (`817814dea`, 1 Jan, first in v0.1.129) the runner home of each pool container is a Docker volume on disk (`internal/backend/container/pool.go:272`, `workdisk.go`). Before, it was in memory with an 8 GB limit, so leftovers were capped and vanished when the container stopped.
- The volume has no size limit and lives as long as its pool container.
- When a job ends, crsp removes only `/home/runner/jobs/<runner>` (`container.go:717`). The job user's home is `/home/runner` and the backend sets no other `HOME` for ordinary pool jobs. So anything a job writes to `~/.cache`, `~/.npm`, `~/.nuget` and similar stays, unless the cache lane redirects it.
- If the machine dies during a job, or the container is not running at clean-up, the job folder stays too. The clean-up accepts "is not running" as success.
- The start-up sweep removes only volumes that no container uses (`workdisk.go:57`, `poolwatch.go:262`). The agent started at 09:26, so loose crsp volumes should already be gone from the 09:58 figure. What remains should be volumes in use, or volumes crsp did not make.

Leftovers in the home volume can also pass from one job to the next. That conflicts with the "nothing carries over" aim of runners R5.26 and deserves its own check.

Not proven: which volume holds the bytes. `docker system df -v` on the machine would show it. The near-equal total on GameRoomPC hints at a shared crsp cause but may be chance; that machine also has a persistent pool.

**What cleans, and why it is not enough**

| Cleaner | When it runs | Gap |
|---|---|---|
| Build cache prune (`images.go:370`) | After an image build | Build cache only |
| Pool image prune (`images.go:396`, `reconcile.go:209`) | After a build or swap | Only `crsp-pool:` tags. Published base and job-daemon images of older versions are never removed |
| Docker compact (`internal/dockercompact/prune.go`) | Reported as "off" on this machine | Build cache and untagged images only |
| Doctor "Clean up now" (`internal/agent/fix_actions.go:343,381`) | Only when pressed | "Never volumes". It can free a few GB here, not the 47.5 GB |
| Volume sweep | Agent start | Never looks inside a volume in use |

**The "0.4 days" figure is probably too pessimistic.** It is a straight line through at most 24 h of samples and needs only 30 min of them (`internal/machinehealth/derive.go`, `service.go:44`). The machine was off for 27 h until 02:00, so the line covers about 8 h, including image rebuilds and the night's jobs. The growth is real, but the date is weak.

## C. The registry

**Proven: nothing is ever pushed.** The builds list has 12 builds since 1 Dec on both machines. All have `push_state: none`, 11 succeeded, and the newest four are from this machine today between 02:00 and 02:33. The registry itself is running.

**Cause: the hand-off is not wired.**

1. The Linux container job path does ask the registry: `internal/runners/localagent.go:88` calls `PrepareImage`, which calls EnsureImage (`internal/backend/container/images.go:50`). Comics jobs on ordinary pool containers use this path.
2. The question should carry the image's key details. They come from `Config.RegistryRequest` (`container.go:133`). No production code sets it, so they are empty (`ensure.go:184-198`).
3. The controller cannot read empty details, so it gives no staging name (`internal/registry/sink/sink.go:88-110`).
4. The agent pushes only when it has a staging name (`images.go:183-188`). It skips the push with no error and no log line.

**Two more blocks wait behind it.**

- `Config.ControllerCA` is never set either (`container.go:138`, `engineca.go:43`). The engine would probably not trust the controller's certificate. The spec says so: `docs/features/registry/spec.md:129`.
- Promotion checks the key formula and eight labels (`internal/registry/core/promote.go`). The pool build does not write those labels.

**The IMG1 note is stale and is not the cause.** `spec.md:20` says the link from agent to the controller's recorder is not built. `spec.md:277` says REG11 wired it, and the code does (`internal/agent/run.go:309`, `internal/agentlink/registry.go:87-128`). The builds list proves it works. The true open item is in `spec.md:430`: the agent does not receive the profile key through `Config.RegistryRequest`.

This also corrects one starting fact: build events do exist, on the Builds tab. Only pushes are missing.

## D. Are they connected?

- **Restarts and the empty registry: no.** No build overlaps a restart, and GameRoomPC never pushed either.
- **Full disk and the empty registry: no.** 45 GB is free. The floors are 8 GiB for builds and 10 GiB for jobs, so neither refused anything now.
- **Restarts and the disk: partly.** A reboot during a job can leave its folder in the home volume. The 27 h outage also makes the forecast less reliable.
- **Disk and the restarts: no sign of it.** The VM's disk is not full. The host's own disk is not visible from here and is worth a look.
- **Empty registry and the disk: small.** Each machine builds its own 2.6 to 2.8 GB images, but images are not what fills this disk.

## Proposed

Ordered by value. Sizes: S under half a day, M about a day, L several days.

1. **Find the reset cause on the NUC host (owner, no code).** Run the three commands from section A on the host, and check its disk, power adapter and heat. Files: none. Size S.
2. **Confirm and clear the volumes (owner decision, no code).** Run `docker system df -v` on the machine, then decide what to remove. Removing a pool's home volume needs its container removed first, while idle. Files: none. Size S.
3. **Keep the runner home clean and bounded.** After each job, when no other job runs in that pool, empty everything in the home outside the cache lane. At agent start, remove job folders with no live runner. Report each volume's size. Files: `internal/backend/container/{container,workdisk,poolwatch,pool}.go` and tests, `docs/features/runners/spec.md`. Size M.
4. **Wire the registry push.** Set `RegistryRequest` and `ControllerCA`, write the required labels at build, and log a skipped push. Add one test that goes from build to promoted image. Files: `internal/backend/container/{images,ensure,engineca,container}.go`, `internal/backend/registry/registry_linux.go` and its Windows twin, `cmd/crsp/registry_wiring.go`, the agent link if the controller must send the key. Size L.
5. **Say "the machine restarted" in Activity.** Add a restart event with the boot time, name the field behind "hardware changed", and ignore small memory differences. Call `MarkExpectedRestart` before crsp's own restart, because nothing calls it today. Files: `internal/machines/{factchange,state}.go`, `internal/agent/health/boot.go`, `internal/agent/install/runner.go`. Size M.
6. **Show the Docker split and the VM fact on the machine page.** Show images, cache, volumes, last boot and "virtual machine", so the owner knows to check the host. Files: `apps/controller-console/src/screens/pool/machine/MachineFacts.tsx`, `internal/agent/facts.go`. Size S to M.
7. **Make the disk warning honest.** One warning per filesystem, a longer minimum sample span, and a fix text that says when volumes are the cause. Files: `internal/machinehealth/{derive,service}.go`, the Doctor disk check. Size S.
8. **Remove old release images.** Prune published base and job-daemon images of versions no longer in use. Files: `internal/backend/container/{images,dockerjob_start}.go`. Size S.
9. **Correct the registry spec and the empty page.** Fix `spec.md:20` and let the Images page say that builds are not pushed yet. Files: `docs/features/registry/spec.md`, the console Images page. Size S.

READY: `docs/work/OPS151/report.md` (branch `OPS151-nuc-investigation`)
