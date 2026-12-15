---
id: machines
title: Machines
apps: [controller, agent, web-console, cli]
topics: [machines, security, install, scheduling, operations]
status: building
version: 0.1.0
owner: owner
type: reference
code:
  - apps/controller/internal/agent/**
  - apps/controller/internal/machines/**
  - apps/controller/internal/load/**
  - apps/controller/internal/power/**
  - apps/controller/internal/cpucap/**
  - apps/controller/internal/machinehealth/**
  - apps/controller/internal/dockercompact/**
design_system: [UX-4, UX-5, UX-6, UX-9, UX-13, UX-16, UX-17, UX-18, UX-19, UX-22, UX-26, UX-29, UX-30, UX-38, UX-41, UX-52, UX-53, UX-58, UX-62]
last_verified: 2026-12-15
artifact:
generator: luismc-docs 2.6.1
---
# Machines

PARTLY BUILT (CRSP20). The M1 agent link, join codes, machine keys, detection, load measurement, settings, drain and the controller's own agent are built; see the change note. Not built: R5.14, R5.27 to R5.29, R5.49, R6.9, R6.10. Removal (R5.40 to R5.42) is built, with the console button, by CRSP267. Every requirement not built is NOT YET IMPLEMENTED. Each one names its milestone: **M1** (one machine, the controller's own) or **M3** (more machines, placement and removal), or a later one where it says so. CRSP75 built the machine mode, the battery pause, the `Accepting` status and the CPU cap (R5.61 to R5.64); quiet hours (R5.28) were dropped (OPS51).

Sources: the product brief ([product.md](../../overview/product.md)), decisions [0003](../../architecture/decisions/0003-isolation-backends.md), [0004](../../architecture/decisions/0004-agent-link.md) and [0005](../../architecture/decisions/0005-product-boundary.md). Requirements ported from dev-standards cite their origin there: `docs/features/runner-pool/spec.md` (runner-pool R5.x) and `docs/architecture/DELIVERYSPEC.md` (DL-x).

## 1. In one paragraph

A machine is any computer on the user's local network that runs the `crsp` agent. The user adds machines before anything else. The console shows one install command with a one-time join code. The agent joins, gets its own key, and keeps one outbound TLS link to the controller. It reports what the machine is (OS, CPU, memory, disk, GPU, isolation backends) and how loaded it is. The user sets, per machine, whether it takes jobs, its load budget, its job slots and its allowed backends. Changes that restart runners wait for running jobs to finish. They never cut a job.

## 2. Why

**Problem.** Runners need somewhere to run. A pool of the user's own computers differs in OS, hardware and isolation. Each computer is also someone's working machine. A pool that overloads it, or cuts a job to restart, loses the user's trust.

**Users.** The owner and admins who add and look after machines. Viewers see machines and load.

**Goals.**

- Add a machine with one command and one approval.
- Know what each machine can run, and how loaded it is now.
- Keep each machine within its load budget.
- Never cut a running job.
- Remove a machine cleanly: its runners go, its key stops working.

**Non-goals.**

- Cloud machines (later; decision 0005).
- Placing jobs on machines. That is the scheduling spec; this spec gives it the facts, the settings and the load.
- Building images and running runners. That is the runners spec and decision 0003.
- An inbound port on any machine (decision 0004).

## 3. How it works

```mermaid
flowchart LR
  console[Console: Add machine] --> code[One-time join code and install command]
  code --> install[User runs the command on the machine]
  install --> admin[One admin step: service and account, approved by the user]
  admin --> join[Agent dials controller :8461, pins its certificate, shows the code]
  join --> key[Controller issues a per-machine key]
  key --> link[One outbound TLS link]
  link --> facts[Agent reports facts and backends]
  link --> load[Agent reports load every 15 s]
  facts --> machines[Machines screen]
  load --> machines
  machines --> settings[User sets budget, slots, backends, windows]
  settings --> link
  machines --> drain[Drain: no new jobs, wait for running ones]
  drain --> idle{Idle right now?}
  idle -- yes --> change[Restart, update or remove]
  idle -- no --> drain
```

1. In milestone 1 the controller starts its own agent on the same machine. It joins without a code.
2. From milestone 1 the user presses **Add machine**. The console shows the install command for each OS with a one-time join code.
3. The user runs it on the new machine. The one step that needs admin rights lists what it does and asks first. It installs the agent as a service under its own account.
4. The agent dials the controller on port 8461. It checks the controller's certificate against the fingerprint in the command and keeps it. It shows the join code.
5. The controller checks the code, uses it up and issues a key for this machine. The agent keeps the key in the OS secret store.
6. The agent sends the machine's facts and backends, then its load every 15 seconds.
7. The user sets the machine's budget, slots, allowed backends, maintenance windows.
8. A change that restarts runners drains the machine first. It says which jobs it waits for. Right before the restart it checks again that nothing runs.
9. If the link drops, the agent reconnects with backoff. The controller marks a silent machine offline.
10. Removing a machine names what goes and asks for a yes. Its key is revoked.

## 4. Screens and states

The Machines screen and the Add machine wizard follow design system v1 ([ux-rules.md](../../design-system/v1/ux-rules.md)). Rules are cited by ID, never copied.

| Screen or state | What it shows | Rules |
|---|---|---|
| Machines, list | One card per machine: name, OS, state word (online, offline, not taking jobs, finishing N jobs), backends, CPUs and GB in use against the CI budget (CRSP820; the percent load bars go with D103), slots used of total, last seen | UX-10, UX-41, UX-51, UX-53, UX-58 |
| Machines, empty | "No machines yet." and the **Add machine** action | UX-6, UX-4 |
| Machine page (`/pool/machines/{id}`) | **Changed by CRSP820 (owner decision D680, 15 Dec):** the page has the tabs Overview, Runners, Settings, Disks and Events with `?tab=` (R5.98); the one-page rule below (LOOK334, owner D560-D563) no longer applies to it, and the settings form is split into the Settings and Disks tabs, each with its own Save bar. Before CRSP820: ONE page, no tabs, no `?tab=` and no folded pane. Under the head and what needs a look: Machine facts (the short list: what the machine is, never what it does now), Runners with Add runners, Uptime, Disks, one settings form, and the machine actions; the Doctor's link opens it at `#gate-max-wait`. It shows no load meter, no jobs running or waiting here, no job stats, no busy slots and no `Slots in use` fact (the Pool section shows what runs). Crumbs Setup > Machines > name; Needs a look is one row per problem with the link See it in Doctor; Expected back shows only for a planned restart or update (Q-M8) | CORE-1, CORE-3, CORE-5, UX-25, UX-58; `apps/controller-console/src/screens/crsp/setup/machines/MachinePage.test.tsx` |
| Machine detail | Facts, backends with their reason when not usable, settings, running jobs, the install command again | UX-25, UX-22, UX-61 |
| Machine detail, When it works | The mode (Automatic, Always, Paused) and the Pause on battery switch are fields of the page's one Save bar (LOOK334, D598), with the power source and the reason when the machine takes no new job. Pause for an hour, End the pause and Resume act at once. A pause from the tray shows with its end. A busy machine reads Taking jobs; Setup never says Busy (D599) | UX-13, UX-22, UX-38, UX-58 |
| Machine detail, Budget and slots | **Changed by CRSP820 (D646, D103):** the fields are CI budget CPUs, CI budget GB, Job slots and Time to finish running jobs, on the Settings tab (R5.98); the percent fields are gone. Before: the four fields (Memory budget, CPU budget, Job slots, Time to finish running jobs) are children of one field grid, so their boxes sit on one line and the help of each sits under its box; Memory budget, CPU budget and Job slots each have one plain help line (what it limits, what happens at the limit), the same words as Settings, Budgets (`budgetWords.ts`, content.md Budget and slot words). The wait for the job-started hook moved to the Limits pane (LOOK185) | UX-23, UX-78 |
| Machine detail, Disk | The field Free disk to keep (GB), what the machine does under it (new jobs wait with `disk_low`, running jobs finish) and the free space now; the Save bar saves it. A floor that config turned off is shown as Off, read-only | UX-22, UX-23, CORE-1, CORE-5; `apps/controller-console/src/screens/machines/MachineDiskFloor.test.tsx` |
| Machine detail, Runners (LOOK185) | The runners of this machine as one table (State, Runner with its backend and labels, Actions Pause or Resume, Drain, Remove). Remove asks in the row ("Remove {runner}?", Remove, Cancel), never in a dialog. The pane never folds on the machine page (LOOK334). "See this machine's runners" opens the filtered table on `/setup/runners` and the runner page `/setup/runners/{id}` stays (Q-S9) | CORE-1, CORE-5, UX-13, UX-38, UX-62 |
| Machine detail, Add runners (LOOK185) | An inline form in the pane (Q-S1): How many runners (1 to 4), one check per label, then Review lists the steps of the plan inside the pane, then Create. Off with its reason when the machine has no room ("Only {n} more fit on this machine.") or no label is picked. The wizard `/setup/runners/add` stays for a machine that is not the one open | UX-13, UX-38, UX-62 |
| Machine detail, Machine actions (LOOK185) | One folded pane with three rows: Stop new jobs or Resume new jobs, Restart the crsp service, Remove from the pool. Stop and Remove ask in the row and name what happens and the running jobs; Restart opens the restart wizard (Q-M7) and is locked for an offline machine and a viewer | UX-4, UX-13, UX-38, UX-62 |
| Machine detail, Limits (LOOK185, LOOK334) | No pane of its own: the wait for the job-started hook (1 or 2 minutes, `#gate-max-wait` stays the Doctor's link) and the CPU cap while someone uses the computer are fields in Budget and slots, saved by the page's one Save bar. Paused until with Pause for an hour and End the pause sit in When it works and act at once. The CPU cap states "Setting the CPU cap." and its failure sit under the field; a saved hook wait above 2 shows the note "Saved as {n} minutes. The hook cuts the wait to 2. Set 2 or less and save." There is no runner limit fact | UX-22, UX-23, UX-38, UX-56 |
| Machine detail, Uptime | Three tiles (percent online over 24 hours, 7 days and 30 days, with the share of time it took jobs), the time watched when it is shorter than the window, and a table of the periods without jobs with their reason (From, Lasted, State, Why). Not seen yet: "No uptime yet." | CORE-1, CORE-3, CORE-5, UX-10, UX-28, UX-58, UX-72; `apps/controller-console/src/screens/machines/MachineUptime.test.tsx` |
| Machine detail, Service | The Restart row of Machine actions (LOOK185) replaces the Service section: it opens the wizard of an agent machine (`/setup/machines/{id}/restart`) or, for the controller's own machine, Settings, Updates, Review, with a line that says no running job is stopped. Locked with its reason for a viewer and for an offline machine | UX-4, UX-38 |
| Restart the service, wizard | Review (what it does, the running jobs it waits for, or "No job runs on this machine now."), Restarting (State, Jobs still running), Done ("The service of {machine} restarted.", Jobs stopped 0). Offline machine: first run with Try again. The controller's machine: stopped, pointing to Settings, Updates. A restart that does not end in 5 minutes after the jobs ended: failed, with Try again | UX-5, UX-13, UX-29, UX-30, UX-38, UX-54 |
| Machines, list column Takes jobs | The word Busy (it runs jobs), Taking jobs (it runs none), Not taking jobs, Paused, On battery or Offline | UX-58 |
| Add machine | Wizard: pick the OS, copy the command, wait for the machine to join, Done | UX-5, UX-29, UX-30, UX-54 |
| Waiting for join | Names what it waits for and when the code expires | UX-29, UX-6 |
| Finishing jobs | Names each job it waits for and the time left before the drain timeout | UX-29, UX-34 |
| Drain past its timeout | Still draining: a Needs you message that says "still draining, N jobs running, waited X", names the jobs, and offers wait longer or cancel. No choice stops a job | UX-26, UX-38 |
| Remove machine | Question in the Remove from the pool row of Machine actions (LOOK185) that lists every item that goes | UX-9, UX-62 |
| Offline | Offline state word, last seen, what the agent was doing | UX-58, UX-6 |
| Load unknown | "Load unknown" with the reason; the machine takes no new job | UX-26, UX-28 |

The overview shows machines and load and only links here (UX-52). Busy buttons follow UX-13. Running state comes from one source (UX-19). Times follow UX-18. Every screen works from 360 px (UX-16) and meets UX-17.

## 5. Functional requirements

### 5.1 The controller's own machine

**R5.1** (M1, built, CRSP120) — The controller runs its own agent on the same machine. At first run it joins that agent without a join code, over the same link and port as any other agent (loopback). The machine then appears in the console like any other. The agent keeps its machine id and key in the controller's data directory (`agent/secrets`), so a restart reuses the machine and makes no second one. If a separately installed agent on the same host (same host name) has already joined, the controller does not make a second machine: it keeps that one, skips its own agent and says so in the log. The setup step "Add the first machine" shows this PC as done.

**R5.2** (M1, built, CRSP120) — The controller's own machine follows every rule below (load, settings, drain, privilege). It has no special path.

### 5.2 Join

**R5.3** (M1) — **Add machine** shows one install command per OS (Windows, Linux, macOS). The command carries the controller address, port 8461, the controller certificate's SHA-256 fingerprint and a one-time join code.

**R5.4** (M1) — A join code works once. It expires after 15 minutes by default (ceiling 24 hours). The console shows when it expires. A new code makes the old unused one invalid.

**R5.3a** (M1, RES3, owner decision D59; Windows added by CRSP123, D70) — **Copy-and-wait, plus an optional SSH join.** The default is one Copy button with a one-line join command that holds a short-lived, single-use join code (15 minutes, R5.4). The optional path *Over SSH* (LOOK186 names the four ways Run a command, This PC, Over SSH and Installer file; the page is the shared wizard, with a note per system and the join code made on press, not on load) is for Linux, macOS and Windows machines that run the OpenSSH server: the console asks for the host, the user, an optional port and an SSH key file. The controller (`createJoinCode` then `joinMachineOverSsh`) signs in once with that key, runs the install command with `sudo -n` (Linux and macOS) and signs out. A downloaded installer (R5.65) is the third way to join, for every system. When `crsp` is not on the machine, the SSH join first installs the agent from an agent installer that the controller keeps (operations R5.130), and the copied command shows the download with a LAN link, fetched with the same certificate pin as the join file (operations R5.131); the owner never picks an installer. On Windows the controller's own installer address is reached only with the pinned certificate (CRSP133): the PowerShell script checks that the chain the controller presents holds the certificate with the fingerprint the join command carries (`--fingerprint`) and that the server certificate is signed by it and in its dates, before one byte is downloaded; another certificate is refused. The GitHub release fallback keeps the normal TLS check. The SHA-256 of the installer is still checked before it runs. The command carries `--yes`, because nobody can type the yes of `agent install` over SSH. The key is used for that one join: it is never written to the database, to disk or to a log, its bytes are zeroed afterwards, and the answer never holds it. There is no password option; a key that needs a passphrase is refused. The first call only reads the host key and answers `needs_confirmation` with its SHA256 fingerprint; the console asks the owner to confirm it, and the second call carries `host_fingerprint`, which the controller pins for that session. If the command fails, the code made for it is withdrawn and the answer names the failure without the code. **Changed by the runner model (CRSP820; LOOK376, D91; Specified by CRSP820, not built yet.)** The guidance of each join way is numbered steps. *Over SSH* has its fields (host, user, port, key file) in their own pane, each with a one-line hint under its box. When the joining machine reports Docker (R5.96) the wizard asks the container question before Done. Done shows the machine first: its name, its systems and the system lines of R5.97; then the rest (what to do next, the install details).

On **Windows** the controller first reads the default shell (`echo %OS%`: cmd answers `Windows_NT`, PowerShell does not), then runs every script as an encoded PowerShell command, so both shells take it the same way. It checks that the SSH user is an administrator with `net session` and, if not, refuses at once with the reason *the SSH user is not an administrator on this machine*; nothing is installed and the code is withdrawn. If `crsp.exe` is not on the machine (not on `PATH`, not in `%ProgramFiles%\crsp`), the machine downloads the Windows installer of the controller's own version, the controller having named its address and its SHA-256 (a `PackageSource`: today the GitHub release asset with its line of `SHA256SUMS`; the controller's own package endpoint can replace it behind that one method), checks the SHA-256 before it runs anything, and installs it quietly with `msiexec`. Then it runs `crsp.exe agent install --controller ... --fingerprint ... --join-code ... --yes`, which keeps the elevation check and the folder `C:\ProgramData\crsp-agent`. Progress is the same as the Linux path (`getJoinCode`: waiting, connected, ready); each phase (shell, administrator, installing, agent install) is also written to the audit log without any secret.

**R5.4a** (M1, RES3) — **Live join progress.** `getJoinCode` carries `progress`: `waiting` (no agent used the code), `connected` (the agent joined) and `ready` (the machine sent its first heartbeat). It is absent once the code expired or was withdrawn. Port P11 adds `runners_ready` (the machine's first runners are made), between `connected` and `ready`. The wizard shows four steps live (Waiting for the agent, Agent connected, Runners created, Machine ready) and ends at Done when the machine is ready (LOOK186).

**R5.5** (M1) — At join the agent checks the controller certificate against the fingerprint in the command. On a mismatch it stops and says so. It never joins a controller it cannot verify.

**R5.6** (M1) — At join the controller checks the code, marks it used, and issues a key for this machine only. A used, expired or unknown code is refused with the reason ("this code was already used", "this code expired at 14:05").

**R5.7** (M1) — The agent keeps its key and the pinned certificate in the OS secret store: Windows Credential Manager or DPAPI, macOS Keychain, Linux Secret Service or a file with mode 0600 owned by the account the agent runs as (root on Linux and macOS).

**R5.8** (M1) — Every connection after join proves the machine's key over TLS and checks the pinned certificate. The controller refuses an unknown or revoked key.

**R5.9** (M1) — The agent only dials out. It opens no listening port on the machine (decision 0004). The runner hooks reach it on a local socket file, which is no port (runners R5.205 d).

### 5.3 Facts and backends

**R5.10** (M1) — The agent reports: host name, OS name and version, kernel version, CPU model, core and thread count, architecture, total memory, total and free disk on the agent's data volume, and each GPU (vendor, model, memory).

**R5.11** (M1) — The agent detects each backend and reports, for each: present or not, usable or not, its version, and the reason when it is not usable. Backends: Docker, Podman (rootless or not), containerd with nerdctl, WSL2, Hyper-V, KVM (`/dev/kvm` readable by the agent, which runs as root), Tart (Apple Virtualization) and Firecracker. A persistent runner is always listed as usable.

**R5.12** (M1) — Detected does not mean allowed. A backend runs jobs only when the user allows it on that machine (R5.22). **Changed by the runner model (CRSP820; D91; Specified by CRSP820, not built yet.)** The container backend is allowed by the answer to the container question (R5.96); every other backend stays "detected is not allowed" until the person allows it.

**R5.13** (M1) — The agent detects again at start, every 10 minutes, and when the user presses **Check again**. A change in facts or backends is shown on the machine and written to the audit log.

**R5.14** (M5, Built in part CRSP114: the report; the controller's start limit and the count on a real Mac are NOT YET IMPLEMENTED) — On a Mac the agent reports how many macOS VMs run (crsp's own VMs on Apple's Virtualization.framework, runners R5.29, and any other macOS VM it can see), and the controller never starts more than two at once (decision 0003).

### 5.4 Load measurement

Ported from dev-standards `claude/plugins/delivery/scripts/load.py` and `load_guard.py`, and the pool sizing in `delivery_runner_pool.py` (DL176, DL177). Each port brings its tests (decision 0005).

**R5.15** (M1) — The agent measures total memory use % and total CPU use % of the machine. Windows: `GlobalMemoryStatusEx` and `GetSystemTimes`. Linux: `/proc/meminfo` and `/proc/stat`. macOS: `vm_stat` with `hw.memsize`, and CPU from `host_processor_info` or `top`. CPU is the delta of raw counters between two samples, never a sleep inside a hook.

**R5.16** (M1) — The agent samples every 2 seconds. The figure that decides is the median of the last 5 samples, so one spike does not decide (DL176). The one-shot job hooks use their own cached mean of up to 3 samples in 30 s (scheduling R5.42, D7); both rules are built and apply to different readers.

**R5.17** (M1) — On Windows with WSL2, the WSL VM's memory is the larger of the `vmmem` or `vmmemWSL` working set and its private bytes, and at least the memory its containers use (DL177). Windows trims the working set, so it alone reads too low. The VM figure is the pool's share (`WSLVMBytes`, sized by R5.54); it is never added into the machine's memory figure. `memory_pct` is what Windows reports for the whole machine, so it matches Task Manager (CRSP667).

**R5.18** (M1) — On Windows, Docker figures are read through the Windows `docker` CLI first, then through WSL, then reported as unknown. On Linux and macOS the agent never calls `wsl`. Built by CRSP127: the agent's machine report also says which OS the container engine runs containers for (`container_os`, from `docker info`); the machines service records it per machine and the machine API shows it as `container_os`, so the machine list says "Windows, runs Linux containers" for a Windows machine with Docker Desktop on WSL2. The `wsl2` backend is reported usable when `wsl --status` fails but the docker engine runs on the WSL2 kernel, and the console writes the reason a backend cannot be used once. CRSP714: the Docker read of a Windows machine keeps to one call in flight, ends every call at 8 s (the process is killed) and, while Docker or WSL does not answer, waits 30 s, then 60 s, up to 10 min before it tries again; one `Refresh` runs at a time, so calls never pile up when WSL hangs. Meanwhile the container figure is 0 and the load report says *Docker cannot be read* as its reason (`apps/controller/internal/load/dockerguard.go`, `dockerguard_test.go`).

**R5.19** (M1) — An agent that runs inside a container also reads the cgroup v2 figures (`memory.current`, `memory.max`, `cpu.stat`) and decides on the worse of host and container.

**R5.20** (M1) — When CPU cannot be measured, the agent decides on memory only and says so. When memory cannot be measured, the load is "unknown" and the machine takes no new job until it can be measured. The console shows the reason.

**R5.21** (M1) — The agent only measures. It never kills, suspends or lowers the priority of any process to meet the budget. It only holds new jobs.

### 5.5 Machine settings

**R5.22** (M1) — Each machine has these settings. Defaults are in brackets. **Changed by the runner model (CRSP820; D646, D103, D105, D110; Specified by CRSP820, not built yet.)** The rows *Load budget, memory* and *Load budget, CPU* (percent) are removed (D103: no percent budget, neither a setting nor a hidden guard). New rows: *CI budget, CPUs* (the measured recommendation of R5.71; 1 to the machine's cores) and *CI budget, GB* (the measured recommendation; 4 to the machine's memory, 0.5 steps) (D646); *Recycle kept runners after, jobs* (100; 0 to 10 000, 0 is off) and *Recycle kept runners after, days* (7; 0 to 90, 0 is off) (runners R5.223, D105); *Warm runners per system* (`min_idle`: 0 for containers, 1 for a VM backend; 0 to the job slots) (scheduling R5.66, D110). *Allowed backends* default: the persistent runner, plus the container backend when the container question was answered yes (R5.96). The settings are on the machine page tabs *Settings* and *Disks* (R5.98).

| Setting | Default | Range |
|---|---|---|
| State | active | active, drained |
| Load budget, memory | 85% | 10 to 95% |
| Load budget, CPU | 60% | 10 to 95% |
| Job slots | 2 | 0 to 64 |
| Allowed backends | persistent runner only | any usable backend (R5.11) |
| Cache size cap | 20 GiB | 1 GiB to the free disk |
| Time to finish running jobs, `drain_timeout_minutes` (one per machine) | 60 minutes | 5 minutes to 24 hours |
| Maintenance windows | none | weekly windows, local time |
| Mode | automatic | automatic, always, paused (R5.61) |
| Pause on battery | on | on or off (R5.63) |
| CPU cap for runners | 100% | 25, 50, 75, 100% (R5.64) |
| Free disk to keep, `disk_floor_gib` | none set in the console: the machine keeps the value of its start (10 GiB) | 1 to 2000 GiB (R5.80) |

**R5.22a** (M1) (built, CRSP37) — The pool has its own defaults for a machine that joins: memory budget (10 to 95%, default 85%), CPU budget (10 to 95%, default 60%), whether slots are sized from the machine's cores and memory within the budget (default yes), job slots when they are not sized or the machine does not report its size (0 to 64, default 2) and the drain timeout (5 to 1440 minutes, default 60). An admin changes them in Settings, Budgets (`getPoolSettings`, `updatePoolSettings`); each change writes one audit row. A change reaches only machines that join afterwards. A machine that already joined keeps its own settings, so the change restarts no runner and waits for no running job (UX-62). A machine that already joined is changed in its own settings (R5.22). **Layers from job needs (CRSP522):** the pool settings also hold `layers_from_job_needs`, Automatic (default) or Ask first (runners R5.32; IMG8: every install moved to Automatic once on update, with one audit row by the system, and Ask first chosen afterwards stays; `MigrateLayersModeToAutomatic`, tested by `layersmode_test.go` TestMigrateLayersModeToAutomatic); a save without it keeps the stored choice (`apps/controller/internal/settings/layersmode.go`; tested by `layersmode_test.go` TestLayersMode and `apps/controller/internal/api/handlers_pool_test.go` TestPoolSettingsLayersMode). **Changed by the runner model (CRSP820; D658, D103; Specified by CRSP820, not built yet.)** The pool-wide default memory and CPU budgets are removed: there is no pool-wide default budget, and each machine starts on its own measured recommendation (R5.71). The pool defaults keep slot sizing, job slots and the drain timeout.

**R5.23** (M1) — A machine starts a new job only when all hold: its state is active, a slot is free, measured load is under the budget in force, the job's backend is allowed, and no maintenance window is open. The job-started gate on the machine checks this right before the job runs (runner-pool R5.2). Placement across machines is the scheduling spec.

**R5.24** (M1) — A setting saved in the console or CLI reaches the agent within 5 seconds while it is online. The agent keeps the last settings it got and applies them while the link is down.

**R5.25** (M1) — A settings change that does not restart runners (budget, slots, windows) takes effect for the next job. Running jobs keep going even when the new budget is already exceeded.

**R5.26** (M1) — A settings change that restarts runners (allowed backends, cache cap when it forces an image or cache rebuild) goes through drain (R5.30).

**R5.27** (M3) — During a maintenance window the machine starts no new job. Agent updates and image rebuilds for that machine are scheduled into its next window when one is set.

**R5.28** — DROPPED (OPS51, owner decision 20 Nov: "Drop the concept"). A machine has no quiet hours, no quiet budget and no quiet slot count. The number stays so that no other requirement moves.

**R5.29** (M1) — The agent keeps its caches under the cache size cap and evicts the least recently used entries first. Milestone 1 enforces the per-runner quotas of the persistent runners (caches R5.36 and R5.37, config keys `cache_tool_gib` and `cache_rust_gib`) between jobs. The machine setting `cache_cap_bytes` is stored from M1 and returned by the machine API; it does not yet change the quotas (they are the same for every runner). The pool caches of milestone 7 use the setting when they land.

### 5.6 Drain, never kill

Ported from runner-pool R5.10 (no rebuild under a running job) and learning 1 of the brief.

**R5.30** (M1) — **Drain** stops new jobs on the machine. Running jobs finish. The console and CLI name each job it waits for: repository, workflow, job, runner and start time.

**R5.31** (M1) — Every change that restarts runners or the agent drains first: agent update, runner image rebuild, a new cap, a backend change, a service restart and machine removal. Each says, while it waits, which change waits and for which jobs.

**R5.32** (M1) — The idle check runs right before the restart, in the same step that keeps new jobs out. If a job started since the drain began, the change waits again. An idle check taken earlier never counts.

**R5.33** (M1) — **One drain timeout per machine.** It is the machine setting `drain_timeout_minutes` (default 60 minutes, 5 minutes to 24 hours). When it passes with jobs still running, crsp never stops a job: it keeps waiting and warns. The change stays waiting and the machine stays draining; nothing is stopped and nothing is offered that stops a job (no "stop those jobs now", no `stop_jobs` decision). The controller records the timeout once in the audit log and raises one warning (an alert event) that names the machine, the change and the jobs. The console and the CLI show "still draining, N jobs running, waited X" and the jobs. The user may wait longer (5 minutes to 24 hours from now) or cancel the change; both leave the jobs running. An automatic update does not wait past its limit: it postpones and tries again at the next check (operations spec, CRSP19). Built (HND5): that limit is this setting on the machine that updates, for the controller's own update and for an agent's follow update (`update.Manager` reads `Drainer.DrainTimeoutMinutes`, the agent's `UpdateDrainer` reads it from the settings the controller sent); there is no fixed 60 minutes left in the code, only the default of the setting.

**R5.34** (M1) — **Resume** returns a drained machine to active. A change that is still waiting is cancelled first, after a yes.

### 5.7 Offline and reconnect

**R5.35** (M1) — The agent sends a heartbeat every 10 seconds. The controller marks a machine offline after 30 seconds without one. An offline machine gets no new job.

**R5.36** (M1) — The agent reconnects with exponential backoff: 1 second, doubled each time, capped at 60 seconds, with up to 20% random jitter. A successful session resets the backoff.

**R5.37** (M1) — A lost link does not stop runners. Jobs already running keep running. The machine's own gate keeps enforcing slots and budget from its last settings.

**R5.38** (M1) — On reconnect the agent sends its facts, current load and the jobs it runs. The controller reconciles them with what it thought was running. Slots held by jobs that ended while offline are freed (scheduling spec; learning 2 of the brief).

**R5.39** (M1) — When the controller refuses the key (machine removed), the agent stops retrying, logs "this machine was removed from the pool", and waits for a new join.

### 5.8 Remove a machine

**R5.40** (M3, built, CRSP267) — **Remove machine** drains it first (R5.30). Then a question card names every item that goes: the machine, each runner on it (deregistered from GitHub with a remove token), its images and caches, its settings and its key. The user answers yes before anything goes. Built: the machine page has the pane Remove from the pool (`MachineLeavePool.tsx`): the first press reads the list from `DELETE /api/v1/machines/{id}` without `confirm` (409 `needs_confirmation`), the yes sends `confirm=true`. The controller's own machine has the same pane with its own words and question (R5.90).

**R5.41** (M3, built, CRSP267) — On yes, the controller revokes the machine's key at once and closes its link. If the agent is online it removes its runners, images and caches and reports each result. Items it could not remove are listed with the reason. Built: before the key is revoked the controller deregisters each runner of the machine at GitHub (`runners.Service.RemoveMachineRunners`); an online agent also stops the service and cleans up its folder. A runner GitHub refuses to delete keeps its record and is listed with the reason in the change and the audit log (`machine.remove.runner_failed`). Images and caches of the machine are not removed by the controller yet: NOT YET IMPLEMENTED.

**R5.42** (M3, built, CRSP267) — If the machine is offline, removal still revokes the key and deregisters its runners from GitHub. The console says the agent will learn this on its next connect (R5.39) and that its local files stay until it is uninstalled. Built: the runners are deregistered from GitHub without waiting for the agent; the change reason lists what was and was not removed.

**R5.43** (M1) — A removed machine joins again only with a new join code. It gets a new key.

### 5.9 Least privilege and the service

**R5.44** (M1, changed by CRSP42, D41) — The agent runs as LocalSystem on Windows and as root on Linux and macOS, like the controller (owner decision, 14 Nov). It needs the right to install its own update after the drain (operations R5.39 to R5.41), which a non-admin account cannot do. There is no `crsp-agent` or `_crsp_agent` account. Runner jobs do not run as the agent: each runner runs under its own non-admin per-runner account (runners R5.14, RN-4), which the agent makes. An agent installed before D41 under a non-admin account says `unsupported` to an update ask (operations R5.41) until the install command is run again.

**R5.45** (M1, changed by CRSP119) — Admin rights are needed in one install step only. Before it runs, it lists each admin action (create the data folder, install the service that runs as LocalSystem or root, join the controller, start the service) and asks for a yes. It never runs without that yes. Without admin rights (a Windows PowerShell that is not elevated, or a Unix user that is not root) it stops first with one plain line, "open PowerShell as Administrator and run this command again" or "run this command again with sudo", before the list is shown, and changes nothing. The data folder is the machine-wide one of the OS unless `--data-dir` is given: `C:\ProgramData\crsp-agent`, `/Library/Application Support/crsp-agent` or `/var/lib/crsp-agent`; `agent run` and `agent join` use the same default, and the service and the join step get the same folder as `--data-dir`. PowerShell steps run with `-NoProfile -NonInteractive -OutputFormat Text`; a failed step is reported as one plain line with the exception message ("step 2 (register the Windows service ...): Access is denied"), never as raw CLIXML. When a step fails after earlier ones worked, the line also names what was left (the data folder, the service or unit) and how to remove it.

**R5.46** (M1) — The agent is installed as a service that starts at boot and restarts after a crash: a Windows service, a systemd unit, a launchd LaunchDaemon (decision 0005).

**R5.47** (M1) — On Windows the service and any scheduled task are registered with the PowerShell cmdlets, never with a cmd-quoted command line (learning 5 of the brief).

**R5.48** (M1) — At run time the agent never asks for admin rights. A step that needs them (a new backend's group, a new right) goes back through the approved install step.

**R5.49** (M3) — Uninstall reverses the install step. It names what goes and asks for a yes.

### 5.10 Console and CLI

**R5.50** (M1; LOOK168: Pool > Machines is one sortable table, problems first, with a "needs a look" line above it for each machine with a problem; a row opens the machine page; a value the machine does not report reads "no data"; Q-X5: the column says slots; LOOK327, LOOK336: Setup > Machines has no live line and no busy, CPU, memory or disk column, and every row shows its runners) — The Machines screen lists every machine with its state, system, agent version, last seen and its runners; the filters sit in the view frame. What runs, and the load, is the Pool section's. **Changed by the runner model (CRSP820; D661; Specified by CRSP820, not built yet.)** The Machines list filter *Size* is named *Memory* (it filters by the machine's memory).

**R5.51** (M1) — The CLI has the same powers: `crsp machines list`, `show`, `set`, `drain`, `resume`, `join-code` (M1), and from M3 `remove`. A destructive command lists what goes and asks for a yes; `--yes` answers it in a script.

**R5.52** (M1) — Settings, drain, resume and removal need the admin or owner role. Viewers see machines and load only.

### 5.11 Parity with the old pool (after v0.1.0)

Each requirement below targets a milestone after v0.1.0. A requirement marked built or built in part says so in its own text; the others are **NOT YET IMPLEMENTED**. Until a requirement is built, jobs that need it run on GitHub-hosted runners. Source: the handover page ([section 3 items 8 and 13](../../architecture/dev-standards-handover.md)).

**R5.53** (after v0.1.0, Built in part CRSP56 and CRSP61 (`agent.ReadWSLKVM` and `ParseWSLKVM` read the WSL VM: `/dev/kvm` and whether `kvm_intel` or `kvm_amd` is loaded, read-only; the doctor check `kvm.module` says how to fix it, doctor R5.32): `agent.ParseWslconfig`, `PlanKVMLoad`, `container.LoaderModule`, `KVMWait` and the loader service of `images/layers/compose.kvm.yaml`; the agent does not yet read `.wslconfig` on a real machine or report KVM state to the doctor) — **KVM on WSL2.** On Windows with WSL2, after `wsl --shutdown` or a reboot `/dev/kvm` is gone until the module `kvm_intel` or `kvm_amd` is loaded in the WSL VM. The agent checks `nestedVirtualization=true` in the user's `.wslconfig` and reports it as the backend reason when it is off ("nested virtualization is off in .wslconfig"); it never edits that file without a yes. When it is on and `/dev/kvm` is missing, the agent loads the module through a one-shot privileged helper that exits after the load; runners are never privileged. The `kvm` label (runners R5.36) is added only after `/dev/kvm` is usable. The step runs again at every WSL start. The pool container gets no `/dev/kvm` mapping (lesson 28, HND1): it is given the cgroup rule `c 10:232 rwm`, and its `kvm-wait.sh` creates the node with `mknod` once `/proc/misc` lists `kvm`, inside the bounded wait; when the wait ends without the device the pool starts without KVM and logs it.

**R5.54** (M2, v0.3.0, partly built, CRSP50) — **WSL memory sizing.** The agent reads the `memory=` and `processors=` values of `.wslconfig` and the memory the WSL VM holds (R5.17), and shows them in the machine facts. The runner count and per-runner memory cap are set from the declared value, never from a live reading. It exports the CPU limit to jobs and splits it per runner, so `nproc` in a container matches the cap. A declared value above what the machine can give is refused with the reason. A change to `.wslconfig` needs `wsl --shutdown`, so the console says it waits for the machine to drain (R5.30). Built (CRSP50): the agent reads `.wslconfig` (`memory=`, `processors=`, `nestedVirtualization=`) from the console user's profile, then its own, into the machine facts (`apps/controller/internal/poolsize`, `apps/controller/internal/agent/wslconfig.go`); a declared value above what the machine has is refused with the reason; the CPU split (`poolsize.PerRunner`, the pool CPUs over the job slots) is exported to jobs as `CI_MAX_PARALLEL` (runners R5.53). Built (HND17): a container pool gets a pinned CPU set from the machine's CPU budget and a memory cap (`--cpuset-cpus`, `--memory` and `--memory-swap` equal) in `apps/controller/internal/backend/container` (`CPUAllocator`, `ResourceArgs`, `Config.CPUBudget`, default 60% of the CPUs). Sets never overlap between concurrent pool containers; a set is freed when its container is removed or gone (image swap, a failed create, `CleanUp`), and `RecoverCPUSets` adopts the sets of live containers after a crash. A full budget refuses the start with the reason and takes nothing. The unit is the pool container, as the docker flags are set when it is made; a split per runner inside it is not built. NOT YET IMPLEMENTED: calling `RecoverCPUSets` at agent start, the console showing the declared values and the drain wait for a `.wslconfig` change.

**R5.58** (M2, v0.3.0, built, CRSP50 and CRSP70) — **The pool size is the owner's, checked against the budget.** The owner sets the memory (GiB) and CPUs the pool may use on a machine. The setting is accepted when it fits: the memory budget (85% of the total, counting the memory used outside WSL, the WSL VM and the guests R5.54 of runners), the CPU budget (60%), the floors (4 GiB and 2 CPUs) and 1.5 GiB per CPU. Otherwise it is refused, naming the budget that is short and the nearest sizes that pass (for example "10 GiB fits 6 CPUs; 7 CPUs needs 10.5 GiB"). Memory used outside WSL is the median of about 5 samples, one second apart, so a short spike of another program does not shrink the room. A change that lowers the size below the current one needs a second, explicit confirmation, never a side effect of another change. The sizing inputs (machine total, used outside WSL, budget, room, Docker ceiling, the figure that decided) are shown with the result. Port of DS R5.20 to R5.24 and `test_dl176_pool_resize.py`. Built (CRSP50): `poolsize.Check` (the floors, the CPU budget, 1.5 GiB per CPU, the memory budget, the Docker ceiling, the nearest sizes), the 5-sample sizing read (`load.SizingRead`, scheduling R5.47), the settings fields `pool_memory_gib` and `pool_cpus` (OpenAPI, migration 00012, wire), the refusal with the sizing inputs in its text, and the shrink rule: a size below the current one, or clearing it, answers 409 `needs_confirmation` and is saved only with `confirm_shrink` (the general `confirm` does not stand for it; another change never touches the pool size, and a lower budget that no longer holds it is refused). Built by CRSP70: the dry run `POST /api/v1/machines/{id}/pool-size-check` (admin; `PoolSizeCheck`: the result, the sizing figures, the nearest sizes and whether the size is below the current one; it saves nothing), and the console form on the machine's page (LOOK22: a plain section, no wizard; OPS47: its one Save bar is the page's action bar, component 48, UX-42, sticky at the foot of the main content above the key-hint bar and never inside a wrapper of its own, so it does not scroll away). It reads the budget when it opens and shows the room and the CPU budget, offers a choice of Recommended half of the free room, Recommended three quarters of it, or Custom (OPS47: the choice that shows the size now is selected when the page opens, so the group is never blank: half or three quarters when the size set equals that recommended size, else Custom with the current memory and CPUs filled in; nothing is selected only while no size is set), checks the size live 250 ms after the last edit, asks for its own tick ("Yes, lower the pool size") before a lower size, is saved by the page's one Save, which reads the check once more right before saving and sends nothing when the size changed meanwhile, and sends `confirm_shrink` only for a lower size. The controller computes the two recommended sizes (LOOK22): `PoolSizeCheck.recommended_half` and `recommended_three_quarters`, each `memory_gib` (that share of `room_gib`, rounded down to whole GiB, at least the 4 GiB floor) and `cpus` (the same share of the CPU budget, at most memory / 1.5, at least 2); `poolsize.Recommend`. NOT YET IMPLEMENTED: clearing the pool size from the console (open question M-10), the controller taking its own 5-sample read (it uses the newest load the agent reported), guest memory in the room (0 until the container backend), and the agent resizing its slots from the pool size. Since OPS61 the recommended sizes and a warning on Custom follow the measured use of the PC itself (R5.71). Built by CRSP64: the pool CPUs and memory are the limits (`--cpus`, `--memory`) of each repository pool container of the container backend (runners R5.27, open question 42). **Changed by the runner model (CRSP820; D646, D103, D658; Specified by CRSP820, not built yet.)** The pool size is the machine's **CI budget**: one setting in CPUs and GB (never a percent), prefilled with the measured recommendation (R5.71) and saved by the owner. The fit rules stay: floors of 2 CPUs and 4 GB, 1.5 GB per CPU, and not above what the machine has. The 85 % and 60 % shares leave the check with the percent budget (D103); the room is the machine's total less the PC's own measured use (R5.71). The words are *CI may use up to {cpus} CPUs and {gb} GB* and *Recommended from this machine's use* (UX-125).

**R5.59** (M2, v0.3.0, Built CRSP63) — **The agent reports what the machine can do.** The agent sends a `MachineReport` after Hello, on `ReportMachine`, with every Redetect and every `RedetectEvery`: the KVM state (`/dev/kvm` present, on Windows whether `.wslconfig` was read and sets `nestedVirtualization`, and whether `kvm_intel` or `kvm_amd` is loaded in the WSL VM), the container engine (`agent.DetectEngine`) the job images of the container backend, and whether the agent's account can make symbolic links (`agent.ProbeSymlink`, Built CRSP109; doctor R5.42). A value the agent could not read is marked not known, never false. The controller keeps the last report of each machine in memory and the doctor reads it (doctor R5.32, R5.36). The agent reads only: it never loads a module, edits `.wslconfig` or starts an engine. A machine that is offline or has not reported yet is left out of the doctor checks. The report is not stored: after a controller restart it is empty until each agent reports again.

### 5.13 A stuck job and a runner set (M1)

**R5.55** (M1) — **A drain names its holder.** (Lesson 20 of the old pool.) A job that does not end blocks every drain behind it. While a change waits, the console and the API show the job that holds it longest (`holder` on the change): its repository, job and runner, how long it has run, and its usual duration. The usual duration is the median of the last finished runs of the same repository and job name in the job history (at least 3 runs; with fewer there is no usual duration and nothing is flagged). The agent reports the start time of each running job (`JobRef.started_unix_ms`). The machine screen shows the holder under "Waiting for a drain". Built (CRSP38).

**R5.56** (M1) — **A job far past its usual time is flagged, and the user has a named choice.** When the holder has run twice as long as its usual duration or more, the change marks it (`over_usual`), the audit log records `machine.drain.stuck` once, and the notifier is told once (`StuckNotifier`). Once the drain timeout has passed (R5.33) or the holder is flagged, the change lists its named choices (`choices`): wait longer or cancel the change. The drain never waits silently, and it offers nothing that stops a job (R5.33). The drain timeout stays 60 minutes per machine by default. Built (CRSP38).

**R5.57** (M1) — **A change for a runner set waits only for that set.** (Lesson 21.) A drain, restart or image swap can name the runners it touches (`runner_names`, `Drain.runner_names`). The controller counts only the jobs on those runners (names compare without case), whatever else the machine runs, including a busy runner of the same repository. The agent keeps new jobs out of those runners only (the gate answers `runner_draining`), the machine stays active, and the change runs when no job runs on its runners. The idle check and the hold are one step, as in R5.32. Without runner names the change is the whole machine, as before. Built (CRSP38).

**R5.60** (M2, built in part CRSP83 as runners R5.83: setting `disk_floor_gib`, default 10 GiB, resume at the floor plus 1 GiB; NOT YET IMPLEMENTED: default of 20 GiB, the percentage form, the hold counting against the gate's maximum wait) — **Free-disk floor before a job or VM starts.** Each machine has a setting `disk_min_free_gib` (default 20, with a percentage form like `cache_min_free_pct` in caches R5.38). Before the agent starts a runner container, a VM or a differencing disk, it reads the free space of the volume that holds the runner folders and VM disks. Under the floor it starts nothing new: the job waits and is not failed, the gate log line names the free space, and the hold ends when the free space is the floor plus 2 GiB (so it does not flap). Running jobs are never cut. A disk that cannot be read never holds a job (caches R5.38). The hold counts against the gate's maximum wait like the cache hold. The doctor warns before the floor is reached (doctor R5.37).

### 5.14 Laptop and desk policy (CRSP75, owner decision D51)

**R5.61** (M1, built CRSP75) — **A machine has a mode.** `Automatic` (default) takes jobs, and pauses while the machine runs on battery (R5.63) and while the user has paused it from the tray with a timer ("Pause for 1 hour") or until they resume ("Pause until I resume"). `Always` takes jobs on battery too. `Paused` takes no new job and lets the running jobs finish; it never cuts one and uses the drain rules (R5.30 to R5.32: the idle check and the hold are one step). A pause from the tray holds in every mode, also `Always`. The mode, the pause and the battery switch are machine settings: the console, the tray and the CLI change the same values, so they follow each other (they reach the agent as R5.24). The pause timer is an absolute time set by the controller's clock; the agent compares it with its own clock.

**R5.62** (M1, built CRSP75) — **The machine status says whether it takes new jobs.** Machine status has `Accepting bool` and `PauseReason string`. The reason is one of `paused`, `on_battery`, `budget`, `base_image_missing` or `disk_low`, and is empty while accepting; the names are exact because another feature reads `online && Accepting` to decide on hosted fallback. The agent reports (`AcceptingReport`, over the existing agent link, with each change, after Hello, and every 15 seconds) and the controller decides the answer the console reads (OPS29): the machine record carries one computed `taking` (`taking_jobs`, and the `reason` when not): `offline`, `stopped` (drain: Stop new jobs from the console), `mode_paused`, `tray_paused`, `on_battery` (mode Automatic, the battery switch on, the machine on battery), `busy`, `base_image_missing` or `disk_low`, checked in that order. The controller reads its own online flag, drain state, mode, tray pause and battery switch first, because it wrote them and a report lags them; it reads the agent's report only for what the agent alone knows (`budget`, `base_image_missing`, `disk_low`, and the power source). The agent's own `paused` and `on_battery` are not read. `accepting` and `pause_reason` stay for other features and follow the same answer (`stopped`, `mode_paused` and `tray_paused` all stay `paused`); `taking` adds offline. A machine that reported nothing accepts. A drained or draining machine is `stopped` at once, without waiting for a report. A full slot table is not a reason: the machine still accepts and the job waits for a slot. There is no quiet-hours reason (OPS51). The console says the word of the answer (CRSP555): a machine that takes jobs says *Busy* while it runs at least one job and *Taking jobs* while it runs none; `busy` (load over the budget) says *Busy* too, with its note; the other reasons keep their words. The scheduling gate holds new jobs with the reason (scheduling R5.68).

**R5.63** (M1, built CRSP75) — **Battery detection is per OS, and unknown is mains.** Windows reads `GetSystemPowerStatus` (AC line offline with a system battery is on battery). Linux reads `/sys/class/power_supply` (a battery with no mains or USB supply online, or a lone discharging battery, is on battery; a peripheral's battery does not count). macOS reads the first line of `pmset -g batt`. A state that cannot be read, a desktop with no battery, or an unknown line status counts as on mains, so a desktop is never paused for a battery. The agent reports the power source with the Accepting report; the console shows it.

**R5.64** (M1, built CRSP75) — **A CPU cap for runner processes, per machine.** Values 25, 50, 75 and 100% of all the machine's cores (default 100, no cap). Windows puts the runner service process trees (services named `actions.runner.*`, and the children they start) in a Job Object with a hard CPU rate. Linux writes cgroup v2 `cpu.max` in the cgroup that crsp owns for each runner service (`system.slice/actions.runner.*.service`). macOS is not supported yet: the console says so and offers no value. The agent applies the cap when the setting changes and again every minute, so a runner service that started since is capped within a minute; it reports `applied`, `not_supported` or `failed` with the reason, and the percent the result is about. While that percent differs from the chosen one the console shows `applying` and drops the old result, so an error of the last value never shows beside a new choice. The cap is separate from the admission budget (85% memory, 60% CPU, R5.22), which is unchanged: the budget decides whether a job may start, the cap limits what runners use once running.

**R5.65** (M1, CRSP122, owner decision D70) — **Download an installer.** Beside the copied command (R5.3) and SSH (R5.3a), Add a machine offers a file to download for the machine's system: a `.cmd` for Windows (CRLF line ends), a `.sh` for Linux and a `.command` for macOS (LF). The file holds the controller address and agent port, the certificate fingerprint, the release version, the SHA-256 of the release's installer packages and a one-time join code; it holds no other secret. The code follows R5.4 unchanged: it works once, lives 15 minutes (ceiling 24 hours) and makes an older unused code invalid. The file is made only when the owner presses the action (`createJoinFile`, admin or owner): that call mints the code and answers the file in the same answer; the code is not stored and the audit entry (`join_file.create`) names who, the system and the expiry, never the code. The file name says the system and the expiry: `crsp-join-<os>-until-<UTC stamp>.<ext>`. The answer carries the code's id in `X-Join-Code-Id`, so the wizard waits on the code's progress (R5.4a) as for a copied command. `crsp machine join-file --os windows|linux|macos [--out FILE] [--expires 15m]` does the same from the CLI and saves the file owner-only on every system: mode 0600 (0700 for a shell file) on Linux and macOS, and on Windows a protected access list that gives the current user and SYSTEM and nobody else (CRSP133). The browser download is saved by the browser, so the file says in its first lines, and the console says when it is saved, that it holds a one-time code that works once and only until the time in the file (15 minutes by default), and to delete it after use. The file pins the controller's certificate for its package download (CRSP133): the `.sh` and `.command` files read the chain with `openssl`, find the certificate with the fingerprint, check that the server certificate is signed by it and in its dates, and download with `curl --pinnedpubkey` on that server key; the `.cmd` file does the same check in PowerShell 5.1 before `DownloadFile`. A controller with another certificate is refused before anything is downloaded or installed. The files need `openssl` and `curl` (Linux and macOS); `wget` is no longer used. The copied command and the SSH push that fetch an agent installer from the controller (operations R5.130, R5.131) use the same pin.

On the machine the file does the install and the join. Windows: the `.cmd` starts PowerShell on itself, asks for administrator rights once, uses an installed `crsp.exe` (on the path or in `%ProgramFiles%\crsp`), and otherwise downloads the MSI from the controller, checks its SHA-256 against the value written in the file and installs it with `msiexec`; then it runs `crsp.exe agent install` with the values. Linux: the `.sh` uses `sudo` when it is not root, installs the `.deb`, the `.rpm` or the `.tar.gz` (in that order of preference for the distribution) when `crsp` is not there, checks each download the same way, then runs `crsp agent install`. macOS: the `.command` downloads the `.pkg`, checks it, installs it with `installer` (macOS asks for the password) and runs `crsp agent install`. A package whose SHA-256 differs is never installed.

The controller serves the packages of the release it was built from at `GET /api/v1/packages/{name}` (`getPackage`, public like the GitHub release, and `SHA256SUMS` at the same path). It reads the release of its own version from GitHub, keeps `SHA256SUMS` and each package in its data folder (`packages/<version>/`), and serves a package only after its SHA-256 matches `SHA256SUMS`; a name that `SHA256SUMS` does not list as an installer answers 404 (a release names its installers with the version, `crsp-windows-amd64_0.1.15.msi`, operations R5.119; a join file asks for the plain name and downloads the name `SHA256SUMS` lists) and a mismatching download is deleted and not served. The SHA-256 the file checks was taken from that `SHA256SUMS` when the file was made in the owner's session, so the download needs no trust in the controller's self-signed certificate; the join still pins the certificate fingerprint (R5.5). A development build, or a controller whose console is only on the loopback address, has no packages: `createJoinFile` answers 501 and says to copy the command. Not verified on a real Windows or macOS machine in CRSP122; a downloaded `.command` may need `chmod +x` or `sh <file>` because a browser does not set the execute bit.

**R5.66** (M1, CRSP136) — **The Docker disk compact policy is a machine setting.** Each machine's settings carry the policy of caches R5.52: `docker_compact` (`auto`, `on` or `off`; `auto` is the default and means on for a Windows machine with a Docker Desktop disk file), `docker_compact_threshold_gib` (1 to 100000, default 30), `docker_compact_idle_minutes` (1 to 1440, default 30). The API refuses anything else with 400. A change is saved at once and needs no drain, and the audit entry `machine.settings` names the change. The agent's machine report carries the Docker disk (`DockerDiskReport`: present, files, file bytes, used bytes, administrator right) and the machine shows it as `docker_compact_status` (enabled, the reason of the last look, file, used and reclaimable bytes, the last time and result, running). The Machine page has a Docker disk section with these settings, built from shared parts only (design-system content.md, Docker disk words), and `crsp machine settings NAME` shows and sets them from the CLI (cli R5.61).

**R5.67** (M1, built CRSP205) — **The pool survives a controller restart.** (Since OPS59 the pool is in the database, R5.68; this describes the file it replaced.) The controller keeps its machines, their key hashes, settings, join codes and open changes in `machines.json` in the data folder, written at once when access changes and at most every 2 seconds for a routine change, and again when the controller stops. A restart therefore keeps every key: the controller's own agent and every other agent connect again with the key they hold, and none is told "this machine was removed from the pool" (that message is only for a machine that was removed). Every machine reads as offline until its session opens. A pool file that cannot be read stops the controller at start; it is never replaced by an empty pool. Only hashes are stored (R6.2).

**R5.68** (OPS59) — **The pool lives in the controller database.** Machines, their settings, key hashes (live and revoked), join codes and changes are rows of the controller database (migration 00032, `ctl_*` tables), written before each call returns. A restart or an update of the controller keeps all of them. This replaces the `machines.json` file of R5.67: at start the controller imports an existing `machines.json` once, when the database holds no machine, then renames the file to `machines.json.imported-<time>` as a backup and never deletes it; the import is audited (`machine.import`). The controller supports one database engine, SQLite. Only hashes are stored (R6.2).

**R5.69** (OPS59) — **Machine actions are in the console audit log.** Every machine audit entry (join, rejoin, settings saved with the diff, a change started, cancelled or done, drain, resume, remove, key revoke, import) is written to the console audit log as an entry on a machine, with the actor and the detail.

**R5.70** (OPS59) — **Joining again keeps the machine.** When an agent joins again, the controller reuses the machine record (same id, name, settings, policy and runners), gives it a new key, revokes the old keys and audits `machine.rejoin`; the machine shows `RejoinedAt`. Matching rule: the local credential (the controller's own agent) is the controller machine; any other join matches a machine that is not removed, is offline, and has the same host name (without case), OS and architecture, the newest by last seen. A removed machine never matches: it joins again as a new machine (R5.43). An online machine is never matched.

**R5.71** (M1, built OPS61; owner decision 21 Nov, dev-standards report) — **The pool is sized from the PC's own measured use.** Fixed shares squeezed the owner's own work on a busy PC and were too small on an idle one, so the recommended pool size rests on what the PC itself uses. **Changed by the runner model (CRSP820; D658, D103; Specified by CRSP820, not built yet.)** A new machine starts on its measured recommendation, with no pool-wide default (D658). Until the basis is `measured` (24 h of samples) it uses the floor, 2 CPUs and 4 GB, and says so (*Measuring this machine: CI uses 2 CPUs and 4 GB until 24 h of measurements.*); when measured, the recommendation is applied once if the owner has not saved a budget, and is offered (never applied) after that. Without the percent budget the recommended room is `total RAM − host p95 − 1 GiB margin` and `cores − the PC's own p95 CPU use, rounded down`, each at least the floor.

**R5.80** (M1, built OPS86; owner decision 22 Nov) — **The free-disk floor is a machine setting.** Each machine's settings carry `disk_floor_gib` (runners R5.83): 1 to 2000 GiB, 0 or absent meaning none set in the console. The API refuses a value outside the range with 400, and an admin changes it from the machine page. A change is saved at once, needs no drain, and the audit entry `machine.settings` names it. The controller pushes it with the other settings (`MachineSettings.disk_floor_gib`) and the agent applies it live to its gate. The console value wins over `disk_floor_gib` in `config.toml` and `--disk-floor-gib`, which stay the first value of the agent; the default for a new machine is not changed. The agent reports the floor in force and whether it is off (`AcceptingReport.disk_floor_gib`, `disk_floor_off`). A floor that `config.toml` or the flag turned off (a negative value) stays off: the agent ignores a console value, the API refuses one with 400, and the console shows it read-only. The machine settings are stored as a document in `ctl_machine_settings` (R5.68), so the field needs no new table or column.

**R5.81** (M1, CRSP235; operations R5.15, R5.127) — **Restart the service of one machine, from the console.** `POST /api/v1/machines/{machineId}/restart` (`restartMachineService`, admin) drains the machine and then its agent restarts its own service. Without `confirmed=true` it changes nothing and answers 409 `needs_confirmation` with the running jobs it waits for; with it the machine takes no new jobs, waits for the running jobs (the drain timeout of R5.33 applies, and no choice stops a job), and only when the drain found it idle does the controller send the agent `RestartAgent` (`agent.proto`, field 31). The agent holds new jobs, checks once more that none runs, and restarts through the update manager (`update.Manager.Restart`, the same helper as an update). The change `service_restart` stays `running` while the service restarts, so the machine takes no new job; it ends `done` and the machine is active again when the agent connects again (the next Hello). An agent that cannot restart (an account without the right, no updater) answers with an `UpdateReport` `unsupported` or `failed`, and the change becomes `needs_you`: the machine stays held until Resume. The controller's own machine answers 409 (its service restarts through the update service, operations R5.15); an offline machine answers 409 `offline`. The change is audited as `machine.service_restart` with the actor. Built (CRSP235).

**R5.82** (M1, CRSP235; scheduling R5.75) — **Gate maximum wait is a machine setting the console can save.** `PATCH /api/v1/machines/{id}` takes `gate_max_wait_minutes`, 1 or 2 (the hold cap of scheduling R5.75, `slots.MaxHoldMin`; a test keeps `machines.MaxGateWaitMinutes` equal to it). Only a value sent in the request is checked, so a longer value stored by an older version never blocks saving another field; the hook cuts it to 2 anyway. The value is pushed live to the agent like the other settings, needs no drain, and is audited as `gate maximum wait a -> b` in `machine.settings`. The default is 2: scheduling R5.1 and R5.75 already say it (owner decision 22 Nov 2026), so nothing was lowered. Built (CRSP235).

- **Measure.** The agent samples the memory the host uses without crsp's pool (`load.Sampler.hostOwnBytes`): the used memory less crsp's own processes and less the pool. On Windows the pool is the WSL VM (`vmmem` and `vmmemWSL`, at the working set the host figure counts, R5.17); on Linux and macOS it is the pool's containers (label `dev.luismc.crsp`; a runner VM guest is not subtracted until the backend reports it, M-7). It keeps one point per 5 minutes (the peak of the step) in `load.HostUse`, a rolling 7 days, saved to `hostuse.json` in the agent's data folder every 5 minutes so a restart keeps the week. The p95 is the nearest rank and counts only when the samples cover at least 24 hours (`HostUseMinSpan`); the agent sends it in `LoadReport.host_use_p95_bytes`, `host_use_ready` and `host_use_span_seconds`, and the controller ignores a ready flag whose span is under 24 hours.
- **Recommend.** With a measured p95, the room for the pool is `total RAM × memory budget − host p95 − poolsize.SafetyMarginGiB` (1 GiB), never below 0 (`poolsize.MeasuredRoom`). The Recommended half and three quarters take their share of the smaller of that room and the room right now (R5.58), so a spike at this moment never gives a size the hard check refuses. Until 24 hours are measured the shares stay today's: of the room now. `PoolSizeCheck` says which (`basis`: `measured` or `measuring`) with `host_p95_gib`, `host_span_hours`, `measured_room_gib`, `preset_room_gib` and `safety_margin_gib`. The Pool size block shows the basis ("Windows and your apps use up to 10.2 GiB (p95, 7 days)", or "measuring, 6 h of 24").
- **Custom.** The hard check of R5.58 is unchanged (a refusal above the room now). Against the measured figure a Custom size that leaves the PC less than the host p95 (`total − size < p95`) is a warning, `leaves_less_than_host`, shown as a needs-you line; it never blocks Save.
- **WSL.** When the pool runs in WSL2 (`.wslconfig` is present or the WSL VM is up), the block shows the cap `.wslconfig` declares (`wsl_cap_gib`, or "not set" when WSL takes its half), the cap that matches the pool, and the lines `[wsl2]` and `memory=<pool>GB` to copy. There is no apply path in the product (the agent only reads `.wslconfig`, R5.54), so it is a recommendation with Copy: crsp never edits the file, and the block says WSL must restart (`wsl --shutdown`) for a change to apply. A declared cap above total RAM less the p95 is flagged (`wsl_cap_above_pc`) and the Doctor says so (doctor R5.64).
- **Screen.** Only shared parts (Facts, Message, Text, Stack, CodeBlock): CORE-1 to CORE-7 checked, UX-4, UX-10, UX-17, UX-71; the words are in the design system `next-version` content (Pool size words, C12). Layout is proven at 360, 393 and 1300 px.

**R5.72** (M1, built OPS83; owner decision 22 Nov, back end only) — **The agent reports the machine's own health.** A new message `HealthReport` (agent protocol field 32 of `SessionRequest`, additive) goes to the controller with Hello and then every minute. It is built by `apps/controller/internal/agent/health`: one `Monitor`, collectors per OS (`linux.go`, `windows.go`, `darwin.go`) that read through one `Env` interface, so tests feed fixed answers. Each cheap collector has a time budget (5 s) and gives up with an unknown reason when it takes longer. The slow ones (OS updates, Docker disk use, power, GitHub reachability) run off the hot path at their own pace and the report repeats their last answer. **A value an OS cannot give is reported as unknown with the reason (`known=false`, `unknown_reason`), never as 0**; the API leaves the field out and names the reason.

**R5.73** (M1, built OPS83) — **The cheap items, read every minute, on Linux, Windows and macOS.**

| Item | Linux | Windows | macOS |
|---|---|---|---|
| Uptime, last boot | `/proc/uptime` | `GetTickCount64` | `sysctl kern.boottime` |
| Unexpected restart | a boot in the last 24 h that crsp did not ask for (state file `health-state.json` in the data dir; `health.MarkExpectedRestart` is the hook a restart command calls; no crsp command restarts a machine yet, so every boot counts as unexpected). A new boot is told by the uptime going back, not by the computed boot time moving: a PC that slept (Windows leaves sleep out of its tick count) or whose clock was set right shifts the boot time but its uptime keeps growing, so that is no restart (CRSP420) | same | same |
| Disk free | system volume, crsp data dir, Docker or WSL data, runner work dirs | same | same |
| Swap | `/proc/meminfo` | page file (`Win32_PageFileUsage`) | `sysctl vm.swapusage` |
| OOM kills | cgroup v2 `memory.events` `oom_kill` of `/sys/fs/cgroup/crsp*` (pool) and `crsp*/*` (job) | System event 2004 (Resource-Exhaustion-Detector), last 24 h | unknown: no count crsp can read |
| Agent to controller round trip, last heartbeat, reconnects in 24 h, clock skew | from the heartbeats: the controller's answer echoes the `sent_at_unix_ms` of the heartbeat it answers (`echo_unix_ms`), and the agent pairs the two: the round trip is the time from sending that heartbeat to reading its answer, the skew is the agent clock at the middle of the trip minus the controller time in the answer (`health.Beats`). An answer that echoes nothing the agent sent (an older controller, a heartbeat of a lost session, an answer that waited through a sleep) is a sign of life only; so is an answer read after the agent was busy over half a second with another message. A figure older than 3 minutes shows as unknown, not as the last number. A local time zone never enters: both clocks are Unix time (CRSP420) | same | same |
| GitHub reachable and latency, DNS | a HEAD to the configured GitHub address (`apps/controller/internal/addresses`) every 5 minutes, and a lookup of its host | same | same |
| Versions | agent, oldest runner app, Docker engine, WSL (Windows) | same | same |
| CPU temperature and throttling | thermal zones, `core_throttle_count` | unknown (needs admin) | unknown (needs admin, unreliable) |
| Load average, CPU steal | `/proc/loadavg`, `/proc/stat` | unknown | load average; steal unknown |

**R5.74** (M1, built OPS83) — **The slower items.** Restart pending and OS updates: Windows reads `RebootRequired` and `RebootPending` (`PendingFileRenameOperations` is read but never makes a restart pending: installers and anti-virus leave it set on a PC that needs no restart, CRSP420), the pending update count and the Windows Update active hours; Linux reads `/var/run/reboot-required` (Debian, Ubuntu) or `needs-restarting -r` (RHEL) and the unattended-upgrades state; macOS runs `softwareupdate --list` at most hourly, in the background, with a timeout. Sleep and power: on AC or battery, the sleep and hibernate settings that can suspend the machine (`powercfg /q` idle times on Windows, `pmset -g` on macOS, unmasked systemd sleep targets plus a logind idle action or a lid on Linux), and the last wake where the OS keeps it. Docker disk use (`docker system df`: images, build cache, volumes) every 10 minutes.

**R5.75** (M1, built OPS83) — **Disk samples and the days until full.** The controller keeps the last HealthReport of each machine (table `machine_health`, protojson) and 24 hours of free-space samples per volume (`machine_disk_samples`), pruned at most hourly. The days until full are a least-squares line through the samples, from 30 minutes of samples on; free space that is not falling gives no figure and a note.

**R5.76** (M1, built OPS83) — **Say whether a restart may happen while jobs run.** `restart_may_happen_now` is true when a restart is pending and the OS may do it now (automatic restart on and, on Windows, the time is outside the active hours). `restart_may_hit_jobs` is true when that holds and the machine runs jobs or takes new ones.

**R5.77** (M1, built OPS83) — **Out of date is flagged.** The agent is out of date when older than the controller; the runner app when older than the latest pinned runner. A version that is not numbers (a development build) is never out of date. An OOM kill is recent when it is inside the OOM window (default 1 hour); the controller sees a kill as a rise of the OOM count between two reports.

**R5.78** (M1, built OPS83) — **Job stats per machine and per runner, over 24 hours and 7 days.** For the jobs that completed in the window: counts and rates of succeeded, failed, cancelled, timed out (the crsp job timer, or GitHub's timed out), over memory and stopped by crsp; the average run time and queue wait; the busy percent (job time inside the window over the window times the slots, 1 for a runner); the last failure with its job and run link; the top failing jobs. A job crsp ended itself has a row in `job_end_reasons` (`timeout`, `over_memory`, `stopped`; migration 00040; the timer, the memory guard and the stop paths call `Store.RecordJobEndReason`) and counts by that reason, the rest by GitHub's result. An average with no job behind it is absent, not 0. The queries are four indexed reads (`jobs_machine_done`, `jobs_runner_done`).

**R5.79** (M1, built OPS83) — **The API.** `GET /api/v1/machines/{id}/health` (`getMachineHealth`), `GET /api/v1/machines/{id}/job-stats?window=24h|7d` (`getMachineJobStats`, the machine and each runner that ran on it), `GET /api/v1/runners/{id}/job-stats?window=24h|7d` (`getRunnerJobStats`), and the Doctor limits `GET` and `PUT /api/v1/health-thresholds` (doctor R5.66). The console screens are built by LOOK56 on these routes.

**R5.83** (M1, CRSP263) — **The controller keeps the periods of each machine.** Table `machine_presence` (migration 00045) holds one row each time the state of a machine changes: `taking` (online and takes new jobs), `not_taking` (online, takes none; the reason is the answer of R5.62: `stopped`, `mode_paused`, `tray_paused`, `on_battery`, `busy`, `base_image_missing` or `disk_low`) or `offline` (no heartbeat; the reason is `heartbeat_lost` after 30 seconds without one (R5.35), `clock_skew` when the last heartbeat was dated ahead (RES13) or `controller_stopped`). The console word *Busy* is not a period: a machine that runs jobs and takes new ones is `taking` here (CRSP555). A row starts a period that lasts until the next row. `machines.Service` tells a `PresenceObserver` (`machinehealth.Service.Observe`) what it sees: at each heartbeat that brings a machine online and at each Tick (every few seconds) for every machine; a row is written only when the state changes, or, for an online machine, when the reason changes, so a steady machine writes nothing. The time the controller itself was not running is not guessed: on the first sight of a machine after the controller started, a machine last stored as online is written `offline` with `controller_stopped` from its last heartbeat. Rows are kept 31 days and pruned at most hourly (the row in force at the cut stays); removing a machine drops them (R5.40).

**R5.84** (M1, CRSP263) — **Uptime is the online share of the time the controller watched.** For the windows 24 hours, 7 days and 30 days: `covered` is the part of the window since the first row of the machine, `online` the time in `taking` or `not_taking` (heartbeats arrived), `taking` the time in `taking` only. `uptime_pct` is online over covered and `taking_pct` is taking over covered. A machine newer than the window is counted over what was watched, and the view says so (`covered_seconds`); a machine with no row has no percent (absent, never 0). The uptime counts heartbeats, not jobs: a machine that is online and paused is up.

**R5.85** (M1, CRSP263) — **Each period without jobs has its reason.** The view lists the periods of the last 30 days in which the machine was `offline` or `not_taking`, newest first, at most 50, each with its start, its end (absent while it goes on), whether it was offline and its reason. While a machine takes no job, a job that would have gone to it goes to the hosted fallback when one is set up (R5.62: the fallback reads `online && Accepting`), so this list is the answer to "why did my jobs go to the fallback". It does not name the jobs, and it does not change the fallback (scheduling).

**R5.86** (M1, CRSP263) — **The API and the screen.** `GET /api/v1/machines/{id}/uptime` (`getMachineUptime`, any signed-in user, `x-cli: none`) answers `MachineUptime`: `watched`, `since`, the three `windows` and the `periods`. The machine page has the section **Uptime**: three stat tiles (the percent online of each window, with the share of time it took jobs), a note under them for a window watched for less than its length, and a table of the periods (From, Lasted, State, Why), or "This machine took jobs the whole time it was watched." A machine not seen yet says "No uptime yet." The section is built from the shared Section, Stack, StatGrid, StatTile, Facts, Table, Status, Text, Loading and Failed parts. **Systems.** The uptime is computed on the controller from the heartbeats, so it is the same for agents on Linux, Windows and macOS. It is tested on Linux and Windows; the macOS agent is compiled and unit-tested in CI and has not been run on a real Mac for this feature.

**R5.87** (M1, built CRSP409; R5.31 to R5.33) — **A drain never waits on one lost message.** A change that waits sends its `Drain` again when the agent has not answered it for 30 seconds (`DrainResendAfter`), from the controller's tick, for as long as the change waits; an agent that connects again gets it at once (R5.31). After three Drains with no answer (`DrainNoAnswerTries`) the change records `no_answer_since` (the start of the change or the last answer), the audit log gets `machine.drain.no_answer` once, and the console and the update status say *waiting for the machine to answer since* that time; any answer of the agent clears it. On the controller's own machine the controller does not depend on a message at all: it holds the gate of its built-in agent directly (`Service.SetLocalHold`, the same idle check and hold in one step as the agent's, R5.32) at each tick and runs the change when no job runs there; a job that runs is waited for and named. Only one caller runs a change (`claim`): the agent's answer and the tick never both run it. The agent keeps a drain until its idle report has gone out, so a report that failed is sent again. Nothing here stops a job. Root cause of the case that led to it (28 Nov, v0.1.32): an update of the controller's own machine waited with no job running, its one Drain or its one idle answer was lost on a live session, and nothing sent it again.

**R5.88** (built, CRSP421; operations R5.140) — **A drain ends when the machine is idle, and when it is cancelled the feature that waits is told.** The agent's idle report is the truth (R5.32): when it says idle for a change on the whole machine, the controller clears the running-jobs list it kept from older reports before it runs the change, so a job that ended long ago is not found at the install. An install that still finds a job answers `ErrStillRunning`: the change goes back to `waiting`, the drain goes out again after 30 seconds and the next idle answer runs it; it never stays at "needs you" with nothing left to ask. Resume and the cancel decision call `Options.OnCancel` after they cancel the change, so the update manager ends the update or restart that waits (operations R5.140). A future-dated report of an agent does not keep a drain waiting: the controller dates every answer with its own clock; the agent's time is only shown. Root cause of the case that led to it (28 and 29 Nov, v0.1.32 to v0.1.38): the drain of an update started 28 Nov 21:38 and went on waiting with 0 running jobs (the automatic update's limit timer was stopped before the idle check, and a job found there left the change at needs you with no report coming), the Resume of 07:42 cancelled the change but not the update that waited on it, and the next automatic try then got "an update is already running" and was shown as a failed test.

**R5.89** (built, CRSP419; R5.33, R5.56) — **The drain box has the button its words promise.** On the machine page the box "Waiting for jobs to finish" offers Wait longer next to Resume once the drain timeout has passed or the holder is far past its usual time: it sends the decision `wait_longer` (`POST /api/v1/machines/{machineId}/changes/{changeId}`) with a number of minutes between 5 and 24 hours, for admins, busy and disabled with its reason while it runs. It stops no job.

**R5.90** (built, CRSP496; R5.1, R5.40) — **Removing a machine never uninstalls crsp; the controller's own PC only leaves the pool.** A machine leaves the pool only through Remove from the pool (R5.40): its registration, runners and key go after a drain. It never runs `crsp remove` or `crsp uninstall`, never deletes a data folder and never stops the controller. `POST /api/v1/remove` refuses every request that names a machine, the controller's own included; it removes crsp from this computer only from Settings, with no machine named. The machine page has no Remove crsp pane. For the controller's own PC the pane says it stops taking jobs and its runners go, while the controller keeps running with its database, its GitHub App and the console, and crsp is not uninstalled; the question card lists what goes and what stays. After the remove the controller marks the PC out of the pool (a marker file next to its built-in agent's files, kept across restarts); its built-in agent is refused at join and waits instead of joining again or stopping. **Add this PC** (`GET` and `POST /api/v1/this-pc`, CLI `crsp machine add-this-pc`) clears the mark and writes a fresh local credential; the agent joins on its next try, within a minute. It is not offered while the PC is in the pool or a separately installed agent on the same host has joined. The Add a machine wizard offers Add this PC first when it can (web-console R5.17).

**R5.91** (M1, CRSP609; owner decisions D185, D186) — **Agent fix actions: Start engine, Clean disk, reconnect via another machine.** The agent gains three fixed actions the Doctor fix engine calls through the agent link (`agent.proto`: `StartEngine` 38, `CleanDisk` 39, `PeerReconnect` 40, answered by `FixResult`; the machine report says `engine_actions` and `peer_actions`, and the controller sends nothing to an agent that does not). The controller never sends a command line, path or free text. Start engine runs one fixed command: Linux `systemctl start docker` (or `podman.socket` when only Podman is installed), macOS `colima start` or `open -a Docker`, Windows `sc start docker`; Docker Desktop in a user session cannot be started from a service, so the agent answers `not_supported` with a reason and the Doctor shows the manual steps. Clean disk removes unused images and the build cache with `docker image prune` and `docker builder prune` (never volumes, never an image a container uses) and empties the `_work` folder of each runner that runs no job (it holds new jobs of that runner out while it does), then reports the bytes freed (the Doctor's manual steps for a full disk say the same: all unused images and the build cache). Reconnect via peer: the agent side is built; the controller adapter that lets the console start Start engine, Clean disk and Reconnect is NOT built yet (planned with the Doctor port), so today the controller asks no agent. Once it is, when a machine's agent is offline the controller will ask another online agent on the same network to send Wake-on-LAN to the machine's stored hardware address, wait for its stored private IP address to answer, and restart its agent service through the OS service manager only if an admin approved that path on the peer (`PeerRestart`, never sent by the controller); otherwise the answer will say what happened and the Doctor will show the manual steps. The agent reports the hardware and private IPv4 addresses of its network cards that are up in its facts (`Facts.mac_addresses`, `ip_addresses`), the controller stores them with the machine facts, and a change of them writes no audit row. The agent refuses a hardware address that is not valid and an IP address that is not private. Built (CRSP609).

**R5.92** (built, LOOK160; owner decision Q-M8) — **Machine table fields and two actions.** `GET /api/v1/machines` and `GET /api/v1/machines/{id}` carry, per machine, `agent_version`, `worst_disk_used_pct` (the fullest drive the health report names), `problem{kind,reason}` (offline, update, docker, service, or disk when the fullest drive is under the free-space threshold; one problem, worst first), `state_since`, `state_reason`, `os_label`, `hardware` and `limits` (`wait_for_hook_seconds` from the gate wait, `cpu_cap_in_use`, `paused_until`, `runner_limit` from the job slots). A field without a source is left out, never guessed. Limits are written through the existing machine settings update. `state_reason` names a planned restart or update ("rebooting for an update", "restarting the crsp service") and only then may a page say a machine is expected back; an offline machine with no planned restart says "no heartbeat" and no time (Q-M8).

**R5.93** (built, LOOK160) — **Wait longer and Try to reach it again.** `POST /api/v1/machines/{id}/drain/extend` (admin) moves the end of a waiting drain later by the machine's drain timeout; it answers 409 when no drain waits and never stops a job. `POST /api/v1/machines/{id}/reach` (admin) asks the machine to answer now through its open agent link, else through a peer when one is wired; `accepted` is true only when the ask went out. Each writes one audit row (`machine.drain.extend`, `machine.reach`). Reconnecting through another machine stays a Doctor fix (Q-M5).

**R5.94** (CRSP712; R5.30 to R5.34, R5.40, runners R5.208; owner request 07 Dec 2026) — **Pause is the drain; Remove waits for jobs; the controller's own machine is never offered either.** The machine Pause is the existing drain (R5.30): state `drained`, shown as "paused" and "Not taking jobs" in every list; running jobs finish; Resume (R5.34) undoes it. No second mechanism exists. Remove (R5.40) drains first, then removes the machine's runners at GitHub and on the machine, revokes the key and writes audit rows (`machine.drain`, `machine.drained`, `machine.resume`, `machine.remove`, `machine.key.revoke`). The console and the CLI never offer Pause or Remove for the machine with `is_controller`; the API keeps its behaviour for it (CRSP496, R5.90).

**R5.95** (built, OPS104; R5.72, R5.79, runners R5.27) — **The pool containers' CPU and memory are read from the engine, and a pool container that stops or spins is dealt with.** (1) *Reading.* Every 30 seconds the agent's pool watch (`container.Backend.WatchPools`) reads each pool container (label `crsp.image-key`, the persistent pool included) with `docker stats --no-stream` (CPU in percent of one core, memory used and allowed) and `docker inspect` (the CPU and memory caps), never from the container's logs. The HealthReport carries it as `pool_use` (agent protocol field 13, additive), and `GET /api/v1/machines/{id}/health` as `pool_use`: `containers` (`name`, `running`, `cpu_pct`, `cpu_limit`, `memory_bytes`, `memory_limit_bytes`, `job_running`, `spin_seconds`, `spinning`, `gave_up`) and `auto_starts`. A stopped container has no CPU or memory figure, and a read that failed gives `unknown_reason` and no list, never 0. (2) *CPU limit.* A pool container is made with `--cpus` at the machine's pool CPUs (R5.58) when set; otherwise at the default of 60% of the machine's cores, at least 1 (the CPU budget of R5.22a). `CRSP_POOL_CPUS` in the agent's environment sets another number of cores; `0` or `off` means no cap. A size label of a job can only lower it (scheduling R5.67a). (3) *Spin.* A running container with no job (`Runner.Worker` absent) that holds at least 80% of one core for 10 minutes in a row is `spinning`. The Doctor check `machine.health.poolspin` warns (doctor R5.65). `CRSP_POOL_SPIN_CPU_PCT` (10 to 10000) and `CRSP_POOL_SPIN_MINUTES` (1 to 1440) change the limits; crsp never stops a spinning container itself. (4) *Auto-start.* A pool container that is exited, not under a swap or reconcile and at least 20 seconds past its exit, is started with `docker start`. Tries wait 1, 2, 5 and 10 minutes after the one before (10 minutes from then on) and stop after 5 in a row (`CRSP_POOL_RESTART_CAP`, 1 to 16); the count starts again once a started container has run for 30 minutes. A container crsp gave up on is `gave_up`, and the Doctor check `machine.health.poolstart` fails. `CRSP_POOL_AUTOSTART=off` turns the auto-start off. Each try is one audit row `machine.pool.autostart` (actor the machine, the container, the try number, started or failed, the exit code and the error); the controller writes it once per try from the agent's list of the last 24 hours (`machinehealth.Service.AutoStart`, the newest handled try is kept per machine). No console screen changes in this task; the console's restart button waits for release C.

**R5.96** (CRSP820; D91, D650) — **The container question, once, on a new machine with Docker.** When a joining machine reports Docker (a Linux machine, or Windows with WSL2 Docker that runs Linux containers, D650), Add a machine asks *Run Linux jobs in fresh containers on this machine?* with *Yes (recommended)* preselected and *No*. Yes allows the container backend (R5.12) and the machine starts taking Linux jobs in fresh containers (runners R5.220). No leaves it off and says *Linux jobs will not run on this machine.* The question is asked once; later the machine page Settings tab has *Linux jobs in fresh containers* with *Turn on* / *Turn off* (D655). A machine with no Docker is not asked; its page says Docker is needed for Linux jobs. The answer is audited (`machine.containers.on`, `.off`). Specified by CRSP820, not built yet.

**R5.97** (CRSP820; D88) — **One plain line per system the machine serves.** The machine page Overview and Done of Add a machine show, for each system the machine serves, the kind (runners R5.220) and the room: *Linux jobs: a fresh container each time, up to {n} at once.* / *Windows jobs: a kept runner, cleaned between jobs.* / *macOS jobs: a kept runner, cleaned between jobs.* {n} is the number of Medium jobs the CI budget holds (CPU overcommit of scheduling R5.113 included), capped by the job slots. A system the machine could serve but does not says why in the same place (*Linux jobs: off. Turn on containers in Settings.*). Specified by CRSP820, not built yet.

**R5.98** (CRSP820; D680, 15 Dec) — **The machine page has tabs.** Setup > Machines > a machine has the tabs *Overview*, *Runners*, *Settings*, *Disks* and *Events*, with `?tab=` in the address (default Overview); this replaces the one-page rule of LOOK334 (D560 to D563) for this page only. The machine actions (Stop new jobs or Resume, Restart the crsp service, Remove from the pool) are in the page header on every tab. *Overview* is read only: what needs a look (notices), the machine facts, the system lines of R5.97, jobs and capacity (CI budget in use, job slots), uptime. *Runners*: the kept runners of the machine and *Add runners*; with no kept runner the empty state says Linux jobs need none (*Linux jobs run here in a fresh container each time; add runners only for Windows or macOS.*). *Settings*: When it works (mode, pause on battery), the CI budget (CPUs, GB, with the recommendation), job slots, the time to finish running jobs, warm runners, recycle (runners R5.223) and the container setting (R5.96), with their own Save bar. *Disks*: the disks, the free disk to keep, the Docker disk and Compact, with their own Save bar. *Events*: the status and the machine's event log. The Doctor's link `#gate-max-wait` opens `?tab=settings#gate-max-wait`. The screens are in web-console R5.201. Specified by CRSP820, not built yet.


## 6. Non-functional requirements

**R6.1** (M1) — The agent link uses TLS 1.3 only. A connection without a valid pinned certificate and a valid machine key is refused. The same server also serves `/dep-files/<id>` (GET, HEAD): the dependency files the controller keeps for machines without internet. It hands out only a file whose SHA-256 matched its pin; the machine checks it again (dependency-setup DEP15, CRSP278).

**R6.2** (M1) — No key, join code or certificate private key is written to the database, a log or the console in clear. The controller stores join codes and machine keys only as hashes.

**R6.3** (M1) — A join code has at least 128 bits of entropy. After 10 failed join attempts from one address in one minute, that address is refused for 5 minutes.

**R6.4** (M1) — Every join, settings change, drain, resume, removal and key revocation is written to the audit log: who, what, when.

**R6.5** (M1) — An idle agent uses under 1% of one CPU core and under 50 MB of memory on average over 10 minutes.

**R6.6** (M1) — Taking one load sample takes under 100 ms. The job-started gate never waits for a sample; it reads the newest one.

**R6.7** (M1) — The load shown in the console is at most 20 seconds old, or it is marked stale with its age.

**R6.8** (M1) — The controller keeps current facts and load per machine, and load history at 15-second steps for 24 hours. Older load is dropped.

**R6.9** (M3) — One controller serves up to 50 machines with the targets above.

**R6.10** (M1) — The Machines screen and the Add machine wizard meet design system v1, including UX-16 and UX-17.

## 7. Design

```mermaid
flowchart LR
  subgraph controller[Controller]
    api[HTTP API :8460] --> svc[apps/controller/internal/machines]
    link[Agent link :8461, connect-go] --> svc
    svc --> db[(SQLite: machines, machine_keys, join_codes, machine_settings, machine_load)]
  end
  subgraph machine[Each machine]
    agent[apps/controller/internal/agent] --> load[apps/controller/internal/load]
    agent --> detect[backend detection]
    agent --> secret[(OS secret store: key, pinned cert)]
    gate[job-started gate] --> load
  end
  agent -- outbound TLS --> link
```

**The sizing math (R5.71).**

```mermaid
flowchart TD
  total[Total RAM] --> budget["Total RAM (CRSP820: no 85% share, D103)"]
  host["Host own use: used − vmmem or pool containers − crsp<br/>sampled every 2 s, one point per 5 min, 7 days"] --> p95["p95 (needs 24 h of samples)"]
  budget --> room["Measured room = budget − p95 − 1 GiB safety margin"]
  p95 --> room
  p95 -. fewer than 24 h .-> fixed["Measuring: today's room = budget − used now"]
  room --> preset["Recommended room = min(measured room, room now)"]
  fixed --> preset
  preset --> shares["Half and three quarters, rounded down to whole GiB"]
  room --> wsl[".wslconfig memory = pool memory (copy, never written)"]
  size[Custom size] --> hard{"> room now?"}
  hard -- yes --> refuse[Refused, R5.58]
  hard -- no --> warn{"total − size < p95?"}
  warn -- yes --> warning[Warning, Save still possible]
  warn -- no --> ok[Fits]
```

**Packages.**

- `apps/controller/internal/machines`: join codes, keys, the machine record, settings, drain and removal, offline detection. Controller side.
- `apps/controller/internal/agent`: the agent mode. Link, reconnect, facts and backend detection, settings cache, drain execution, service install and uninstall, and the job tool flow of a Windows or macOS machine (`toolstore.go`: tool store, private job home, tool plan probe; runners R5.110 to R5.119).
- `apps/controller/internal/load`: the load measurement per OS, medians, WSL VM and Docker reads, cgroup v2. Pure functions over parsed input, with the OS calls behind one probe interface so tests feed fixed output (as `load.py` does with its test seams).

**Agent link contract.** `packages/contract/proto/agent/v1/agent.proto` grows:

- `Join(JoinRequest{join_code, facts}) returns (JoinResponse{machine_id, machine_key})`, replacing the placeholder `Register`.
- `SessionRequest` adds `Facts`, `LoadReport{memory_pct, cpu_pct, cpu_known, wsl_vm_bytes, containers_bytes, slots_used, sampled_at}`, `JobsRunning`, `DrainStatus` and `CommandResult`.
- `SessionResponse` adds `Settings`, `Drain`, `Resume`, `Remove` and `Redetect`.

The machine key travels as connection metadata on every call after join.

**Data model (planned tables).**

- `machines`: id, name, os, arch, facts JSON, backends JSON, state, last_seen, created_at.
- `machine_keys`: machine_id, key hash, created_at, revoked_at.
- `join_codes`: code hash, created_by, expires_at, used_at, machine_id.
- `machine_settings`: machine_id, budgets, slots, allowed backends, cache cap, drain timeout, windows JSON.
- `machine_load`: machine_id, sampled_at, memory_pct, cpu_pct (24 hours, R6.8).

**Certificate.** The controller makes its own certificate at first run and keeps its private key in the OS secret store. The install command carries its fingerprint.

## 8. Failure modes

| Dependency | When it fails | Behaviour | Why |
|---|---|---|---|
| Agent link | Link drops | Fail closed for new jobs on that machine after 30 s; running jobs continue | A machine the controller cannot see must not take new work, but a job must never be cut |
| Load measurement | Memory unknown | Fail closed: no new job; reason shown | The budget protects the owner's machine |
| Load measurement | CPU unknown | Decide on memory only and say so | Matches `load.py`; Windows can lack a CPU figure for the first sample |
| Docker CLI on Windows | Not found | Read through WSL, then unknown | DL177 |
| OS secret store | Unavailable at join | Join fails with the reason; no key is written to a plain file except the Linux 0600 fallback | Never store a secret in the clear |
| Certificate pin | Mismatch | Fail closed: the agent refuses to connect | A changed certificate may be another controller |
| Controller database | Unavailable | The controller refuses joins and settings changes; agents keep their last settings | Agents stay safe without the controller |
| Drain | Timeout passes | Keep waiting and warn once; nothing stops (R5.33) | Never cut a job |
| GitHub, at removal | Remove token refused | Removal reports the runner it could not deregister and keeps the item listed | A failure must leave a visible state, not a silent orphan |

## 9. How it is proven

A row marked built has its test. A row marked planned has no test yet; its path is where the test will live.

| Requirement | Test | Status |
|---|---|---|
| R5.1 | apps/controller/internal/machines/local_agent_test.go | built (CRSP120) |
| R5.2 | apps/controller/internal/machines/local_agent_test.go | built (CRSP120) |
| R5.3 | apps/controller/internal/machines/joincode_test.go | planned |
| R5.4 | apps/controller/internal/machines/joincode_test.go | planned |
| R5.3a | apps/controller/internal/machines/sshjoin_test.go (fake and real SSH exchange); apps/controller/internal/machines/sshwin_test.go (Windows: cmd and PowerShell shells, non-admin refusal, download with SHA-256 before install, install command with `--yes`, key never persisted, progress, TestSSHJoinWindowsPinsTheControllerCertificate: the pin is set before the download and the GitHub fallback keeps normal TLS); apps/controller/cmd/crsp/agent_install_test.go TestInstallYesNeedsNoStdin; apps/controller/internal/api/machines_ssh_join_test.go; apps/controller-console/src/screens/machines/AddMachine.test.tsx (RES3, CRSP123) |
| R5.4a | apps/controller/internal/api/machines_ssh_join_test.go TestJoinCodeProgressWaitingConnectedReady; apps/controller-console/src/screens/machines/AddMachine.test.tsx (RES3) |
| R5.5 | apps/controller/internal/agent/join_test.go | planned |
| R5.6 | apps/controller/internal/machines/join_test.go | planned |
| R5.7 | apps/controller/internal/agent/secretstore_test.go | planned |
| R5.8 | apps/controller/internal/machines/auth_test.go | planned |
| R5.9 | apps/controller/internal/agent/nolisten_test.go | planned |
| R5.10 | apps/controller/internal/agent/facts_test.go | planned |
| R5.11 | apps/controller/internal/agent/backends_test.go | planned |
| R5.12 | apps/controller/internal/machines/settings_test.go | planned |
| R5.13 | apps/controller/internal/agent/backends_test.go | planned |
| R5.14 | apps/controller/internal/agent/macvm_limit_test.go | built in part (CRSP114) |
| R5.15 | apps/controller/internal/load/sample_test.go | planned; ports `test_load.py` |
| R5.16 | apps/controller/internal/load/median_test.go | Built: `apps/controller/internal/load/median_test.go` TestMedianIgnoresASpike, TestSamplerDecidesOnMedianOfLastFive |
| R5.17 | apps/controller/internal/load/wslvm_test.go | planned; ports `test_dl177_pool_measure.py` VmReadTests |
| R5.18 | apps/controller/internal/load/docker_test.go; apps/controller/internal/load/dockerguard_test.go TestLimitedProbeGivesUpOnAHungCall, TestDockerGuardOneInFlightAndBackoff, TestRefreshDoesNotPileUpWhileWSLHangs; apps/controller/internal/machines/engine_test.go TestMachineReportRecordsTheEngine; apps/controller/internal/agent/backends_test.go TestBackendsWSL2NotReadyFalseReportWhenDockerDesktopRunsOnWSL2; apps/controller-console/src/screens/machines/Machines.test.tsx | planned; ports `test_dl177_pool_measure.py` DockerReadTests |
| R5.19 | apps/controller/internal/load/cgroup_test.go | Built: `apps/controller/internal/load/cgroup_test.go` TestCgroupWorseOfHostAndContainer |
| R5.20 | apps/controller/internal/load/unknown_test.go | planned |
| R5.21 | apps/controller/internal/load/measure_only_test.go | planned |
| R5.22 | apps/controller/internal/machines/settings_test.go | planned; apps/controller/internal/machines/settings_survive_test.go TestUserSettingsNeverRevertAfterReconnectOrSync, TestUserSettingsSurviveAControllerRestart (RES6) |
| R5.22a | apps/controller/internal/machines/pool_defaults_test.go; apps/controller/internal/settings/pool_test.go; apps/controller/internal/api/handlers_pool_test.go | built, CRSP37 |
| R5.23 | apps/controller/internal/agent/gate_test.go | planned; ports runner-pool R5.2 cases |
| R5.24 | apps/controller/internal/agent/settings_cache_test.go | planned; apps/controller/internal/agent/settings_survive_test.go TestAgentReconnectKeepsTheUsersSettings (RES6) |
| R5.25 | apps/controller/internal/machines/settings_test.go | planned |
| R5.26 | apps/controller/internal/machines/drain_test.go | planned |
| R5.27 | apps/controller/internal/machines/windows_test.go | planned |
| R5.28 | dropped (OPS51) | none |
| R5.29 | apps/controller/internal/runnercache/runnercache_test.go TestEvictionOrderOldestFirstUntilItFits, TestNeverEvictsWhileARunnerIsBusy; apps/controller/internal/hooks/hooks_test.go TestJobDoneEvictsOldestOverQuota | built for the runner quotas; planned (M7) for the machine setting |
| R5.30 | apps/controller/internal/machines/drain_test.go | planned; apps/controller/internal/machines/settings_survive_test.go TestSettingChangedWhileADrainWaitsIsNotUndone, TestFactsSyncDoesNotRevertARename (RES6) |
| R5.31 | apps/controller/internal/machines/drain_test.go | planned |
| R5.32 | apps/controller/internal/agent/drain_idle_test.go | planned |
| R5.33 | apps/controller/internal/machines/drain_timeout_test.go TestDrainTimeoutWarnsAndKeepsWaiting, TestDrainTimeoutIsPerMachine, TestNoDecisionStopsJobs | built |
| R5.34 | apps/controller/internal/machines/drain_test.go | planned |
| R5.35 | apps/controller/internal/machines/offline_test.go | planned; apps/controller/cmd/crsp/machine_up_edges_test.go TestMachineUpEdges (a heartbeat dated more than 30 s ahead is not fresh and is logged as machine.heartbeat.skew, RES13) |
| R5.36 | apps/controller/internal/agent/backoff_test.go | planned |
| R5.37 | apps/controller/internal/agent/link_loss_test.go | planned |
| R5.38 | apps/controller/internal/machines/reconcile_test.go | planned |
| R5.39 | apps/controller/internal/agent/revoked_test.go | planned |
| R5.40 | apps/controller/internal/machines/remove_test.go TestRemoveNamesWhatGoesDrainsThenRevokes; apps/controller-console/src/screens/machines/MachineLeavePool.test.tsx; apps/controller/internal/runners/machine_remove_test.go TestRemoveMachineRunnersOnline | built |
| R5.41 | apps/controller/internal/machines/remove_test.go TestRemoveNamesWhatGoesDrainsThenRevokes; apps/controller/internal/runners/machine_remove_test.go TestRemoveMachineRunnersKeepsWhatItCouldNotRemove | built |
| R5.42 | apps/controller/internal/machines/remove_offline_test.go TestRemoveOfflineMachineRevokesAtOnce, TestRemoveOfflineMachineDeregistersItsRunners; apps/controller/internal/runners/machine_remove_test.go TestRemoveMachineRunnersOffline | built |
| R5.43 | apps/controller/internal/machines/join_test.go | planned |
| R5.44 | apps/controller/internal/agent/plan_test.go TestServiceAccounts (built, CRSP42) |
| R5.45 | apps/controller/internal/agent/plan_test.go TestInstallWithoutAdminRightsStopsFirst, TestFailedStepNamesWhatWasLeftBehind, TestCLIXMLErrorIsDecodedToOneLine; apps/controller/cmd/crsp/agent_install_test.go (built, CRSP119) |
| R5.46 | apps/controller/internal/agent/service_install_test.go | planned; plus a CI start of the built agent per OS |
| R5.47 | apps/controller/internal/agent/service_windows_test.go | planned |
| R5.48 | apps/controller/internal/agent/install_plan_test.go | planned |
| R5.49 | apps/controller/internal/agent/uninstall_test.go | planned |
| R5.50 | apps/controller-console/src/machines/Machines.test.tsx | planned |
| R5.51 | apps/controller/cmd/crsp/machines_cmd_test.go | planned |
| R5.52 | apps/controller/internal/api/machines_auth_test.go | planned |
| R5.53 | apps/controller/internal/agent/engine_test.go TestParseWSLKVM, TestReadWSLKVMOnlyOnWindowsAndOnlyReads; apps/controller/internal/agent/wsl_kvm_test.go TestParseWslconfig, TestWslKVMLoadsOnlyWhenNestedIsNotOff; apps/controller/internal/backend/container/kvm_test.go TestKVMWaitIsBoundedAndStartsWithoutKVM, TestLoaderModuleByVendor, TestComposeKVMLoaderOnlyPrivileged | built in part; CRSP56 |
| R5.54 | `apps/controller/internal/poolsize/poolsize_test.go` TestParseWSLConfigReadsOnlyWSL2, TestDeclaredAboveMachineIsRefused, TestCPUSplitAndEnv; `apps/controller/internal/agent/wslconfig_test.go` TestFactsReadWSLConfig; `apps/controller/internal/backend/container/cpuset_test.go` TestAllocationNeverOverlaps, TestCPUsAreFreedOnRelease, TestRefusesWhenBudgetExhaustedAndHoldsNothing, TestResourceArgsMemoryAndSwapEqual, TestCrashRecoveryAdoptsLiveSets; `apps/controller/internal/machines/pool_size_test.go` TestWSLConfigFactsAndDockerCeiling | partly built; the console is planned (v0.3.0) |
| R5.55 | `apps/controller/internal/machines/holder_test.go` TestDrainNamesTheHolderAndHowLongItRuns; `apps/controller/internal/api/machines_holder_test.go` TestChangeShowsTheDrainHolderAndChoices; `apps/controller-console/src/screens/machines/Machines.test.tsx` Machine detail, a drain that waits | new, from the 14 Nov runs of the old pool |
| R5.56 | `apps/controller/internal/machines/holder_test.go` TestHolderFarPastItsUsualDurationIsFlaggedOnceWithChoices; `apps/controller/internal/api/machines_holder_test.go` TestChangeShowsTheDrainHolderAndChoices | new |
| R5.57 | `apps/controller/internal/machines/holder_test.go` TestScopedDrainCountsOnlyItsOwnRunners; `apps/controller/internal/agent/drain_idle_test.go` TestScopedHoldCountsOnlyItsOwnRunners, TestHoldRunnersWithoutNamesIsTheWholeMachine | new |
| R5.58 | `apps/controller/internal/poolsize/poolsize_test.go` TestPoolSizeThatFitsIsAccepted, TestMemoryBudgetRefusalNamesNearestSize, TestRatioRefusalSaysTheNeed, TestShrinkNeedsExplicitConfirm; `apps/controller/internal/machines/pool_size_test.go` TestPoolSizeShrinkNeedsItsOwnConfirm, TestAnotherChangeDoesNotShrinkThePool; `apps/controller/internal/api/machines_pool_size_test.go` TestPoolSizeThroughTheAPI; `apps/controller/internal/load/sizing_test.go` TestSizingReadIsMedianOfFiveSamplesOneSecondApart; `apps/controller/internal/runners/jit_test.go` TestJitRunnerCarriesPoolSize; `apps/controller/internal/backend/container/stage_test.go` TestPoolSizeBecomesPoolLimits | built; `apps/controller/internal/machines` PoolSizeCheck is covered by `apps/controller/internal/api/machines_pool_size_test.go` TestPoolSizeCheckDryRun and the console by `apps/controller-console/src/screens/machines/Machines.test.tsx` (Machine detail, the pool size; OPS47 preselect) and `e2e/tests/web-console/ux-action-bar.spec.ts` (the bar stays at the foot on every page that has one) `apps/controller/internal/poolsize/poolsize_test.go` TestRecommendHalfAndThreeQuarters, TestRecommendKeepsTheFloors, TestCheckFillsRecommendedSizes and `apps/controller/internal/api/machines_pool_size_test.go` (recommended sizes). Port of `test_dl176_pool_resize.py` in the checks above |
| R5.59 | `apps/controller/internal/agent/runner_link_test.go` TestMachineReportArrivesAfterHello; `apps/controller/cmd/crsp/remote_wiring_test.go` TestReportSourcesReadTheAgentReport, TestKVMReportedChecksRunOnTheReport | new |
| R5.60 | planned: apps/controller/internal/agent/diskfloor_test.go TestNoNewRunnerUnderTheFloor, TestHoldEndsWithMargin, TestUnreadableDiskNeverHolds (CRSP83) |
| R5.61 | `apps/controller/internal/machines/policy_test.go` TestPolicyDefaults, TestModeTransitions, TestPauseFromTheTray, TestPolicyReachesTheAgent; `apps/controller/internal/agent/policy_test.go` TestAutomaticAcceptsOnMains, TestAlwaysIgnoresBattery, TestPausedTakesNoNewJobAndFinishesRunning, TestTimedPauseEndsAndUntilResumedDoesNot, TestTrayPauseHoldsInAlways; `apps/controller/internal/api/machines_policy_test.go` TestMachinePolicyThroughTheAPI; `apps/controller-console/src/screens/machines/MachinePolicy.test.tsx` | new |
| R5.62 | `apps/controller/internal/machines/policy_test.go` TestAcceptingReportSetsMachineStatus; `apps/controller/internal/machines/taking_test.go` TestComputeAvailability, TestViewTakingFollowsStopAndResume; `apps/controller/internal/agent/policy_test.go` TestAcceptingReportAndCPUCapOverTheLink, TestOverBudgetReportsBudget, TestDrainedMachineReportsPaused; `apps/controller/internal/api/machines_policy_test.go` TestMachineStatusShowsTheAgentsReport; `apps/controller/internal/scheduler/accepting_test.go` | new |
| R5.63 | `apps/controller/internal/power/power_test.go` TestLinuxSupplies, TestPmset, TestSystemPowerStatus; `apps/controller/internal/agent/policy_test.go` TestAutomaticPausesOnBatteryAndNeverCutsARunningJob, TestBatteryPauseSwitchOff | new |
| R5.64 | `apps/controller/internal/cpucap/cpucap_test.go` TestCPUMax, TestApplyCgroupsWritesCPUMaxOfEachRunnerService, TestApplyCgroupsWithoutCgroupV2; `apps/controller/internal/cpucap/cap_windows_test.go` (GOOS=windows) TestJobObjectCapReadsBack, TestJobObjectAssignsAProcessTree; `apps/controller/internal/machines/policy_test.go` TestCPUCapValues; `apps/controller/internal/agent/policy_test.go` TestAcceptingReportAndCPUCapOverTheLink; `apps/controller/internal/machines/policy_test.go` TestCPUCapStateFollowsTheChosenPct; `apps/controller-console/src/screens/machines/MachinePolicy.test.tsx` the CPU cap state follows the chosen value | new |
| R5.65 | `apps/controller/internal/joinfile/joinfile_test.go` (names, values, code once, CRLF and LF, shellcheck of the sh, bad values refused); `apps/controller/internal/packages/packages_test.go` (SHA-256 checked, mismatch never served or kept, unlisted name refused); `apps/controller/internal/machines/joinfile_test.go` TestJoinFileCodeWorksOnceAndExpires, TestJoinFileWithdrawsAnOlderCode, TestJoinFileAuditHasNoCode, TestJoinFileRefusals; `apps/controller/internal/api/machines_joinfile_test.go` (admin only, file per system, single use and polling, audit without the code, 501 without packages, package endpoint with SHA-256); `apps/controller/internal/cli/cmd_joinfile_test.go` (owner-only file), `apps/controller/internal/cli/ownerfile_windows_test.go` (reads the DACL back: protected, no Everyone or Users), `apps/controller/internal/cli/ownerfile_unix_test.go`; `apps/controller/internal/joinfile/pin_test.go` (the pin is in every template, the first lines say one-time and delete, the shell file accepts the pinned controller and refuses another certificate and a server certificate not signed by the pin) | built (CRSP122, CRSP133) |
| R6.1 | apps/controller/internal/machines/tls_test.go | planned |
| R6.2 | apps/controller/internal/machines/secrets_test.go | planned |
| R6.3 | apps/controller/internal/machines/joincode_test.go | planned |
| R6.4 | apps/controller/internal/machines/audit_test.go | planned |
| R6.5 | `apps/controller/cmd/crsp-idle-soak` (soak program, run by `.github/workflows/soak.yml` nightly and on dispatch; 1% of one core and 50 MB over a 60 s window) | built |
| R6.6 | apps/controller/internal/load/sample_bench_test.go | planned (benchmark) |
| R6.7 | apps/controller/internal/machines/stale_test.go | planned |
| R6.8 | apps/controller/internal/machines/load_retention_test.go | planned |
| R6.9 | apps/controller/internal/machines/scale_test.go | planned |
| R6.10 | e2e/tests/machines.spec.ts | planned |
| R5.66 | apps/controller/internal/machines/compact_test.go TestSettingsValidateCompact; apps/controller/internal/api/machines_policy_test.go TestMachineDockerCompactSettingsAndStatus; apps/controller/internal/cli/cmd_machine_settings_test.go; apps/controller-console/src/screens/machines/MachineDockerDisk.test.tsx | built (CRSP136) |
| R5.67 | apps/controller/internal/machines/filerepo_test.go TestFileRepoKeepsMachinesAndKeysAcrossARestart, TestFileRepoRefusesADamagedFile | built (CRSP205) |
| R5.68 | apps/controller/internal/store/controllerstate_test.go TestMachinesSurviveRestart, TestImportMachinesJSON | built (OPS59) |
| R5.69 | apps/controller/cmd/crsp/machines_wiring.go auditedRepo (console audit); apps/controller/internal/store/controllerstate_test.go TestLocalRejoinKeepsMachine (machine.rejoin entry) | built (OPS59) |
| R5.70 | apps/controller/internal/store/controllerstate_test.go TestLocalRejoinKeepsMachine, TestAgentRejoinMatchesHostOSArch; apps/controller/internal/machines/join_test.go TestJoinMakesNamesUnique | built (OPS59) |
| R5.71 | `apps/controller/internal/load/hostuse_test.go` TestHostUseNeedsADayOfSamples, TestHostUseP95IsTheNearestRank, TestHostUseForgetsAfterAWeek, TestHostUseKeepsThePeakOfAStep, TestHostUseSaveRestore, TestParsePSOwnCountsOnlyCrsp, TestHostOwnBytesPerOS (linux, darwin, windows, floor), TestSamplerReportsHostUse, TestRefreshReadsPoolContainersAndOwnUse; `apps/controller/internal/poolsize/poolsize_test.go` TestMeasuredRoomTable, TestRecommendedBasisTable, TestLeavesLessThanHostIsAWarningNotABlock, TestWSLCapIsShown; `apps/controller/internal/api/machines_pool_size_test.go` TestPoolSizeCheckSaysMeasuredOrMeasuring; `apps/controller-console/src/screens/machines/PoolSizeMeasured.test.tsx`; `e2e/tests/web-console/ux-pool-size.spec.ts` (DOM layout at 360, 393 and 1300 px) | built (OPS61) |
| R5.72 | `apps/controller/internal/agent/health/other_test.go` TestBeats, TestBeatsLateAnswerIsNotMeasuredAgainstANewerHeartbeat, TestBeatsSkewIsZeroInAnyTimeZone, TestBeatsBusyAgentAndExpiry, TestBootTrackingSleepDriftIsNoRestart, TestWindowsPendingFileRenameAloneIsNoRestart; `apps/controller/internal/machines/offline_test.go` TestHeartbeatAnswerEchoesTheHeartbeat (CRSP420); TestMonitorCollect, TestMonitorBudgetAndSlowOffPath; `apps/controller/internal/agent/health/linux_test.go` TestLinuxUnknownIsNotZero | built (OPS83) |
| R5.73 | `apps/controller/internal/agent/health/linux_test.go` TestLinuxBootSwapLoad, TestLinuxOOMTargets, TestLinuxThermalThrottle, TestLinuxCPUTimes; `apps/controller/internal/agent/health/other_test.go` TestWindowsBootSwapOOM, TestDarwin, TestBootTracking, TestBeats, TestMonitorGitHubDownAndOOMDelta | built (OPS83) |
| R5.74 | `apps/controller/internal/agent/health/linux_test.go` TestLinuxUpdatesDebian, TestLinuxUpdatesRHEL, TestLinuxPower; `apps/controller/internal/agent/health/other_test.go` TestParseWindowsUpdates, TestHourInRange, TestWindowsPower, TestWindowsWSLVersion, TestDarwinUpdatesAndPower, TestParseDockerDF | built (OPS83) |
| R5.75 | `apps/controller/internal/machinehealth/service_test.go` TestIngestAndDaysUntilFull, TestTrendNeedsData; `apps/controller/internal/store/jobstats_test.go` TestMachineHealthRowsAndDiskSamples | built (OPS83) |
| R5.76 | `apps/controller/internal/machinehealth/service_test.go` TestRestartMayHitJobs | built (OPS83) |
| R5.77 | `apps/controller/internal/machinehealth/service_test.go` TestOutOfDate, TestOOMStateAndVersions | built (OPS83) |
| R5.78 | `apps/controller/internal/store/jobstats_test.go` TestJobStatsCountsAveragesAndFailures, TestJobStatsAveragesRunnerAndEmpty, TestJobStatsBusyClipsToWindow, TestJobStatsUseTheIndexes; `apps/controller/internal/machinehealth/service_test.go` TestJobStatsWindowsAndRates | built (OPS83) |
| R5.79 | `apps/controller/internal/api/handlers_machinehealth_test.go` TestMachineHealthRoute, TestJobStatsRoutes, TestHealthThresholdsRoutes, TestHealthRoutesOffAnswer501 | built (OPS83) |
| R5.80 | `apps/controller/internal/machines/disk_floor_test.go` TestDiskFloorIsUnsetByDefault, TestDiskFloorRange, TestDiskFloorReachesTheAgent, TestDiskFloorOffInConfigRefusesTheConsole; `apps/controller/internal/machines/settings_survive_test.go` TestUserSettingsNeverRevertAfterReconnectOrSync; `apps/controller/internal/agent/disk_floor_test.go` TestConsoleFloorAppliesLive, TestFloorOverTheWire; `apps/controller/internal/api/machines_disk_floor_test.go` TestMachineDiskFloorThroughTheAPI; `apps/controller-console/src/screens/machines/MachineDiskFloor.test.tsx` |
| R5.81 | `apps/controller/internal/machines/drain_test.go` TestRestartServiceWaitsForJobsAsksTheAgentAndEndsOnReconnect, TestRestartServiceRefusesTheControllerAndAnOfflineMachine; `apps/controller/internal/agent/follow_test.go` TestAgentRestartsItsServiceWhenTheControllerAsks, TestAgentSaysItCannotRestart; `apps/controller/internal/api/machines_api_test.go` TestGateMaxWaitSavesWithinTheCapAndRestartRefusesOffline; `apps/controller-console/src/screens/machines/MachineRestart.test.tsx`; `e2e/tests/web-console/machine-restart-gate.spec.ts` | built (CRSP235) |
| R5.82 | `apps/controller/internal/machines/settings_test.go` TestGateMaxWaitIsSavedWithinTheHoldCap; `apps/controller-console/src/screens/machines/Machines.test.tsx` (Gate maximum wait cases); `e2e/tests/web-console/machine-restart-gate.spec.ts` | built (CRSP235) |
| R5.83 | `apps/controller/internal/machinehealth/uptime_test.go` TestObserveWritesOnlyChanges, TestObserveAfterControllerRestartClosesTheGap, TestPresenceKeepsTheRowInForceAndPrunes; `apps/controller/internal/machines/presence_test.go` TestPresenceObserverSeesOnlineOfflineAndReason | built (CRSP263) |
| R5.84 | `apps/controller/internal/machinehealth/uptime_test.go` TestComputeUptimeWindowsAndPeriods, TestComputeUptimeNothingWatchedAndOngoing | built (CRSP263) |
| R5.85 | `apps/controller/internal/machinehealth/uptime_test.go` TestComputeUptimeWindowsAndPeriods | built (CRSP263) |
| R5.86 | `apps/controller/internal/api/handlers_machineuptime_test.go` TestMachineUptimeRoute, TestMachineUptimeOffAnswers501; `apps/controller-console/src/screens/machines/MachineUptime.test.tsx` | built (CRSP263) |
| R5.87 | `apps/controller/internal/machines/drain_resend_test.go` TestDrainWithNoAnswerIsSentAgainAndRuns, TestDrainSaysTheMachineDoesNotAnswer, TestReconnectSendsTheOpenDrainAgain, TestControllerMachineRunsWhenIdleWithoutTheAgent, TestControllerMachineAndAgentAnswerRunOnce, TestLocalHoldIsOnlyForTheControllerMachine; `apps/controller/internal/agent/drain_report_test.go` TestClearDrainKeepsANewerDrain | built (CRSP409) |
| R5.88 | apps/controller/internal/machines/drain_stall_test.go TestDrainWithAStaleJobListStillEnds, TestIdleReportClearsAStaleRunningList, TestResumeAndCancelTellTheFeatureThatWaits | built (CRSP421) |
| R5.89 | apps/controller-console/src/screens/machines/Machines.test.tsx (Wait longer button) | built (CRSP419) |
| R5.90 | apps/controller/internal/machines/thispc_test.go; apps/controller/cmd/crsp/remove_wiring_test.go TestRemoveNeverUninstallsTheControllersOwnMachine; apps/controller/internal/api/thispc_api_test.go; apps/controller-console/src/screens/machines/MachineLeavePool.test.tsx; apps/controller-console/src/screens/machines/AddMachine.test.tsx (Add this PC) | built (CRSP496) |
| R5.91 | `apps/controller/internal/agent/fix_actions_test.go` TestStartEngineLinux, TestStartEngineMacColimaAndApp, TestStartEngineWindowsServiceAndDesktop, TestCleanDiskEveryOS, TestPeerReconnectWakeThenRestart, TestPeerReconnectWithoutApprovedPathReportsAndFallsBack, TestNetworkFactsPerOS; `apps/controller/internal/agentlink/fixes_test.go` TestFixActionsRoundTrip, TestFixOldAgentGetsNothing; `apps/controller/internal/machines/factchange_test.go` TestNetworkFactsStoredButNoAuditRow | built (CRSP609) |
| R5.94 | `apps/controller/internal/machines/audit_test.go` TestEveryChangeIsAudited; `apps/controller/internal/cli/cmd_pause_test.go` TestMachinePauseIsDrainAndListsPaused, TestControllerMachineIsNeverPausedOrRemoved, TestMachineRemoveWaitsAndNamesJobs |
| R5.95 | `apps/controller/internal/backend/container/poolwatch_test.go` TestParseStatsReadsCPUAndMemory, TestParseBytesUnits, TestWatchReadsRealCPUAndMemoryWithoutLogs, TestSpinIsReportedAfterTheTimeWithNoJob, TestSpinIsNotReportedWhenAJobRunsOrCPUDrops, TestSpinLimitsComeFromTheWatchConfig, TestAnExitedPoolIsStartedAgainAndRecorded, TestAnExitJustNowIsLeftAloneForASwap, TestAPoolTheSwapWorksOnIsNotStarted, TestRestartBacksOffAndStopsAtTheCap, TestTriesStartAgainOnlyAfterTheContainerStaysUp, TestAutoStartCanBeTurnedOff, TestAnEngineThatDoesNotAnswerIsNotReadAsZero, TestDefaultPoolCPUsIsSixtyPercentAndConfigurable, TestTheShippedConfigCapsAPoolContainerAndAPoolSizeReplacesIt; `apps/controller/internal/agent/health/pooluse_test.go` TestReportCarriesPoolUseFromTheWatch, TestReportSaysWhyThereIsNoPoolUse; `apps/controller/internal/api/handlers_machinehealth_test.go` TestMachineHealthRouteCarriesPoolUse, TestMachineHealthRouteSaysWhyPoolUseIsMissing; `apps/controller/internal/machinehealth/autostart_test.go` TestEachAutoStartIsAuditedOnceInOrder, TestAnAuditFailureIsTriedAgainWithTheNextReport, TestAutoStartsOfOneMachineDoNotHideAnothers; `apps/controller/cmd/crsp/pool_watch_wiring_test.go` TestPoolUseProtoCarriesUseAndAutoStarts, TestPoolUseProtoSaysWhenTheEngineWasNotRead; `apps/controller/cmd/crsp/health_wiring_test.go` TestAutoStartDetailsAreInPlainWords | built (OPS104) |
| R5.96 | planned (CRSP820): `apps/controller/internal/machines/joincode_test.go` allowed backends after the answer; `apps/controller-console/src/screens/machines/AddMachine.test.tsx` the container question | planned |
| R5.97 | planned (CRSP820): `apps/controller-console/src/screens/crsp/setup/machines/MachinePage.test.tsx` one line per system | planned |
| R5.98 | planned (CRSP820): `apps/controller-console/src/screens/crsp/setup/machines/MachinePage.test.tsx` five tabs, `?tab=`, actions in the header, a Save bar per form tab; DOM layout at 360, 393 and 1300 px | planned |

## 10. Decisions

| ID | Question | Chosen | Date |
|---|---|---|---|
| 0004 | How does an agent reach the controller? | Outbound gRPC over TLS, per-machine key, pinned controller certificate | 2026-11-13 |
| 0003 | How do machines differ in isolation? | Backends behind one interface; detected per machine, allowed by the user | 2026-11-13 |
| 0005 | Which comes first, machines or runners? | Machines first; any LAN computer; ported, never imported, from dev-standards | 2026-11-13 |
| M-1 | What happens when a drain times out? | One drain timeout per machine, default 60 minutes. crsp never stops a job: it keeps waiting and warns (R5.33). Owner decision | 2026-11-14 |
| M-2 | Which backends are allowed by default? | Proposed: persistent runner only; the user turns others on. Waiting for the owner | 2026-11-14 |

Open questions for the owner are listed in `docs/work/CRP4-report.md` on this branch.

Open questions from CRSP50 (the conservative choice is built; change it by answering):

| ID | Question | Built (conservative) | Alternatives |
|---|---|---|---|
| M-3 | Where does the agent find `.wslconfig`? The agent runs as LocalSystem. | The signed-in console user's profile first, then the agent account's own. | Only a path in the agent config; or every profile under `C:\Users`. |
| M-4 | A pool size is set while the machine's memory use is not known yet. | Refused ("not known yet"), so the check never runs blind. | Accept with a warning and check at the next load report. |
| M-5 | The pool memory is above the declared WSL memory (the Docker ceiling). | Refused; the pool cannot be given more than WSL gives. | Warn only. |
| M-6 | Does clearing the pool size (back to "not set") count as a shrink? | Yes, it needs `confirm_shrink`. | No, clearing is free. |
| M-7 | Guest memory of runners (R5.54) in the room. | Counted as 0 until the container backend reports it. | Estimate from the declared per-runner cap. |
| M-8 | How long is a machine report fresh? (CRSP63) | Kept until the machine goes offline or a new one comes; an offline machine is left out of the checks. | Expire a report after 30 minutes and skip the check. |
| M-10 | Can the console clear the pool size back to "not set"? (CRSP70) | No: the form takes a size of at least 4 GiB and 2 CPUs. The API still clears it with `confirm_shrink` (M-6). | A Clear button on the form that counts as a shrink and needs the same tick. |
| M-11 | The size is changed by someone else while the form is at Review. (CRSP70) | The save reads the check again; when the current size differs from the one reviewed, the wizard ends at Done as stopped and saves nothing. | Save anyway; or lock the form for one editor. |
| M-9 | `.wslconfig` has the file but no `nestedVirtualization` line. (CRSP63) | Reported as off, so `kvm.wslconfig` fails and says to add the line, though WSL2 may default to on. | Report not known and skip. |

Open questions from CRSP75 (the conservative choice is built; change it by answering):

| ID | Question | Built (conservative) | Alternatives |
|---|---|---|---|
| M-12 | Does a pause from the tray hold in `Always` mode? | Yes. `Always` ignores the battery only; an explicit pause is the user's word. | The pause applies in `Automatic` only, so the tray's Pause does nothing in `Always`. |
| M-13 | Does the controller gate hold on the `budget` reason? | No. The gate checks the live load itself; a report up to 15 seconds old would hold a job that fits now. `budget` is shown, not held. | Hold on the reported reason too. |
| M-14 | What does a drained or draining machine report? | `Accepting` false with `paused`, since the four reasons are fixed. | Add a fifth reason `draining`. |
| M-15 | Should an agent that still holds an older settings file (no mode) pause on battery? | No: with no field the battery pause is off, so an old cache never pauses a desktop by surprise. A new machine starts with it on. | Treat a missing field as on. |
| M-16 | Where does the Linux CPU cap apply when the agent is not root? | The write is tried and reported as `failed` with the reason; the console shows it. | Set `CPUQuota=` in the runner unit when crsp writes it, so systemd owns the cap. |

## 11. Not built yet

Everything not named as built at the top is NOT YET IMPLEMENTED. The seams that will change:

- `packages/contract/proto/agent/v1/agent.proto`: `Register` becomes `Join`; session messages grow (section 7).
- `apps/controller/internal/store/migrations`: new tables for machines, keys, join codes, settings and load.
- `packages/contract/openapi.yaml`: machine endpoints for the console and CLI.
- `apps/controller/cmd/crsp/main.go`: the `agent` mode and the `machines` subcommands.
- `apps/controller/internal/config/config.go`: the agent link port (8461) and the controller address for the agent.
- Pool defaults (R5.22a, CRSP37): built for a machine that joins. Not built: applying a changed pool default to machines that already joined. That would restart runners, so it has to name the jobs it waits for (UX-62) through the drain of R5.30.

## 12. Code map

Source: packages/contract/proto/agent/v1/agent.proto
Source: apps/controller/internal/config/config.go
Source: apps/controller/cmd/crsp/main.go

Planned, not yet in the tree: `apps/controller/internal/agent/`, `apps/controller/internal/machines/`, `apps/controller/internal/load/`, `apps/controller-console/src/machines/`.

Built in CRSP75: `apps/controller/internal/power/` (battery), `apps/controller/internal/cpucap/` (CPU cap), `apps/controller/internal/machines/policy.go`, `apps/controller/internal/agent/policy.go`, `apps/controller-console/src/screens/machines/MachinePolicy.tsx`.

## Design-system proof

A rule this spec cites is proven by a test that exists. A rule whose guard is still `none yet` (ux-rules.md) is held by the follow guard, which fails when the rule table is malformed or a citation does not resolve.

Proof: UX-123, UX-124, UX-125 `scripts/design/design-system-follow.test.ts` (CRSP820: rules proposed in next-version, guard none yet; the code release adds their tests)
Proof: UX-4, UX-10, UX-16, UX-17, UX-42, UX-51 `e2e/tests/web-console/ux-routes.spec.ts`
Proof: CORE-1, CORE-7, UX-5, UX-6, UX-18, UX-19, UX-22, UX-23, UX-25, UX-26, UX-28, UX-29, UX-30, UX-34, UX-41, UX-52, UX-53, UX-54, UX-56, UX-58, UX-61, UX-62 `scripts/design/design-system-follow.test.ts`
Proof: UX-9 `e2e/tests/web-console/ux-static.spec.ts`
Proof: UX-100 `packages/ui/src/components/ux100-short-row.test.tsx`
Proof: UX-13, UX-38 `scripts/design/wizard-behaviour.test.ts`
Proof: UX-78 `e2e/tests/design-layout.spec.ts`
Proof: UX-71 `scripts/design/action-bar.test.ts`
