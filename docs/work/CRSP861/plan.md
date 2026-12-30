# CRSP861: one Docker daemon per job

Status: plan, no product code. Base: `origin/main` 4a0d6be51 (v0.1.123). Rides RELEASE-192 (CRSP862).
Owner decision (30 Dec 2026): a separate Docker daemon per job, never the host Docker socket.

## In short

- A job that needs Docker gets **its own pair of containers**: a job container (the same hardened container as today) and a **rootless Docker daemon** beside it. Both are deleted when the job ends.
- The daemon is **not privileged**. `--privileged` Docker-in-Docker is rejected: it gives a job the same power over the machine as the host socket the owner refused.
- Proved on GameRoomPC's Docker Desktop: `hello-world`, a `postgres:17` service on `localhost:5432` with a health check, a build, and two jobs on the same port at once. Not proved on the NUC.
- 6 build tasks. The NUC check (task 5) comes before the release.

## The problem

lan-link run 52663876919, job 163295386317 ran on `crsp-job-163295386317-1` in `crsp-pool-luis-mc-lan-link-5ce261` and ended with `docker: command not found`.

What the runner does (`actions/runner`, read at v2.339.0; the pool pins 2.338.2, where `ContainerOperationProvider.cs` has the same checks):

| Fact | Effect on the design |
|---|---|
| It looks for `docker` on the PATH and fails when it is missing. | The job container needs the CLI. |
| It checks client and server API >= 1.35, then calls `ps`, `network create`, `pull`, `create`, `start`, `inspect`, `port`, `logs`, `rm`. | A real Docker daemon is the safe choice. |
| Steps run beside the runner, not in the service network. lan-link uses `localhost:5432`. | Published ports must appear on the job container's own `localhost`. |
| `container:` jobs bind-mount the work folder, externals, temp, actions and tools by path. | The daemon must see those folders at the same paths. |
| Docker actions mount `/var/run/docker.sock`, resolved on the daemon's side. | The daemon also listens there, inside its own container. |
| It refuses to run when `/proc/1/cgroup` contains `:/docker/`. | Fine on cgroup v2: the job container shows `0::/`. A cgroup v1 host is not supported. |

What crsp does today:

- One pool container per repository holds all its JIT runners. They share one network namespace, so two jobs that publish 5432 would collide.
- `jobneed` already reads `services:` images before the start, and `jobsvc` then starts built-in services from them. That does not help here: the runner still calls `docker` itself.
- `CheckRunArgs` refuses `--privileged`, added capabilities, seccomp changes and engine sockets. R6.1 says the same.
- R5.66 sends "Docker in a job" to a cloned VM and "never falls back to a container". Nothing outside `backend.go` reads `NeedsDocker` yet.

## 1. Options

| Option | Isolation from the machine | What must be relaxed | Docker Desktop (WSL2) | NUC (Debian 13) | Verdict |
|---|---|---|---|---|---|
| Docker-in-Docker, `--privileged` sidecar | **None against a hostile job.** The job controls the daemon, asks for a privileged container and reaches the host's disks as real root. | Everything | Works | Works | Rejected |
| **Rootless Docker in a sidecar** | Root in a service is an unprivileged id on the host. The host kernel is still shared. | On the sidecar only: a wider seccomp list, unmasked `/proc`, `SETUID` and `SETGID`, `/dev/net/tun`, no `no-new-privileges`, AppArmor off where present | **Proved** | Expected to work, not tested | **Chosen** |
| Rootless Docker inside the job container | Same kernel boundary, but every process of the job gets the relaxed settings. | The same list, on the job itself | Not tested | Not tested | Rejected: weakens the job container |
| Sysbox runtime | Strong: a user namespace per container, no relaxed flags | A runtime installed as root on every machine | Not present (runtimes: `runc`, `nvidia`) | Not checked | Rejected: a host install per machine; can be added later |
| Rootless Podman as the daemon | Like rootless Docker | Similar list | Not tested | Not tested | Rejected: the runner needs Docker's API. Podman's health checks rely on systemd timers, which a container lacks, so `--health-cmd` services may never turn healthy |
| VM clone (R5.66) | Strongest: its own kernel | A VM backend | Hyper-V seams not built | No VM backend | Kept for jobs that need a stronger wall |

### Cold start and images

| Step | Measured on GameRoomPC |
|---|---|
| Volumes, both containers and a daemon that answers | 1.8 to 2.6 s |
| `docker run hello-world`, with pull | about 3 s |
| `docker pull postgres:17` | 12.4 s |
| Postgres healthy after start | 4 to 6 s |
| Daemon restart on a kept data folder | 0.9 s |
| Remove the pair and its volumes | 1.3 s |
| Daemon memory, idle / with Postgres | about 100 MB / 167 MB |
| Daemon image, pulled once per machine | 490 MB, 8.5 s |

**Sharing images between jobs.** Two daemons cannot use one data folder. Keeping the folder between jobs would let one job poison an image for the next. So every job starts empty and pulls through the pool's existing mirror (caches R5.24) with `--registry-mirror`. With no reachable mirror it pulls from the internet. Docker's mirror setting covers Docker Hub only, so `ghcr.io` images are pulled direct.

## 2. The chosen design

```
machine's Docker engine
 ├─ crsp-pool-<repo>            jobs without Docker, unchanged
 └─ per Docker job <key>
     ├─ crsp-job-<key>          runner and steps; cap-drop ALL, read-only, no-new-privileges
     │     DOCKER_HOST=unix:///run/crsp-engine/engine.sock
     └─ crsp-jobd-<key>         rootless dockerd, in crsp-job-<key>'s network namespace
           └─ postgres:17       published on localhost:5432 of crsp-job-<key>
```

`<key>` is `jobsvc.JobKey(runner name)`.

### Which jobs get it

No setting and no click. `jobneed` adds `Docker` and a reason when the job has any of these:

- a `services:` block, also when the image comes from a matrix value;
- a `container:` key;
- a step with `uses: docker://...`;
- a `run:` step that calls `docker`.

An action that turns out to be a Docker action, or a script that calls `docker`, cannot be seen in the workflow file. Those jobs keep today's container and fail with "Cannot connect to the Docker daemon". The same holds when the workflow cannot be read.

The controller offers such a job only to machines that report `docker_jobs` support. With none, the job stays queued and the reason is shown.

### Job container

It is built by `RunArgs`, still checked by `CheckRunArgs`, with these differences:

- name `crsp-job-<key>`, label `crsp.docker-job=<key>` and **no** `crsp.pool` label, so the pool watch does not restart it;
- `--restart no`;
- `/home/runner` and `/tmp` are per-job volumes instead of tmpfs, so the daemon can see them;
- volume `crsp-jobsock-<key>` at `/run/crsp-engine`.

It uses the repository pool's uid and cache lane, as runners of one repository already share them. The runner handle is `crsp-job-<key>:<runner>`, so `Stop` and `StreamLogs` work unchanged. `DOCKER_HOST` is set on the runner's `docker exec`.

### Daemon container: exact flags

```
docker run -d --init --restart no
  --name crsp-jobd-<key> --label crsp.docker-job=<key>
  --user <uid>:<uid>
  --network container:crsp-job-<key>
  --cap-drop ALL --cap-add SETUID --cap-add SETGID
  --security-opt seccomp=<crsp-dockerd.json>
  --security-opt systempaths=unconfined
  --security-opt apparmor=unconfined          # only when the engine lists AppArmor
  --device /dev/net/tun
  --read-only --tmpfs /tmp:exec --tmpfs /run:uid=<uid>,gid=<uid>
  --memory <D>m --memory-swap <D>m --cpus <C> --cpuset-cpus <set> --pids-limit 2048
  -v crsp-jobdata-<key>:/home/rootless/.local/share/docker
  -v crsp-jobhome-<key>:/home/runner
  -v crsp-jobtmp-<key>:/tmp-job               # see note
  -v crsp-jobsock-<key>:/crsp-engine
  <cache lane and tool cache mounts, same paths and modes as the job container>
  -e HOME=/home/rootless -e XDG_RUNTIME_DIR=/run/user/<uid>
  <crsp-dockerd image>
```

Note: a job's `-v /tmp/x:/x` resolves in the daemon container, so the final mount point must be `/tmp`, with rootlesskit's own temp files moved by `TMPDIR`. The proof used a tmpfs at `/tmp`; task 3 settles this.

Entry point:

```
rootlesskit --net=slirp4netns --mtu=1500 --disable-host-loopback --port-driver=builtin
  --copy-up=/etc --copy-up=/run
  dockerd --host=unix:///crsp-engine/engine.sock --host=unix:///var/run/docker.sock
          [--registry-mirror=<pool mirror>]
```

Why each relaxed flag is there:

| Flag | Without it |
|---|---|
| Wider seccomp | `fork/exec /proc/self/exe: operation not permitted` |
| `systempaths=unconfined` | the daemon starts, but a container fails with "failed to disable IPv6" |
| `SETUID`, `SETGID`, no `no-new-privileges` | `newuidmap` uses file capabilities to map ids; Postgres needs more than one id |
| `/dev/net/tun` | needed by slirp4netns (not tested without) |

**Seccomp list** (`crsp-dockerd.json`, embedded): Docker's default, minus the two rules that refuse `clone` and `clone3` without `SYS_ADMIN`, plus:

- allow `clone clone3 unshare setns mount umount umount2 mount_setattr move_mount open_tree fsopen fsconfig fsmount fspick sethostname setdomainname chroot pivot_root`;
- answer `keyctl add_key request_key` with "not implemented" (errno 38). runc accepts that answer, so keyring calls stay blocked.

`bpf`, `perf_event_open`, module loading, `open_by_handle_at` and `reboot` stay blocked. The Docker CLI reads this file, so on the `wsl docker` route its path must be a WSL path.

The stock image entry point is not used: it also listens on `0.0.0.0:2375` without TLS, or on 2376 with it.

### Guards

- `CheckRunArgs` is not loosened.
- A new `CheckDaemonArgs` is an allow list: any flag not listed above is refused. It accepts only `container:crsp-job-<same key>` as network, only crsp's own seccomp file, and only `/dev/net/tun` as device.
- The socket is named `engine.sock`, so the ban on `docker.sock` mounts keeps its meaning.
- **R6.1 stands as written.** R5.27 gains the daemon container. R5.66 changes from "never falls back to a container" to "VM when asked for, else the daemon pair".

### Images

- `images/linux-base`: add the pinned, hash-checked Docker CLI, buildx and compose. No daemon.
- `images/dockerd` (new): from `docker:29.10.2-dind-rootless` by digest, with the crsp entry point. It needs a passwd line and a subordinate id range for every pool uid (64000-64999, or `CRSP_RUNNER_ID_RANGE`): `2000000000 + (uid - low) * 65536`, so two repositories never share host ids. Published at release like the base image, or built on the machine.

### CPU and memory budget

The pair counts as **one holder** of the machine's pool share.

- **Memory.** The pair gets one part `M` of `SplitShare`. The daemon gets `D = max(1024 MB, M/3)`, the job the rest, at least 2048 MB. A machine whose whole pool share is under 3 GB reports no support. Services count inside `D`: `--memory` on a service has no effect, because a rootless daemon here has no cgroup control. A service over `D` is killed, not the machine.
- **CPU.** Both containers get the same `--cpuset-cpus`, so together they never pass that set. If the repository's pool container is running, the pair uses the pool's set; the union stays inside the budget. Otherwise it takes its own from the allocator.
- **Admission.** Before the start, crsp adds up the memory limits of all live crsp containers. No room: it first lowers or removes **idle** pool containers (a rebuild is cheap), then returns the existing `WaitError`. The job stays queued and no attempt counts.
- **No starvation.** After 5 minutes of waiting, the pool container that blocks it takes no new runner (the existing `draining` state) until the pair has started.
- **Disk.** Local volumes have no size limit. crsp refuses the start below 10 GB free, and the pool watch removes the pair when free disk drops below 5 GB during the job, with that reason.

`repoPoolNames`, `RecoverCPUSets` and `PoolUseSnapshot` must count pairs, or the budget is wrong after an agent restart.

### Start, end, crash, reboot

| Moment | What happens |
|---|---|
| Start | Volumes, job container, daemon container; wait up to 30 s for `docker version`; copy the runner; start it. Any failure keeps the daemon's last log lines in the start error, then removes the pair. |
| Services | The runner starts and stops them. crsp no longer starts built-ins or the pool database for the job's `services:` images; services of the image profile still start. |
| Job ends or is cancelled | `CleanUp`: `docker rm -f -v` for both containers, then the volumes, then the CPU set. Safe to call twice. |
| Daemon crashes | Not restarted. Docker steps fail with "Cannot connect to the Docker daemon", ports close (seen in the proof), and the job fails. Clean-up is the same. |
| Agent crashes | The job goes on. At start the agent adopts pairs whose runner is live and removes the rest by label. |
| Docker, WSL or the machine restarts | Both containers stay stopped (`--restart no`). The sweep removes them and their volumes; GitHub marks the job lost, as today. |
| Clean-up never called | The pool watch removes a pair with no `Runner.Listener` for 5 minutes. |

### Windows and Linux differences

| | GameRoomPC, Docker Desktop | NUC, Debian 13, Docker 29.10 |
|---|---|---|
| "Host" kernel | the shared WSL2 VM, 6.18 | the NUC's own kernel |
| AppArmor | none | the default profile blocks mounts, so `apparmor=unconfined` is needed |
| User namespaces | work | allowed by default on Debian; must be read, not assumed |
| Mirror | set per daemon; Docker Desktop's own setting is not touched | same |

An Ubuntu 24.04 host, and so a GitHub-hosted test runner, blocks unprivileged user namespaces by AppArmor (`kernel.apparmor_restrict_unprivileged_userns`). The doctor must name this. crsp does not change it by itself.

## 3. Threat note

Assume the job is hostile and fully controls its daemon.

**It cannot, by design:**

- use the machine's Docker engine: no socket or address of it is given to the pair;
- become root on the machine through Docker. Tested with the worst request, `--privileged --pid host --net host -v /:/h`: root maps to the job's own uid, no disk devices are visible, `mknod` is refused, kernel settings are read-only, and `/` is the daemon container;
- see another job's containers, images or services (tested with two jobs), or leave an image for the next job;
- use more CPU, memory or processes than the pair's limits.

**It still can:**

- attack the shared kernel. This is the main cost: user namespaces, mounts and unmasked `/proc` expose more kernel code than today's container. A kernel bug could give the whole NUC, or on Windows the WSL2 VM, which holds every other container and can reach the Windows drives;
- reach the network the pool containers reach today, including the home network and other containers on Docker's default network. R5.63's isolated job network is not wired in yet;
- read its own job token and runner files, as today, and write the repository's cache lane, as today;
- fill the disk down to the reserve between two checks.

**Advice.** This is good enough for the owner's own repositories. Pull requests from forks and other people's code should not get it; they need the VM of R5.66.

## 4. Plan

Hours are an agent's working time with local checks. A CI run adds 17 to 36 minutes (recent green runs of `ci.yml`), once per branch. Task ids are given when the tasks are added to the record.

| # | Task | Files | Tests | Spec | Hours |
|---|---|---|---|---|---|
| 1 | **Need and routing.** `JobNeed.docker` with reason, `BackendSupport.docker_jobs` with reason; only able machines get the job; a fork pull request gets no pair (decision 2) | `packages/contract/proto/agent/v1/agent.proto` and generated code, `internal/jobneed/need.go`, `internal/agent/runner_cmds.go`, `internal/agentlink/agentlink.go`, `internal/demand/demand.go`, `internal/assign/controller.go` | `jobneed`: services, matrix image, `container:`, `docker://`, `run: docker`, reusable workflow. `demand`: no able machine gives a reason; an older agent is not chosen | runners R5.27, scheduling | 0.4 |
| 2 | **Images.** Docker CLI, buildx, compose in the base; new `images/dockerd`; publish at release | `images/linux-base/Dockerfile`, `images/dockerd/*`, `images/embed.go`, `internal/runners/pins.json`, `scripts/ci/image_key.py`, `ci.yml`, `release.yml` | self-check in both builds; pin tests; an id-range test (no overlap, custom range) | runners R5.49 | 0.5 |
| 3 | **The pair.** Arguments, guard, seccomp file, start, ready wait, clean-up, no duplicate services | `internal/backend/container/dockerjob.go`, `dockerjob_guard.go`, `crsp-dockerd.json` (new); `container.go`, `services.go`, `pool.go`, `poolstart.go`, `backend.go` | golden arguments; the guard refuses each forbidden flag; roll-back at every step; clean-up twice; a job without Docker is unchanged; WSL path of the seccomp file | runners R5.27, R5.66, new rule; `SECURITY.md` | 0.8 |
| 4 | **Budget and sweep.** Same agent as task 3, after it (shared files) | `poolshare.go`, `cpuset.go`, `poolwatch.go`, `disk.go`, agent start | the sum never passes the share; idle pool removed, busy pool waits; drain after 5 minutes; adopt after a restart; orphan sweep; low disk | machines R5.54, runners R5.63 | 0.7 |
| 5 | **Probe and doctor.** The agent starts a daemon once per engine version and reports the cause when it fails | `internal/agent/backends.go`, `internal/doctor/checks/dockerjob.go` (new), UI words in `docs/design-system/next-version` | each cause: user namespaces off, Ubuntu's AppArmor limit, no `/dev/net/tun`, cgroup v1, no image | doctor | 0.4 |
| 6 | **Real-engine test in CI**, then a live check | a new job in `ci.yml` with a small test program | against real Docker: a Postgres service on `localhost`, a `container:` bind mount, a Docker action, two jobs on 5432, a kill mid-job leaves nothing | test links in the specs | 0.5 |

Total about 3.3 agent hours. Tasks 1 and 2 run in parallel; 3 then 4 need 1; 5 needs 2 and 3; 6 is last. By that order the longest path is about 2.4 hours plus CI.

**Before RELEASE-192 is tagged:** run the probe on the NUC. If rootless fails there, the NUC reports no support and lan-link's job runs on GameRoomPC only.
**After install:** run lan-link *Nightly full* once on each machine. It must pass with no change to its workflow.

### Decisions to confirm (the default is used if there is no answer)

1. **R5.66 changes** so that a container may serve Docker jobs. Default: yes, it follows from the owner's choice.
2. **Fork pull requests** get no Docker pair. Default: refused, with the reason shown.
3. **A `run:` step that calls `docker`** also gets a pair. Default: yes. It costs about 2 s and one part of the memory share.

## 5. Proof on GameRoomPC

30 Dec 2026, Docker Desktop 4.103.0, engine 29.10.2, kernel 6.18.58.1-microsoft-standard-WSL2, cgroup v2. The job container was a stand-in with today's hardening (`--cap-drop ALL`, `no-new-privileges`, read-only, non-root), not a real Actions runner.

| Check | Result |
|---|---|
| Default seccomp | the daemon does not start |
| crsp seccomp list, masked `/proc` | the daemon starts, containers do not |
| **crsp seccomp list, unmasked `/proc`, `Privileged=false`** | **`Hello from Docker!`** |
| `postgres:17` with network, `-p 5432:5432` and a health check | healthy; `localhost:5432` open from the job; `select 1` answers |
| `docker build` and run | works |
| Bind mount of the job folder | read and written from both sides (with seccomp unconfined) |
| Hostile container (section 3) | contained; the device and `mknod` checks ran with seccomp unconfined, the looser case |
| Two pairs, uid 64007, both on port 5432 | both work; each sees only its own container |
| `docker kill` of the daemon | client error at once, port closed |

**Not tested:** the NUC and AppArmor; a real runner with `services:`; a Docker action; `container:` with the tool cache; the registry mirror; the `wsl docker` route; `/tmp` as a shared volume; privileged Docker-in-Docker (its verdict rests on how it works, not on a test).

Everything the proof made was removed: containers, volumes, the test image and the pulled daemon image. The two running crsp containers were not touched.
