---
id: scheduling
title: Scheduling, slots and load budget
apps: [controller, agent, cli, web-console]
topics: [scheduling, machines, runners, github, observability]
status: building
version: 0.1.0
owner: owner
type: reference
code: ["apps/controller/internal/scheduler/**", "apps/controller/internal/timers/**", "apps/controller/internal/api/handlers_timers.go", "apps/controller/internal/github/cancel.go", "apps/controller/internal/store/timers.go", "apps/controller/internal/hooks/**", "apps/controller/internal/api/handlers_jobs.go", "apps/controller/internal/store/schedstore.go", "apps/controller/internal/jobsize/**", "apps/controller/internal/api/handlers_jobsizes.go", "apps/controller/internal/store/jobsizes.go", "apps/controller/internal/scheduler/admit/**", "apps/controller/internal/memcap/**", "apps/controller/internal/runners/sizeclass*.go", "apps/controller/internal/store/schedadmit.go", "apps/controller/internal/api/handlers_runnerclasses.go"]
design_system: [UX-6, UX-14, UX-17, UX-19, UX-29, UX-34, UX-38, UX-41, UX-52, UX-53, UX-58, UX-62, components 15, components 16, components 17, components 19]
last_verified: 2026-12-15
artifact:
generator: luismc-docs 2.6.1
---
# Scheduling, slots and load budget

The top half (sections 1 to 4) is for every reader. The bottom half (5 to 12) is for engineers.

The M1 slot queue, load gate and job hooks are built (CRSP21); a requirement marked Built has a test in section 9. Later milestones are built in part (placement, the warm pool, size labels, job classes and sizes, leases, job timers; see the change notes). A requirement not marked Built is NOT YET IMPLEMENTED. Each requirement names its milestone (M1, M2 or M3) and the dev-standards file it is ported from.

## 1. In one paragraph

Each machine in the pool has one queue for every job that wants to run there, whatever runner or repository it comes from. The machine has a fixed number of job slots and a load budget (by default at or below 85% memory and 60% CPU in total). When a job starts, a hook holds it until three things are true: it is first in line, a slot is free, and the machine is under its budget. When the job ends, a second hook frees the slot. Slots and queue tickets left behind by dead jobs, lost machines or cancelled runs are found and freed. With more machines, the controller places each job on a machine by label, then free capacity, then warm caches. Repositories share the pool fairly, with a priority and a parallel limit each.

## 2. Why

**Problem.** Several runners on one computer, from several repositories, start jobs at the same time. Without one queue they overload the machine: memory runs out, builds fail, and the owner's own work freezes. The dev-standards pool solved this on one Windows PC with lock files, queue tickets and two runner hooks. This product ports that logic to its controller and agents, and extends it to many machines.

**Users.**

- The owner of the machines: wants CI to use the machines without taking them over.
- Repository admins: want their jobs to start soon and in a fair order.
- Viewers: want to see why a job waits.

**Goals.**

- One queue and one slot count per machine, across all runners and repositories.
- A job never starts while the machine is over its budget, unless the wait times out and the machine is set to let it run.
- A slot is never lost: every slot held by a job that is gone is freed and logged.
- The order of service is clear and can be shown.
- Measurement never blocks CI: when the machine cannot be measured, the job goes.

**Non-goals.**

- Killing, suspending or slowing any process. The scheduler only holds new jobs (learning 13).
- Managing GitHub-hosted runners.
- Sizing container or VM caps. That is the machines and runners specs; this spec only reads the same measurements.
- The dev-standards ci-wait marker and its cloud fallback (exit 3, "claim lost"). This product has no cloud fallback. See D5.
- The dev-standards load guard for Claude Code tool calls (`load_guard.py` `classify`, the local heavy limit). Only its rules are ported. See D6.

## 3. How it works

```mermaid
flowchart TD
  gh[GitHub assigns a job to a runner] --> hs[Runner runs the job-started hook]
  hs --> ag[Hook asks the machine's agent]
  ag --> ct[Controller: write a ticket in the machine queue]
  ct --> chk{First in line, slot free, load under budget?}
  chk -- no --> wait[Hold the job; beat the ticket; poll every 15 s]
  wait --> sweep[Free dead holders and old tickets]
  sweep --> chk
  wait -- 30 min passed --> to{on_timeout}
  to -- fail --> fail[Job fails with a clear log line]
  to -- run --> go2[Job runs without a slot]
  chk -- yes --> take[Take the slot, drop the ticket]
  take --> run[Job runs]
  run --> hd[Runner runs the job-completed hook]
  hd --> free[Free the slot, log it, empty the work folder]
  free --> wake[Wake the next waiting job]
```

The steps in words:

1. GitHub gives a job to a persistent runner on a machine.
2. The runner runs its job-started hook. The hook is the product's own binary, called through a small `.ps1` or `.sh` wrapper.
3. The hook asks the agent on the same machine for a slot. The agent asks the controller.
4. The controller writes a queue ticket for the job in that machine's queue.
5. The hook waits until the ticket is first in line, a slot is free and the machine is under its budget. While it waits, it beats the ticket every poll, and the controller frees slots and tickets whose owners are gone.
6. When all three are true, the controller gives the job a slot and removes its ticket. The job runs.
7. If the wait reaches 30 minutes, the job fails with a log line that says what it waited for (or, if the machine is set to `run`, it runs without a slot).
8. When the job ends, the job-completed hook frees the slot, logs the result and empties the job's work folder.
9. Freeing the slot wakes the next waiting job.

Short jobs (smoke tests, cleanup) can use a separate light slot, so they do not wait behind long builds. Heavy jobs (integration or end-to-end tests) can be limited to one at a time with a heavy slot.

With more machines (M3), the controller picks the machine before a runner starts: first the machines whose labels match, then the one with the most free capacity, then the one that ran this repository last.

### How a job gets its size (R5.80 to R5.88)

```mermaid
flowchart TD
  push[A job event brings a new commit] --> scan[Scan: list the commit's files once, read workflows and test configs]
  scan --> guess[Guess per job: tests x projects / shards, workers, services]
  guess --> keep[Keep the guess; a test count that moved more than 2x resets to it]
  job[Job asks for a slot] --> ov{Console override?}
  ov -- yes --> use[Weight of the class]
  ov -- no --> fo{.crsp.yml override?}
  fo -- yes --> use
  fo -- no --> me{Measured, 5 runs or more?}
  me -- yes --> use2[Measured weight]
  me -- no --> sc{Scan guess?}
  sc -- yes --> use3[Guessed weight]
  sc -- no --> nm{Name class?}
  nm -- yes --> use4[Class weight, R5.69]
  nm -- no --> d[1 CPU, 1 memory unit]
```

## 4. Screens and states

This feature has no screen of its own. It feeds the Overview, Machines and Jobs screens (product brief, screens 2, 4 and 6). The screens follow design system v1; rules are cited, not repeated here.

- **Overview.** Per machine: slots in use out of the total, CPUs and GB in use against the CI budget (CRSP820, R5.113; the percent load bars go with D103), and the number of jobs waiting. The overview only shows and links (UX-52). Bars have a text equivalent (UX-17, UX-41; components 16).
- **Machines, detail.** A slots list: each slot with its state, the repository, run, job, runner and age (components 15). A stale slot is marked in words, not only by colour (UX-58; components 17). The queue below it lists each ticket with its repository, job, priority and wait time. Ages keep ageing while the page is open (UX-53).
- **Jobs, queue tab.** Every waiting job, with the reason it waits in one line (the one wait reason of R5.115, for example *No room now: all job slots are busy; 2 jobs ahead.*). A wait names what it waits for (UX-29, UX-38). Waiting shows as `◷ waiting` (UX-58).
- **Free a slot by hand** (admin). The question card names the job that holds the slot and asks for a yes (UX-62).

States:

| State | What the user sees |
|---|---|
| Empty | "No jobs wait. 2 of 2 slots free." with a link to the machine (UX-6; components 19) |
| Busy | Slots in use, waiting jobs with their reasons, load bars |
| Budget in use | CPUs and GB in use against the CI budget, in words (*6 of 9 CPUs, 10 of 12 GB*; CRSP820, the percent budget is removed by D103) |
| Measuring | *Measuring this machine: CPU is not shared until 24 h of measurements.* as a Note (UX-26; R5.113, CRSP820) |
| Agent offline | The machine shows offline; its slots show the holders as last known, with "agent offline since 14:05" |
| Error | Could not load names what, why and what next (UX-28) |

Running state comes from one source, the controller's slot and queue tables, streamed to the console (UX-19, UX-34).

## 5. Functional requirements

Milestones: **M1** is one machine with persistent runners (slot queue and load gate). **M2** is ephemeral JIT runners. **M3** is many machines (placement). A requirement marked Built is built; one without that mark is NOT YET IMPLEMENTED.

Source paths are in github.com/luis-mc/dev-standards, under `claude/plugins/delivery/scripts/` unless a longer path is given.

### 5.1 Machine settings

**R5.1** — Each machine has one scheduling setting set, with these defaults: load budget memory 85% and CPU 60%; job slots 2; light slots 1; heavy slots 1 (0 means no heavy limit); slot maximum age 120 minutes; gate maximum wait 2 minutes (never more than 2, R5.75; OPS81 lowered it from 10); gate poll 15 seconds; on timeout `fail`; light jobs `smoke`, `prune`, `prune-*`, `cleanup`, `remove-train`, `decide`, `delete-*`, `runners`; heavy jobs none. M1. Built. Source: `machine_slots.py` `DEFAULT_CONFIG`. **Changed by the runner model (CRSP820; D646, D103; Specified by CRSP820, not built yet.)** The load budget in percent (memory 85 %, CPU 60 %) is removed entirely (owner decision D103, 15 Dec): it is neither a setting nor a hidden guard. The machine's limit is its **CI budget in CPUs and GB** (machines R5.58), with the job slots and the CPU overcommit of R5.113; the rest of the setting set stays.

**R5.2** — A bad setting value is dropped and the default stays. A budget percent must be above 0 and at most 100. Slot counts must be whole numbers: job slots at least 1, light and heavy slots at least 0, slot maximum age at least 1. Maximum wait and poll must be 0 or more. On timeout must be `fail` or `run`. A true or false value is never a number. M1. Built. Source: `machine_slots.py` `normalise_config`, `_num`. **Changed by the runner model (CRSP820; D646, D103; Specified by CRSP820, not built yet.)** The percent check goes with the percent budget. The CI budget is checked instead: CPUs a whole number from 1 to the machine's cores, GB in 0.5 steps from 4 to the machine's memory; a bad value is refused with the reason and the old value stays.

**R5.3** — Writing the settings refuses an unknown key and names it. M1. Built as the key check; the settings feature calls it when it writes. Source: `machine_slots.py` `write_machine_config`.

**R5.4** — **Removed (CRSP820; D103).** There is no percent load budget for a repository to lower (R5.1). A repository's share is set by its weight (R5.112).

**R5.5** — Gate settings resolve in this order, first found wins: a hook command-line flag, then the runner's environment (`CRSP_GATE_MAX_WAIT_MIN`, `CRSP_GATE_POLL_SEC`, `CRSP_GATE_ON_TIMEOUT`), then the machine settings, then the defaults. A poll below 0 counts as 0. An unknown on-timeout value counts as `fail`. M1. Built. Source: `runner_load_gate.py` `settings`.

### 5.2 The queue and the order of service

**R5.6** — Each machine has one queue for every job that waits for a slot there, from every runner and every repository. A waiting job holds exactly one ticket. M1. Built. Source: `machine_slots.py` `enqueue`, `queue_list`.

**R5.7** — A job's event class is 0 for a ready (not draft) pull request or a run on the repository's default branch, and 1 for anything else. A draft pull request is class 1. The class is read from the job's event payload. M1. Built. Source: `machine_slots.py` `priority_from_event`.

**R5.8** — The order of service is: higher repository priority first, then lower event class, then fair share (R5.9), then the earlier queued time. Ties on the same nanosecond break by a random suffix fixed at enqueue. The dev-standards order is event class then queued time; the repository priority and fair share are new (see D3). M1. Built. Source: `machine_slots.py` `enqueue` (ticket name `<priority>-<ns>-<random>`).

**R5.9** — Fair share: among tickets with the same repository priority and event class, the ticket whose repository has the fewest jobs running in the pool goes first. M1. Built. Source: none (new; product brief, scheduling). **Changed by the runner model (CRSP820; D93; Specified by CRSP820, not built yet.)** Fair share is round-robin by repository: each repository that has a waiting job gets a turn in each round, and a repository of weight w (R5.112) gets w turns per round. Fair share is the default order of service (R5.111).

**R5.10** — Per-repository parallel limit: a ticket whose repository already runs its maximum parallel jobs in the pool is passed over. Tickets of other repositories behind it may take a free slot. The passed ticket keeps its place. M1. Built. Source: none (new; product brief, repositories and policies).

**R5.10a** — The order of service is a setting (owner decision for M1). An admin sets the order of the four keys (repository priority, event class, fair share, time queued; each once, first decides first), switches fair share on or off, and sets the minutes a job waits before "no runner with the labels" is raised (1 to 60, default 2; observability R5.5), in Settings, Budgets (`getQueueSettings`, `updateQueueSettings`). The default is the order of R5.8. A list that is not each key exactly once is refused with the reason and nothing changes. Each change writes one audit row. M1. Built for the setting and its API (CRSP37). NOT YET IMPLEMENTED: the slot queue and the wait-reason code still use the fixed order of R5.8 and the 2 minutes; they have to read the setting.

**R5.11** — "First in line" means first in the order of service among tickets that are not passed over by R5.10. M1. Built. Source: `runner_load_gate.py` `_ci_wait`.

### 5.3 The job-started gate

**R5.12** — Each persistent runner has a job-started hook (`ACTIONS_RUNNER_HOOK_JOB_STARTED`). The hook takes a ticket and holds the job until the ticket is first in line, a job slot is free, and the machine is under its load budget. It then takes the slot, removes the ticket and exits 0, so the job runs. M1. Built. Source: `runner_load_gate.py` `_ci_wait`, `main`.

**R5.13** — The gate checks in this order: first in line, then a free slot, and measures the load only when both hold. M1. Built. Source: `runner_load_gate.py` `_ci_wait`.

**R5.14** — Taking a slot is atomic. Two jobs never hold the same slot. A job that loses the race for a slot keeps waiting with the reason "lost the race for the slot". M1. Built. Source: `machine_slots.py` `take_slot`, `_create_new`.

**R5.15** — Each slot that is taken gets a new random token. A slot is freed only by a caller that shows the token it holds. A slot that was freed and taken again in between is left with its new holder. M1. Built. Source: `machine_slots.py` `take_slot`, `_remove_if_token`, `free_slot`.

**R5.16** — On every poll, before it checks its own ticket, the gate frees stale slots (R5.31 to R5.33) and logs each one it freed with the slot, the reason and the job that held it. M1. Built. Source: `runner_load_gate.py` `_ci_wait` (`free_stale` loop).

**R5.17** — The gate polls every poll interval (default 15 s). It also wakes at once when a slot on its machine is freed. M1. Built. Source: `runner_load_gate.py` `_ci_wait` (poll); the wake is new.

**R5.18** — While it waits, the gate beats its ticket on every poll. A beat changes only the beat time, never the ticket's place. A beat never makes a ticket that is gone. M1. Built. Source: `machine_slots.py` `beat`.

**R5.19** — If the gate finds its own ticket gone, it writes the ticket again. It keeps the first queued time when that is younger than the slot maximum age, so the job keeps its place; otherwise it queues as new. The log says the ticket was gone and why. M1. Built. Source: `runner_load_gate.py` `_ci_wait`, `_ticket_state`.

**R5.20** — The gate times out when the next poll would pass the maximum wait (default 2 min, never above 2: R5.75). With `fail` it exits 1, so the job fails and can be re-run. With `run` it exits 0 and the job runs without a slot, except a job that waited on a load that cannot be measured: that one always fails, the rule `run` never runs a job unmeasured (R5.22, decision D53). Either way the ticket is removed and the log line names the reasons it waited for and the top processes. M1. Built. Source: `runner_load_gate.py` `_timed_out`, `wait`.

**R5.21** — The gate logs one line when it starts holding, with the reasons and the poll and wait settings. It logs "still holding" only when the reasons change. It logs "slot N taken after S s" when it gets a slot. The reasons are "N ahead in the queue", "no free slot (all N busy)", "memory X% > Y%", "CPU X% > Y%" and "lost the race for the slot". Lines go to the job's "Set up job" step and to the agent log. M1. Built. Source: `runner_load_gate.py` `_ci_wait`, `_got`.

**R5.22** — **Removed (CRSP820; D103).** The gate no longer compares the load with a percent budget, so a load that is not measured yet holds no job. The measured load still feeds the machine's recommendation and basis (machines R5.71): while the basis is `measuring` or `unknown` the CPU allowance is 1.0 (R5.113), which is the safe side.

**R5.23** — When the hook cannot reach its agent, or the agent cannot reach the controller, the gate falls back to a load-only wait on this machine: it polls the load until under budget, with the same maximum wait and on-timeout rule. When it cannot measure either, it still waits and polls (R5.22); it does not exit 0. The on-timeout action is never "run unmeasured": a job that waited on an unmeasured load fails with the reason and can be re-run, even when the rule is `run`. Decision D53 (2026-11-15), different from the old pool on purpose. M1. Built (CRSP76). Source: `runner_load_gate.py` `main` (`OSError` path), `wait` (old, changed). The hook also refuses a fork pull request job on a public repository before the gate runs, unless the policy allows it (github-integration R5.26, CRSP108).

**R5.24** — A light job is a job whose job key or shard matches a light-jobs entry, exactly or as a glob, while light slots are above 0. A light job takes a free light slot at once, with no ticket, when the load is under budget. It never takes a job slot while a light slot is free. When every light slot is busy, it takes a ticket and waits in the normal queue for a job slot. Logs name a light slot `light-N`. Light slots serve the pool runners; there is no runner that takes light jobs only (R5.65, removed). M1. Built. Source: `machine_slots.py` `is_light_job`, `slot_label`; `runner_load_gate.py` `_ci_wait`.

**R5.25** — A heavy job is a job whose job key or shard matches a heavy-jobs entry, exactly or as a glob, while heavy slots are above 0. An entry `owner/repo:pattern` applies to that repository only. Heavy wins over light. M1. Built. Source: `machine_slots.py` `is_heavy_job`.

**R5.26** — A heavy job first takes a heavy slot, holding no job slot and no ticket while it waits. It then goes through the normal queue with the rest of its maximum wait. If it gets no job slot, its heavy slot is freed (outcome `no-ci-slot`); on an error it is freed too (outcome `error`). Normal jobs keep flowing while a heavy job waits. M1. Built. Source: `runner_load_gate.py` `queue_wait`, `_heavy_wait`.

**R5.27** — The scheduler only holds new jobs. It never kills, suspends, signals or lowers the priority of any process. M1. Built. Source: `machine_slots.py` (module doc), `load.py` (module doc), `load_guard.py` (module doc).

### 5.4 The job-completed hook

**R5.28** — Each persistent runner has a job-completed hook (`ACTIONS_RUNNER_HOOK_JOB_COMPLETED`). It finds every slot of every kind held by this job, matched on repository, run id, run attempt (1 when missing) and job key, and frees each with the outcome `ran`. A job that held no slot logs "this job held no slot". M1. Built. Source: `runner_job_done.py` `done`; `machine_slots.py` `find_held`.

**R5.29** — The hook empties the job's work folder (`GITHUB_WORKSPACE`) only when the path lies inside a `_work` folder and is not `_work` itself. The folder itself stays. Entries it cannot remove are counted in the log. A `--keep-work` flag skips this. M1. Built. Source: `runner_job_done.py` `work_folder`, `empty_folder`.

**R5.30** — The job-completed hook always exits 0, even on an error, and logs the error. A hook that fails here would fail a job that already finished. M1. Built. Source: `runner_job_done.py` `main`.

### 5.5 Dead holders, expiry and leftovers

**R5.31** — Every slot and ticket records its holder: the machine, the holder process, and the gate process. The holder process is the runner worker: the hook's parent, skipping a `cmd`, `powershell` or `pwsh` shell between them on Windows. An override environment value may name it. M1. Built. Source: `machine_slots.py` `holder_pid`, `_windows_parent`.

**R5.32** — Superseded by R5.70 (HND11): liveness is no longer judged by process id. Before: a slot whose holder process is gone is freed at once, logged as `stale-freed` with the reason "holder process gone". Liveness is judged by the agent of the holder's machine, not by the machine that runs the sweep. An unknown process id counts as alive. "Access denied" counts as alive. Nothing is freed on a guess. M1 (one machine), M3 (across machines). Built for M1; the M3 part is NOT YET IMPLEMENTED. Source: `machine_slots.py` `pid_alive`, `_holder_gone`, `free_stale`; learning 2.

**R5.33** — Any slot older than the slot maximum age (default 120 min) is freed, logged with the reason "older than N min". A slot whose holder record cannot be read is freed only by age. M1. Built. Source: `machine_slots.py` `free_stale`.

**R5.34** — A ticket is dropped when its gate process is gone, when it is older than the slot maximum age, or when its last beat (or its queued time, if it never beat) is older than the larger of 4 poll intervals and 120 s. The last rule applies to a ticket from any machine and is logged as `ticket-dropped` with the reason "no heartbeat". M1. Built. Source: `machine_slots.py` `queue_list`, `beat_limit_sec`; learning 2.

**R5.35** — The agent reports the jobs that run on its machine on connect and every load interval. The controller renews the lease of the slots of those jobs (R5.70) and frees nothing on a report; a slot of a job that is not listed is freed when its lease ends. M1. Built. Source: none (new; decision 0004 consequences; learning 2).

**R5.36** — Cancelled-job leftovers: when GitHub reports a job as completed (including cancelled), any slot or ticket still held for that job (repository, run id, run attempt, job) is freed with the outcome `completed-on-github` and logged. M1. Built. Source: none (new; learning 2).

**R5.37** — An admin can free stale slots on demand (CLI `crsp slots free-stale`, and the API). The answer lists each freed slot and its reason. Freeing a live slot by hand names the job and asks for a yes first. M1. Built: the handler and the scheduler call. The `crsp slots free-stale` command is the CLI feature's. Source: `machine_slots.py` `main` (`free-stale`).

### 5.6 The slot log

**R5.38** — The controller writes one slot-log row for every slot taken, every slot freed and every ticket dropped. A row holds repository, run id, run attempt, job, shard, runner, queued at, slot at, released at, slot number, slot kind (none for a job slot), and outcome (`ran`, `stale-freed`, `no-ci-slot`, `error`, `ticket-dropped`, `completed-on-github`). M1. Built. Source: `machine_slots.py` `_log_entry`, `take_slot`, `free_slot`, `queue_list`.

**R5.39** — The slot log keeps the last 5000 rows per machine; tests can set a lower keep size, production always keeps 5000. A slot-log write that fails never holds or fails a job. M1. Built. Source: `machine_slots.py` `write_log`, `LOG_MAX_LINES`.

### 5.7 Load measurement

**R5.40** — Memory use is (total − available) / total, in percent. Linux reads `/proc/meminfo` (`MemAvailable`, else `MemFree` + `Buffers` + `Cached`). Windows reads `GlobalMemoryStatusEx`. macOS reads `vm_stat` (free, inactive and speculative pages count as available) and `hw.memsize`. M1. Built. Source: `load.py` `parse_meminfo`, `_windows_memory`, `parse_vm_stat`.

**R5.41** — CPU use is the change in raw busy and total counters since the previous sample. Linux reads the first `cpu` line of `/proc/stat` (idle and iowait count as idle). Windows reads `GetSystemTimes` (kernel time includes idle). macOS reads the last line of `top -l 2`. A measurement never sleeps. With no previous sample younger than 10 minutes, CPU is the 1-minute load average per core, capped at 100%. With neither, CPU is unknown and memory decides. M1. Built. Source: `load.py` `parse_proc_stat`, `cpu_between`, `_windows_times`, `parse_top_cpu`, `measure_now`, `_loadavg_cpu`.

**R5.42** — A sample younger than 10 s is reused, so a burst of hooks costs one measurement. The CPU figure is the mean of the known CPU values of up to 3 samples from the last 30 s; unknown CPU counts as 0. Memory is the latest sample. A cache that cannot be read or written is ignored. M1. Built. Source: `load.py` `sample`, `_own_sample`, `_smooth`, `CACHE_TTL`, `HISTORY_WINDOW`, `HISTORY_MAX`.

**R5.43** — The agent publishes its machine's load every 15 s. A reader inside a VM or container uses the published figure when it is at most 60 s old, and its own figure otherwise, marking the source as `file`, `own` or `stale`. M1. Built. Source: `load.py` `write_host_load`, `read_host_load`, `_combine`; `machine_slots.py` `HOST_LOAD_MAX_AGE`.

**R5.44** — Inside a container, the sampler also reads cgroup v2 (the same read as machines R5.19, built in `apps/controller/internal/load`; a one-shot hook reader in a container uses the agent's published figure, R5.43): memory is `memory.current` over `memory.max` (none when uncapped), CPU is the `usage_usec` change over the CPUs in `cpu.max` (or all CPUs), capped at 100%. The gate decides on the worse of the host and the container. M1. Built in the agent's sampler (`apps/controller/internal/load`); the one-shot hook reader in `apps/controller/internal/scheduler/load` has no cgroup read of its own. Source: `load.py` `measure_container`, `parse_cpu_stat`, `parse_cpu_max`, `_combine`.

**R5.45** — **Removed (CRSP820; D103).** No percent budget, so no machine is "over budget" by load (R5.1). A wait for room names CPUs and GB of the CI budget (R5.90, R5.115).

**R5.46** — Hold and timeout lines name the top 5 processes by CPU and by memory, names only. A failure to list processes never fails anything. M1. Built. Source: `load.py` `top_processes`, `parse_ps`, `parse_powershell_csv`; `load_guard.py` `running_heavy_text`.

**R5.47** — On Windows with WSL2, the memory held by the WSL VM is the larger of its working set and its private bytes, and never less than what its containers use. Docker is read through the Windows `docker` CLI first, then `wsl docker`. Memory used for sizing is the median of 5 samples taken 1 s apart; a fresh published load figure wins when it is larger. This read is shared with the machines spec. M2. Built (CRSP50): the VM and Docker read live in `apps/controller/internal/load` (machines R5.17, R5.18: `WSLVMParts`, `WSLVM`, `DockerRun`, `ContainerUse`), and `load.SizingRead` takes the median of 5 samples 1 s apart, takes the VM out of the host figure, and lets a published figure no older than 60 s win when it is larger. The scheduler gate keeps its own reader (R5.42). Source: `delivery_runner_pool.py` `wsl_vm_parts`, `wsl_vm_gib`, `docker_run`, `container_gib`, `detect_host`, `median`.

### 5.8 Placement across machines

**R5.48** — A job can run only on a machine that is active (not drained), online, outside a maintenance window, has a backend allowed for the job's OS, and carries every label the job asks for. When no machine fits, the job waits and the console says which label or rule no machine meets. M3. NOT YET IMPLEMENTED for the fit rules. Source: none (new; product brief, scheduling; decision 0003).

*Built early by CRSP76 (decision D51): why a job waits.* The console shows every queued or held job with the first blocking reason, in words. The reasons are the gate's own `WaitReason` values, mapped by `scheduler.WaitWords`: no machine for this OS or labels (`no_runner_with_labels`); machine drained (`machine_drained`); over the memory or CPU budget, with the numbers (`load_over_budget`, "memory 91% > 85%"); no free slot, with how many are ahead (`free_slot`, "2 ahead in the queue"); the repository's parallel limit; and load not measured yet (`load_not_measured`, R5.22). The reasons "machine paused" and "on battery" join when machine status carries `PauseReason` (CRSP75); until then they are not listed. The console's count *No runner fits* counts only `no_runner_with_labels`; a `machine_drained` job is marked *Needs you* and says *Machine not taking jobs*, but is not in the count (CRSP555). The words come from one place: `getOverview` returns `waiting`, one row per queued job with `reason` and `words`, and the web console reads that list (web-console R5.20, UX-34, UX-19). The rule that raises `no_runner_with_labels` only after a job has waited 2 minutes (observability R5.5, CRSP271) is `scheduler.NoRunnerWithLabels`; it is not called by the gate yet.

**R5.49** — Among fitting machines, the controller picks the one with the most free job slots; on a tie, the one with the most room under its budget (the smaller of memory room and CPU room); on a tie, the one that ran a job of this repository most recently (warm caches). M3. NOT YET IMPLEMENTED. Source: none (new; product brief, scheduling). **Changed by the runner model (CRSP820; D104; Specified by CRSP820, not built yet.)** Placement is **best fit** (owner decision D104, 15 Dec): among the machines that can run the job now, the controller picks the one with the fewest CPUs and GB of its CI budget left after the job (compared by the smaller of the two shares left, then CPUs); on a tie, the machine that has the job's image warm (pulled, or a warm VM of R5.66); on a tie, the machine used least recently. Most free slots is no longer a rule. Best fit keeps the room of a larger machine for a Large job.

**R5.50** — For an ephemeral runner, the controller takes the slot on the chosen machine when it places the job, in the same transaction that records the placement and enqueues the start-runner work for that machine's agent. The slot is freed when GitHub reports the job completed or the runner is gone. M2 (one machine), M3 (many). Built for one machine (CRSP50): `Engine.Place` takes a ci slot, writes its slot-log row and the `start_runner` row of `job_queue` in one transaction (no free slot: nothing is recorded; the same job twice is one placement), and a slot is freed by `CompletedOnGitHub` or `RunnerGone` (a `wake_gates` row in the same transaction). NOT YET IMPLEMENTED: the caller that picks the machine (R5.48, R5.49, M3) and the agent handling the `start_runner` work. Source: none (new; decision 0002).

### 5.9 Demand and the job queue table

**R5.51** — The first demand signal is the runner scale-set API: per scale set, `TotalAssignedJobs` from the long-poll message session, read through `github.com/actions/scaleset`, as the github-integration spec sets out. The controller wants that many runners for the scale set, minus the runners already busy or starting. M2. NOT YET IMPLEMENTED. Source: none (decision 0002).

**R5.52** — Fallbacks, in order: the `workflow_job` webhook (`queued`, `in_progress`, `completed`), then polling the REST API. In M1 they feed the queue view and the leftover sweep (R5.36). M1 (webhook and poll), M2 (as demand for JIT runners). NOT YET IMPLEMENTED. Source: none (decision 0002).

**R5.53** — The same job reported twice (webhook and poll, or a retried webhook) makes one job record, keyed by GitHub's job id. M1. NOT YET IMPLEMENTED. Source: none (new).

**R5.54** — Every state change that needs follow-up work inserts its row in the `job_queue` table in the same SQLite transaction as the change. This covers: a job queued (place it), a slot freed (wake waiting gates), a job completed (sweep its leftovers), an agent reconnected (reconcile holders). No outbox is used. M1. Built for a slot freed (a `wake_gates` row in the same transaction); the other follow-up rows belong to the intake and agent-link features and are NOT YET IMPLEMENTED. Source: none (stack profile, section 11; decision 0001).

### 5.10 Maintenance windows

**R5.55** — A machine can have maintenance windows: days and a start and end time in the machine's time zone. In a window, the machine takes no new job. Running jobs finish. M3. NOT YET IMPLEMENTED. Source: none (new; product brief, machines).

**R5.56** — DROPPED (OPS51, owner decision 20 Nov: "Drop the concept"). A machine has no quiet hours. The number stays so that no other requirement moves. The wait reason `quiet_hours` and the hold word "this machine is in quiet hours" are gone.

**R5.57** — When a window starts, no running job is stopped. If slots in use exceed the new count, no new job starts until the count drops below it. M3. NOT YET IMPLEMENTED. Source: none (learning 1).

### 5.11 Status and hook install

**R5.58** — Status per machine: each slot of each kind with free or held, and for a held slot the repository, run id, job, shard, runner, holder process, age in seconds and a stale flag; and each ticket with repository, run id, job, shard, priority and wait in seconds. Light and heavy slots are listed after job slots. With no light slots, no light line is shown. The API, the CLI (`crsp slots`, also `--json`) and the console read the same status. M1. Built: the scheduler status and the API. The CLI and console read it in their own features. Source: `machine_slots.py` `status`, `_status_kind`.

**R5.59** — The hooks are set in each persistent runner's `.env` file as its first lines. On Windows the hooks are `.ps1` files, never `.cmd`. A hook calls the product binary by its full path, installed for all users, never one in a user profile. The wrapper passes its arguments through and returns the binary's exit code. M1. Built: the wrappers and the `.env` lines. The runners feature writes them at install. Source: `runner_load_gate.ps1`, `runner_load_gate.sh`, `runner_job_done.ps1`, `runner_job_done.sh`; learning 4.

**R5.60** — **Disk guard.** Before the gate asks for a slot, it reads the free space of the volume of the runner's tool cache (`CI_TOOLS_DIR`, else the job's workspace). Under 10% free (`CRSP_DISK_MIN_FREE_PCT`, default 10) it holds the job without a ticket or slot, logs `disk guard: holding the job` with the free share, and polls like the gate. It goes on to the queue when 12% is free. The hold counts against the maximum wait; at the limit the job fails and can be re-run, whatever the on-timeout rule says. A disk that cannot be read never holds a job (R6.6). M1. Built (CRSP21). Source: new (caches R5.38, dev-standards lesson 1).

**R5.61** — **A hook that does not reach crsp is shown, not silent.** When the hook cannot find crsp, cannot start it, or crsp cannot reach its agent, the gate does not exit 0 on its own: it waits on this machine's load, and when the load cannot be measured either it holds (R5.22, R5.23, decision D53; a broken install must not run jobs unchecked). The job that waits gets the warning, and three things say so. (1) The job gets `::warning title=crsp::...` on a line of its own, in the `.ps1` hook, the `.sh` hook and `crsp hook` alike (runners R5.39); a line after the log time stamp would not count, so the annotation is never stamped. (2) `crsp hook` records the problem in `crsp-hook-problem.txt` in the hook folder (`CRSP_HOOK_DIR`) and clears it when the agent answers again. (3) When a job-completed hook arrives for a job that holds no slot or ticket on that machine, the job-started hook did not reach the gate (or the gate let the job go on its on-timeout rule), and the engine raises the alert `hook.job_started_missing` with the machine, repository, run, job and runner, and logs a warning. The job-completed hook still returns 0 (R5.30). Built.

**R5.62** — **A hook never asks for a login and never waits on the agent without a limit.** (Lesson 17 of the old pool.) A hook does only local work: it reads the environment, the load, the disk and its own folder, and it talks to the local agent over its socket. It makes no network call of its own and starts no `git`. Anything remote is optional, non-interactive, limited in seconds, and fails open with a log line. Every hook entry point (the `.sh` and `.ps1` wrappers and `crsp hook`, including the probe and a bad flag) sets `GIT_TERMINAL_PROMPT=0` and `GCM_INTERACTIVE=never` before anything else, so nothing it starts can stop for a login. The one call a hook makes, to the agent, has an explicit limit of 5 seconds per call (`hooks.CallTimeout`); the agent forwards to the controller with a shorter limit of 4 seconds (`hooks.AgentForwardTimeout`), so the hook gets the agent's "not reachable" answer rather than its own timeout. The answer of `hello` is asked once per hook run, so a slow agent costs one limit, not one per step. When the agent or controller is slow or gone, the job does not stop at once (R5.23): a `::warning` annotation on the job, a problem record in the hook folder, the load-only wait with its own limit (a load that cannot be measured holds the job, R5.22), and, for a job that already holds a place in the queue, a cancel of that ticket with the same short limit, so the job does not also hold a slot. The agent then raises `hook.job_started_missing` when the job ends (R5.61). In probe mode the hook prints `crsp hook non-interactive` after `crsp hook ok`, and the doctor warns when it is missing (doctor R5.30). Built (CRSP38).

**R5.63** — **The decision is logged before the slow step.** (Lesson 18.) Every hook and drain step writes what it is about to do before any call that may be slow, so a hang is never silence. The job-started hook logs "checking disk space, then asking the agent (limit 5 s per call)", "asking the agent who this machine is" and "asking the agent for a slot" before each call; the job-completed hook logs "freeing this job's slots" before the release, "emptying <folder>" before the work folder is emptied and "<cache>: checking the quota" before each eviction. A runner drain logs "asking whether the runner is idle", then "waiting for job <job> (<time> so far); nothing is stopped", then "the runner is idle; acting now" before the action, and "the drain timeout passed with job <job> still running; nothing was stopped" at the timeout (`Drain.OnStep`, `Service.OnDrainStep`). Built (CRSP38).

**R5.64** — **An operation waits only for the runners it touches.** (Lesson 21.) A drain, restart or image swap for runner set X counts only the jobs on X. A busy runner of the same repository outside X never holds it. A runner removal asks about its own runner only (runners R5.4); a machine change for a runner set is a drain scoped to its runner names (machines R5.57). A change without runner names is a change of the whole machine. Built (CRSP38).

**R5.65** — **Removed (owner decision D110, 19 Nov 2026: "per-repository light runners do not fit the design").** Light runners, the label `crsp-light`, the policy setting `light_runner` and the job gate's light slot for runners named `crsp-light-` are gone (runners R5.57). The pool is set up first, repositories opt in, and the user never picks a repository for a runner; pool runners serve every repository through hidden registrations (runners R5.88). One runner per repository and OS breaks that model, and on the owner's PC it made failing rows every 10 minutes. **Light slots stay.** They never belonged to the runner: R5.24 gives a light slot to any job whose job key or shard is on the light-jobs list, whatever runner takes it, so a job of a few seconds still does not wait behind a long build. The gate reads no runner name and no runner route. A job on a runner that was once a light runner takes a job slot unless its name is on the light list. The repository variable `RUNS_ON_LIGHT` is migrated, not deleted (github-integration R5.100): workflows that read it keep a valid `runs-on`. Built (OPS49).

**R5.66** (M4, Built CRSP84; the agent side that starts and drains the runners and the stored `warm_runners` field in the API are not built) — **Warm pool.** A machine with spare budget may keep N ready runners per OS (`warm_runners`, default 0, so nothing changes until it is set) or, with a VM backend, N pre-booted VMs. A warm runner is registered, idle and counts against the machine's slots and budget like a running one, so the gate never over-commits. It is used by the next matching job and replaced afterwards. It is released first when a real job needs the slot, when the machine is paused or the free-disk floor holds (machines R5.60). A warm runner older than 15 minutes is replaced so it never runs from a stale image. The console shows warm runners as their own state. Built: `scheduler.PlanWarm` decides what to release and start from the machine's settings, held slots, warm runners, load and hold; a warm runner weighs one slot (as a job of an unknown class, R5.69), is started only when the held weight plus the warm weight plus one fits in both kinds and the load is measured and under budget (hold until measured stays), and is released oldest first when it is stale, when the count drops, when real jobs took its budget, or on a hold. The gate never makes a real job wait for a warm runner: `WithWarm` gives it the warm list and a release call, and it releases the oldest runners the job needs before the slot is taken; the runner a job runs on is that job's own and is not released. `warm_runners` is a key of the scheduling settings (`slots.Normalise`, default 0). Not built: the agent starting and draining the runners, the pre-booted VM variant, the stored setting in the machine API, and the console state. **Changed by the runner model (CRSP820; D94, D110; Specified by CRSP820, not built yet.)** `warm_runners` becomes `min_idle`, a number per system on each machine. Default: 0 for the container backend (a fresh container starts in seconds) and **1 per system per machine for a VM backend** (owner decision D110, 15 Dec). It is set on the machine page Settings tab (web-console R5.201), 0 to the machine's job slots; the stored field is built with it.

**R5.67** (M3, Built CRSP89) — **Size labels.** A repository may use a size variable beside the plain `CRSP_RUNS_ON_<OS>` one, for example `CRSP_RUNS_ON_LINUX_LARGE`. The owner maps each size name to a floor of CPUs and memory in Settings. The controller writes the variable with the labels of the machines that have that much room in their pool size (machines R5.58); a machine too small is left out of the value. A size that no machine can serve is not written and the doctor says so. The sizes follow the generic label rule of runners R5.36. Built: the size names are the size classes of runners R5.71 (small 2/4, medium 4/8, large 8/16, xl 16/32) read from that one table; a Service setting may replace them with the owner's floors (`repos.CheckSizeFloors` refuses a bad name or floor). The variable is `CRSP_RUNS_ON_<OS>_<SIZE>`, written and reconciled like the plain one, and listed in the doctor's runs-on check; a plain `CRSP_RUNS_ON_<OS>` is unchanged and `CRSP_RUNS_ON_*` variables keep working. A machine's room is its pool size, or the CPUs and memory it reported when none is set. A size variable is deleted only when the store lists it as written by the controller, so a variable of the owner's own stays. Versions before CRSP229 wrote the size variables as `RUNS_ON_<OS>_<SIZE>`; the controller deletes such a name it wrote once `CRSP_RUNS_ON_<OS>_<SIZE>` is written (github-integration R5.28). A workflow that reads a size variable that is not set gets a finding that names the reason: an unknown size lists the known ones ("size \"huge\" is not one of small, medium, large, xl"), a size no machine can serve says no machine has that much room (`UnservedSizes` lists them with the floor). The labels of a size are those of the machines with room, as written; a label that a small machine shares with a big one stays in the list. Not built: the owner's floor map in Settings (a hook, `Config.SizeFloors`) and a size label on the runner itself. **Changed by the runner model (CRSP820; D647, D659, D660; Specified by CRSP820, not built yet.)** The sizes are `small`, `medium`, `large` (2/4, 4/8, 8/16); `xl` is gone. A size that no machine of the system can hold is written with the GitHub-hosted label when that size is listed for that system in the repository's `hosted_sizes` (github-integration R5.130, D659); otherwise it is not written and the doctor says so (doctor R5.72).

**R5.67a** (M3, Built CRSP264 in part) — **Free-form size labels.** A job may put `cpu=N` and `ram=N` (or `ram=Ngb`) in its `runs-on`, for example `runs-on: [self-hosted, linux, cpu=4, ram=8]`, beside or instead of a size variable (R5.67). `cpu` is a whole number from 1 to 256; `ram` is GiB from 0.5 to 4096. A key given twice, a value that is not a number or one out of range is refused with the label and the reason (runners R5.36 label check). Built: `apps/controller/internal/sizelabel` reads the labels (text only, the same on Windows, Linux and macOS); `runners.ValidateLabels` accepts a valid size label as a generic label; the container backend lowers the job container's memory and CPU caps to the label and never raises them above the machine's own caps; the ephemeral demand matcher (`demand.MatchSize`, CRSP815) accepts `cpu=N`, `ram=N` and a class name (`small`, `medium`, `large`, `xl`, read from the class table of R5.89) in the job's labels, so a job that asks for a size gets a container; a class name stands for the CPUs and memory of the class, an explicit `cpu` or `ram` wins for its part, and the runner carries those figures as labels so the container caps follow them (the class ceiling and memory cap of R5.90 and R5.95 stay the limit); a bad value, a key given twice or two class names refuse the job with the label and the reason; a size above the room of the machine's pool (its pool size, else the CPUs and memory it reported; a machine with no figure is not checked) starts nothing and the job waits with a line such as "machine build-box has 4 CPUs, the job asks for cpu=16"; `GET /api/v1/size-labels` lists the labels the pool understands, a copy-paste example and the most a job may ask of each active machine (its pool size, else the CPUs and memory it reported). Not built: the scheduler does not yet choose a machine by the label (`sizelabel.Place` and `Fit` exist and are tested but nothing calls them), the console screen for the route, a CLI command, and the cap on the VM and native backends. **Changed by the runner model (CRSP820; D660, D649; Specified by CRSP820, not built yet.)** `cpu=` and `ram=` resolve to the smallest of the three classes that holds them; a request above Large is `too_large` (R5.114), never a class `xl`.

### 5.12 A machine that does not accept (CRSP75)

**R5.68** — **A machine that does not accept holds every new job, with the reason.** The gate asks the machine's acceptance (machines R5.62) before the queue. While the machine is not accepting because it is `paused` or `on_battery` a new job gets the wait reason of the same name, `paused` or `on_battery`, with the line "this machine is paused" or "this machine is on battery". No ticket and no slot is taken, so the job keeps no place in the queue and goes at once when the machine accepts again. A job that already holds its slot is never cut: a retried request for it answers go again. The gate holds, on its own timer and on-timeout rule (R5.20), like any other wait. The reason `budget` is shown on the machine but is not held here: the gate checks the live load itself (R5.13), so a report that is a few seconds old cannot hold a job that fits now. The jobs table names the reason (web-console). A machine the controller has no report for accepts. (M1, built CRSP75)

**R5.69** — **Jobs are admitted by weight, not by count.** (Lesson 5, rule D4.) Every job class carries a declared weight in CPU units and memory units, in one table (`slots.DefaultClasses`: `lint` 1/1, `unit` 1/1, `build` 1/1, `e2e` 2/2, `vm` 2/4). A job belongs to the first class whose names match its job key or shard (exact or glob, as R5.24). The machine's budget is `job_slots` units of each kind. The gate admits a `ci` job only when the weights of the held `ci` slots plus its own fit the budget in both kinds; a free slot number alone is not enough. Light and heavy slots keep their own limits and carry no weight. A job that matches no class weighs one slot (1 CPU, 1 memory), so a pool without classes behaves as before. A weight is never below 1 and never above the whole budget, so a heavy class can still run alone. When the weight is the cause, the wait reason is `free_slot` and its line names the class, its weight and what is free: "job class e2e weighs 2 CPU and 2 memory units; 1 of 3 CPU and 1 of 3 memory units free" (R5.48). The load check follows and is unchanged: a load that cannot be measured still holds the job (R5.22, decision D53, hold until measured stays). The table is built in, not a stored setting; the class of a held slot is found again from its job key and shard, so nothing is added to the slot tables or the agent protocol. M1. Built (HND7). Source: dev-standards-handover lesson 5, rule D4 (new).


**R5.70** — **A slot is held by a lease, not by a process id.** Every slot records its holder id (the gate id that took it) and the end of its lease. A lease lasts the larger of 4 poll intervals and 120 s (the beat limit of R5.34) and is renewed by a heartbeat: a retried gate request or beat from the holder, a renewal naming the holder id and the claim, or the agent's holder report listing the job as running (the report is sent every load interval, 15 s). A renewal changes only a slot that still holds that holder id and claim, so a slot taken again by another job is never extended, and a lease that already ended is reclaimed, not revived. A slot whose lease ended is freed by the sweeper or by the next gate poll and logged as `stale-freed` with the reason "lease expired". No process id is looked at to decide that a holder is gone: the holder process and gate process of R5.31 are recorded for display only, so a reused process id cannot keep or steal a slot, and a holder that crashed on any host frees its slot when its lease ends. A slot row from before leases takes its age limit (R5.33) as its lease end, so the upgrade frees nothing early. M1. Built (HND11). Source: dev-standards handover lesson 4, rule D3.

**R5.71** (built, OPS28; runners R5.91) — **A runner that is not clean takes no new job.** When the last clean-up of a persistent runner failed, the gate holds a job for that runner with the wait reason paused and the text "this runner is not clean yet: <reason>", until the runner is clean again.

**R5.72** (OPS34, owner decision 8) — **Start range of a queued job.** For every queued job the controller computes a start range and shows it with the queue order and the wait reason. The model: each running job frees its slot at its forecast end (observability R5.40); a queued job takes the first free slot in the order of service (R5.8) and holds it for one median run time. The range runs from the lows to the highs of the jobs ahead. A job passed over by R5.10 or held by R5.68 shows the reason and no start range. With no forecast for the jobs ahead the range is "not enough history yet". The range is informative: it never changes the order of service.

**R5.73** (OPS55; runners R5.98; source: the old pool, 21 Nov 02:40, where a machine with 2 slots and 4 runners held a job 767 s in the job-started hook) — **Runners for one repository on a machine never exceed the machine's job slots.** The pool runners of a machine serve every repository, and a repository can also have runners of its own; the most one repository can use on a machine is the pool runners plus its own. That number MUST NOT exceed the machine's job slots: more runners add no parallel jobs, because GitHub offers a job to any idle runner and the extra runner takes it and then holds it in the job-started hook for a slot. Runners R5.94 refuses the plan that would go over; the doctor check `runner.slots` (doctor R5.50) warns about a machine already over. A machine whose slots are not known is not checked. **Changed by the runner model (CRSP820; D89; Specified by CRSP820, not built yet.)** Counts kept runners only; there are no ephemeral ceiling slots (runners R5.92, R5.98).

**R5.74** (OPS55) — **The slot wait is its own phase of the job.** The time from the job's first gate request to the slot it takes is recorded apart from the run time: `queued_at` and `slot_at` of the job record (`job_history.slot_wait_ms`), shown as `slot_wait_seconds` next to `run_seconds` in the Jobs API and the export. It is filled from the gate's grant (`Decision.SlotWait`), so a job that held in the hook shows its hold there and not in the run. No new field was needed. The Jobs page and Insights read it later.

**R5.75** (OPS55; OPS81 lowered the cap from 10 to 2 minutes, owner decision 22 Nov 2026) — **A hold is at most 2 minutes.** The hook's maximum wait is at most `slots.MaxHoldMin` (2 minutes, a constant of its own, no longer a third of the job timeout): a longer setting, flag or environment value is cut to it when the hook reads it (`slots.ResolveGate`), and the machine's `Gate maximum wait` default is 2; the machine page saves 1 or 2 (machines R5.82, CRSP235), and the API refuses a longer value. When the wait ends the machine's on-timeout choice of R5.20 decides (`slots.OnTimeoutRun` lets the job go on without a slot, `fail` exits 1 so the job can be re-run). A job is never left to time out inside the hook. The doctor's guideline for GitHub's `timeout-minutes` is 60 (`slots.JobTimeoutMin`, R5.99). With R5.73 the hold is a safety net for a slot taken by something else, not the normal path.

**R5.76** (OPS58, owner decision 21 Nov: "Watch, hold, warn"; source: 21 Nov 04:30, a PC at 96% memory with jobs already running, over its 85% budget) — **Removed (CRSP820; D103).** No percent budget: the gate never holds a start because of the measured load. Starts are held only by job slots and the CI budget in CPUs and GB (R5.90, R5.113). A running job is still never stopped, paused or killed.

**R5.77** (OPS58) — **Removed (CRSP820; D103).** No load warning: with no percent budget there is nothing to be over (doctor R5.62 is removed with it).

**R5.78** (OPS58) — **Removed (CRSP820; D103).** Removed with R5.77.

**R5.79** (OPS66, owner decisions of 21 Nov 2026 on job sizing; **NOT BUILT YET, specification of a later task**) — **Measured size replaces the scan's guess.** Today a job is admitted by the declared weight of its class (R5.69, `slots.DefaultClasses`) or the size the stack scan guessed. Observability R5.60 to R5.65 now measure the peak CPU and peak memory of every job run and keep a summary per job key (repository, workflow, job key): the p90 of the peaks of its last 30 good runs, `measured` from 5 good runs on, the same 5-run rule as the time forecast (observability R5.41). When this requirement is built, a job key that is `measured` is admitted with its measured size (p90 peak CPU in cores, p90 peak memory in bytes, rounded up to the weight units of R5.69), and a job key that is not measured keeps the class weight or the scan's guess, as today. A run killed for memory or cut short never lowers the size. Nothing in the scheduler reads the measured peaks yet: the gate, the placement and the slot queue are unchanged by OPS66. Source (planned): `apps/controller/internal/jobsize` `Summarise`, read through `store.ResourcesStore.Peaks`.

### 5.13 Job sizes by scan and count (OPS67)

**R5.80** (OPS67, owner decisions of 21 Nov: job sizing, build plan T4; built) — **A job's size comes from a fixed order of sources.** The order is: the console override, the `.crsp.yml` override, the measured size, the scan guess, the name classes of R5.69, then the default of 1 CPU unit and 1 memory unit. The first source that knows the job wins, and the console shows which one it was: Override, Measured, Scan or Default. A measured size counts after `jobsize.MeasuredAfter` (5) runs; the measuring itself is OPS66, this task only reads its table (`job_size_measured`). Built: `jobsize.Resolve`, `jobsize.Service.Views`.

**R5.81** (OPS67; built for Playwright, Vitest and Jest, Go, JVM, .NET, pytest and Rust) — **The scan counts tests and reads each tool's config.** For each stack it counts the test files and the tests (a marker count over at most 120 files per stack, scaled up for the rest) and reads the tool's config: Playwright `workers`, `projects`, `fullyParallel`, `--shard`; Vitest and Jest `maxWorkers`, `pool` options, `--runInBand`; Go `-p` and `-parallel`; pytest `-n` (xdist) and `addopts`; Rust `--test-threads` and nextest `test-threads`; JVM `maxParallelForks`, `forkCount`, `-T`; .NET `maxParallelThreads`, `MaxCpuCount`. A stack is one row of `jobsize.Stacks`, so another stack is a new row, not new code. It also spots the services a job starts: GitHub Actions `services:` images, `docker compose up` (the compose files' images), `testcontainers` in a manifest, SQL Server, Kafka, Elasticsearch and other database images, emulators and simulators, `/dev/kvm` and GPUs. Built.

**R5.82** (OPS67; built) — **The scan reads the workflow files too.** For each job it reads the steps, `strategy.matrix`, `strategy.max-parallel`, `timeout-minutes` and `services:`. An `npm`, `pnpm` or `yarn` script is read through `package.json`. A step such as `run: ./ci.sh` hides what runs: the guess then comes from the job name and the repository's tests and is marked **low confidence** (`confidence: low`); a job with no test tool and no service is not guessed at all. `.crsp.yml` is read in the same pass (R5.87). The stack hash of the registry is unchanged: workflows are still not stack files (registry R5.73).

**R5.83** (OPS67; built) — **One editable cost table, with defaults in code.** `jobsize.DefaultCostTable` holds a class (light, normal or heavy), CPU and GiB per worker for each framework and each service; the controller keeps edits as a JSON patch in its settings (key `job_cost_table`) and a bad row is dropped. Every default is an assumption and the table says so (`assumption: true`); measured values replace it later (OPS66). The rules: `units = tests x projects / shards`; `parallel = min(workers, units)` (for Playwright without `fullyParallel`, a file is the unit); `peak = parallel x cost of one worker + fixed costs of the services`. The peak is rounded up to whole units (1 unit = 1 CPU or 1 GiB) and cut to the machine's budget by `WeightOf`. The class of a guess is light up to 1 CPU and 1 GiB, normal up to 2 and 2, heavy above. The starting values:

| Row | Class | CPU | GiB | Note |
|---|---|---|---|---|
| playwright | normal | 1 per worker | 0.5 to 1 | 10 s per test run |
| vitest (and Jest) | light | 1 per worker | 0.3 to 0.5 | |
| go | light | 1 per package test | 0.25 to 0.5 | the memory is a guess |
| rust | normal | 1 per job | 1 to 2 | the compile |
| pytest | light | 1 per worker | 0.2 to 0.5 | |
| jvm, dotnet | normal | 1 per worker | 1 to 2, 0.5 to 1 | guesses |
| sqlserver, kafka, elasticsearch | heavy | 1 | 2.5 | over 2 GiB |
| postgres, mysql, mongo, rabbitmq | normal | 0.5 | 0.5 | guesses |
| redis | light | 0.25 | 0.25 | guess |
| testcontainers | normal | 1 | 1 | |
| emulator, kvm, gpu | heavy | 2 | 4 | |

**R5.84** (OPS67; built) — **When the scan runs.** The scan reads a commit's files once and only the files it needs (`stackscan.Reader`: one tree listing, then single file reads at the commit) and never clones and never runs code. It runs when a job event brings a commit it has not scanned (`sizeTrigger`: one scan per repository at a time, the newest commit waits), which is the first job of every push and of the first run after a repository opts in; only repositories with the pool on can be read. A scanned commit is not scanned again. A scan that fails or is delayed by the GitHub rate budget changes nothing. Built, except that the opt-in itself starts no scan: the first job event after it does.

**R5.85** (OPS67; built) — **A test count that moves by more than 2x resets the size.** When the test count of a job is more than twice, or less than half, of its count at the last scan, the size goes back to the scan guess: the measured size is dropped and the job's row carries the note "Tests went from X to Y, so the size went back to the scan guess.", which the console shows. A console or `.crsp.yml` override is not reset: it is the owner's word. Built: `jobsize.Reconcile`.

**R5.86** (OPS67; built) — **Sizing never blocks or holds a job.** A new job with no history uses the scan guess; when the scan finds nothing, it weighs 1 CPU unit and 1 memory unit (R5.69). The sizes are read together with the settings; a read that fails leaves the name classes, and a failed or slow scan is only logged. No gate waits for a scan.

**R5.87** (OPS67; built) — **The override.** `.crsp.yml` in the repository may hold `sizes: { 'integration-*': heavy }` (a job name or glob and light, normal or heavy). The console may save an override of its own for a job pattern; it applies at once and wins over the file. The console shows both values and where each job's size came from, and "Copy to .crsp.yml" copies the YAML line (`sizes: { "integration-*": heavy }`) to the clipboard. API: `GET /api/v1/job-sizes?repository=`, `PUT` and `DELETE /api/v1/job-sizes` (admin). A class stands for a weight: light 1/1, normal 2/2, heavy 4/4 units, cut to the machine's budget. A bad class in the file is shown as a file error and the scan's other results are kept.

**R5.88** (OPS67; built) — **The size feeds admission.** `slots.Settings.Sizes` carries the sources in the order of R5.80 (console rules, file rules, then one entry per scanned or measured job, each with the repository) and `WeightOf` takes the first entry that matches the job's key or shard before it looks at the name classes of R5.69; the name classes stay as the fallback. The class named in a wait line (R5.69) is the size's class. Built: `schedTx.Settings` fills `Sizes` from migration `00035_job_sizes.sql`.

### 5.14 Size classes, admission, reservation and the memory cap (OPS74)

Owner decisions of 21 Nov 2026 (job sizing wave 1, T5). Back end only; the console screens follow after the owner reviews the layout. One unit of a job's size is one CPU and one GiB (R5.83).

**R5.89** (OPS74; built) — **Runner size classes are an editable table with presets.** Four classes, smallest first: small, medium, large, xl, each with CPUs and GiB of memory. Runners own no CPUs: a class is the ceiling of the jobs a runner takes (R5.90) and the hard memory cap of each job (R5.95). The built-in table (`runners.SizeTable`) stays the default. Presets: **Standard** (recommended) small 2/4, medium 4/8, large 8/16, xl 16/32; **Compact** (pools up to 8 CPUs) 1/2, 2/4, 4/8, 8/16; **Memory-heavy** (browsers, Java) 2/6, 4/12, 8/24, 16/48; **Custom**. The table is saved in the setting `runner_size_classes`; a table that equals a preset shows that preset's name. **Changed by the runner model (CRSP820; D647, D660; Specified by CRSP820, not built yet.)** Three classes: small, medium, large. Presets: **Standard** (recommended) 2/4, 4/8, 8/16; **Compact** 1/2, 2/4, 4/8; **Memory-heavy** 2/6, 4/12, 8/24; **Custom**.

**R5.90** (OPS74; built) — **Two checks before a runner takes a job.** (1) The job's requirement is within the runner's class ceiling, in CPUs and in memory. (2) The pool's free CPU and free memory both cover it; free is the pool of the machine (machines R5.58) less the requirements of the held `ci` jobs. If either fails the job waits with the wait reason `free_slot` and a line that names the figures ("the job needs 4 CPUs and 8 GiB; the pool has 2 CPUs and 4 GiB free"), and a later job that fits may pass it: the first job in the order of service that passes both checks goes. A job's requirement comes from sizing in the order of R5.80 (override, measured, scan, then the name classes of R5.69 and 1 CPU and 1 GiB) and is not cut to the job-slot budget; its class is the smallest class that holds it. A runner whose class is not known is not judged by the ceiling and gets no memory cap. Admission is on for a machine whose pool size is known; without a pool size the unit weights of R5.69 decide as before. The load check of R5.13 follows and is unchanged. **Changed by the runner model (CRSP820; D89, D92, D646; Specified by CRSP820, not built yet.)** The class ceiling of check (1) applies to kept runners only; a fresh container is made at the job's size (runners R5.222). Check (2) uses the machine CI budget in CPUs and GB, with the CPU allowance of R5.113 and memory never overcommitted. The wait reason is `budget_used` or `no_room` of R5.115, and its line names the overcommitted CPU figure when it applies (*needs 4 CPUs; 2 of 9 free (6 CPUs × 1.5)*).

**R5.91** (OPS74; built) — **A class table is saved only when it passes the hard rules.** Each refusal is a 400 with these words: whole numbers above 0: "Enter whole numbers above 0."; strict growth small < medium < large < xl in CPUs and in memory: "Large has 3 CPUs; it must have more than medium's 4. Sizes grow from small to xl."; a runner's class must fit its machine's pool: "Large needs 8 CPUs and 16 GiB. GameRoomPC's pool is 6 CPUs and 9 GiB. Pick medium for this runner, or raise the pool on the machine page." A size that no machine's pool holds is a note (`unheld` in the API), not an error. Hints never block: a step between neighbours under 1.5 times, memory outside 1.5 to 8 GiB per CPU, a class below the floor of 1 CPU and 2 GiB.

**R5.92** (OPS74; built) — **Lowering a size that is in use needs a confirm.** A save that gives a class fewer CPUs or less memory while a runner has that class answers 409 `needs_confirmation` until `confirm_lowering` is true, like a smaller pool size (machines R5.58). A class no runner has is lowered freely.

**R5.93** (OPS74; built) — **A job that is passed too often becomes the machine's reserved job.** Each time a later job starts on a machine where a waiting job (ahead of it in the order of service, blocked by R5.90) could run, the waiting job gets one pass. A waiting job could run on a machine when the machine's pool as a whole and the runner's class ceiling hold it; a job that never could is not counted and never reserved. After `reserve_after_passes` passes (default 3) or `reserve_after_minutes` minutes of waiting (default 10), whichever comes first, the job becomes the machine's reserved job, one at a time per machine. Its wait line reads "reserved since HH:MM, expected start HH:MM" in the owner's zone; the expected start is the forecast end (observability R5.40) of the first held job whose end leaves room, and "expected start not known yet" when a held job has no forecast. The reservation ends when the job starts or its ticket is gone. Both numbers are settings (whole numbers above 0). State: tables `sched_reservations` and `sched_passes` (migration 00037).

**R5.94** (OPS74; built) — **Backfill: while a job is reserved, a later job starts only if it cannot delay it.** A job other than the reserved one starts only if (a) its forecast end is before the reserved job's expected start, or (b) the pool still leaves room for the reserved job at that time: the held jobs that end before the expected start no longer count, the job that starts does. A job without a forecast can pass only by (b); a reserved job whose start is not known is judged against what is held now. A job held by backfill waits with "a job is reserved on this machine; reserved since ...".

**R5.95** (OPS74; built in the controller and the `memcap` package; the agent does not start the guard yet) — **CPU is counted, memory is capped per job.** The pool container keeps the pool's CPU set and memory cap (`container.ResourceArgs`, `cpuset.go`). Each job gets a hard memory cap at its runner class ceiling: the gate's answer carries `Class` and `MemoryCapGiB`. `memcap.Enforcer` is the one interface: Linux a cgroup (v2) memory limit per job inside the pool container (`memory.max`, no swap, `memory.oom.group`); Windows a job object memory limit; macOS a process-tree watcher that stops the tree when its resident memory is over the limit. Each has a fake (`memcap.Fake`; the watcher takes a fake `Tree`). **Changed by the runner model (CRSP820; D89; Specified by CRSP820, not built yet.)** For a fresh container the container itself is the cap: CPU and memory at the job's size (runners R5.222); memory is a hard cap.

**R5.96** (OPS74; built in the controller) — **A job over its memory cap is stopped and marked over memory.** The job record carries the reason `over_memory` and a line that names the class to raise: "over memory: the job went over the large class limit of 16 GiB. Raise the class of this runner to xl." (`Engine.ReportOverMemory`, `memcap.OverMemoryText`). A run killed for memory never lowers the measured size (R5.79): `scheduler.CountsForMeasured(overMemory)` is false for it.

**R5.97** (OPS74; the rule is built, the Doctor check is not) — **A reserved job no runner can ever run is reported.** `admit.CanEverRun` says whether any runner's ceiling and the pool hold the reserved job, and `admit.UnservedText` is the Doctor's line, like unserved size labels (R5.67). Not built: the Doctor check that calls it.

**R5.98** (OPS74; built) — **API.** `GET /api/v1/runner-classes` (user) gives the preset, the four classes, the hints, the classes no pool holds, and the two reservation numbers; `PUT /api/v1/runner-classes` (admin) saves a preset or four classes, the reservation numbers and `confirm_lowering` (R5.91, R5.92).

### 5.15 crsp's job and run timers with a 30 s grace (OPS81)

Owner decisions of 22 Nov 2026 (job sizing wave 2, task T8). Back end only: the logic, the API, the store, the tests and this spec. The console screens come in LOOK56. Linux, Windows and macOS: the engine is pure Go over interfaces, and the agent's stop command runs on each OS.

**R5.99** (OPS81; built) — **Two clocks, owned by crsp.** The **job timer** starts at the job's first real step, which is when the job-started hook returns (the gate's first go, `scheduler.Lifecycle.JobStarted`), not at assignment, and ends when the job ends (`JobEnded`, from the release of its slots). It is 30 minutes by default; a repository may set its own per job in `.crsp.yml` (`timers: jobs: {integration-*: 45}`, `timers.ParseFile`, `timers.LimitFor`), and a line that is not whole minutes above 0, or not below the run timer, is ignored and named. The **run timer** starts at the first job's real start and ends when the run ends (`RunEnded`); 45 minutes. GitHub's own `timeout-minutes` is a safety net only: 60 minutes (doctor `workflow.timeout`, `runner.slots`). The defaults are 30 / 45 / 2 / 60 minutes for job / run / hold / timeout-minutes (`timers.Defaults`). The clocks are stored (R5.105), so a restart of the controller loses none (`Engine.Restore`).

**R5.100** (OPS81; built) — **The 30 s grace comes first.** When the job timer runs out the state says "Job timer ran out at 30:00; stopping in 30 s" and counts down; the API exposes the deadline (`deadline` of `JobTimer`). When the 30 s end, crsp stops that job's runner through the agent (the container or the process: the agent's existing `StopRunner` command, `timers.AgentAdapter` over `StopService`) and only that job ends. The job record says "stopped by crsp: job timer 30:00". When the run timer runs out the state says "Run timer ran out at 45:00; cancelling in 30 s", and after the grace crsp cancels the whole run with `POST /repos/{owner}/{repo}/actions/runs/{id}/cancel` (`github.REST.CancelWorkflowRun`; GitHub has no per-job cancel). The record says "cancelled by crsp: run timer 45:00". A stop or cancel that fails is tried again after another 30 s and each failure is an audit row.

**R5.101** (OPS81; built) — **A job that ends during the grace stops nothing.** The countdown clears, nothing is stopped or cancelled, and the audit log says the grace was cleared. **When the job and run timers run out together, only the run is cancelled:** a job whose run is in its grace, or already cancelled, is not stopped on its own and its state shows the run's text (`covered_by_run`).

**R5.102** (OPS81; built) — **Two actions during the grace, every use audited.** **Stop now** (job) and **Cancel now** (run) act at once. **Extend 10 min** is usable once per job: the timer runs on for 10 minutes from the press and the grace is cleared; a second press is refused (409). The run timer has the same extension, once per run. An audit row is written before the action and the action is not done when the row cannot be written (the audit log fails closed). Every timer step is an audit row: `timer.job.grace`, `timer.job.grace_cleared`, `timer.job.stop`, `timer.job.stop_now`, `timer.job.stop_failed`, `timer.job.extend`, `timer.run.grace`, `timer.run.grace_cleared`, `timer.run.cancel`, `timer.run.cancel_now`, `timer.run.cancel_failed`, `timer.run.extend`, `timer.queued.alert`, `timer.startup.expired`, and in observe mode `timer.job.would_stop` and `timer.run.would_cancel` (R5.107); the actor is `system` for what crsp does by itself and the login for a press. The rows are the job's and the run's record of what was done.

**R5.103** (OPS81; types, settings and interfaces built; **the wiring is left to the join with OPS80**) — **Queued and start-up timers.** The **queued timer** alerts when a job waits in GitHub's queue for 12 hours (720 minutes), before GitHub's 24 hour cancel. The **start-up timer** is 2 minutes: when a runner has not started its job in that time crsp removes the runner, admits the job again and alerts. Both depend on OPS80 (the runner assignment and the queue). OPS81 defines the settings and two interfaces for OPS80 to implement, `timers.QueuedHandler` and `timers.StartupHandler`, and two sweeps that OPS80 calls with the waiting jobs, `Engine.SweepQueued` and `Engine.SweepStartup` (each acts once per job and writes an audit row).

**R5.104** (OPS81; built) — **Settings, checked while typing.** Six minute settings (and the Enforce switch, R5.107): job, run, hold, timeout-minutes, queued and start-up, all editable, all whole minutes above 0, the hold at most 2 minutes, and the job timer below the run timer. `timers.Check` is the one validation of the check route and the save, so the console form gives the same answer as the save (the pattern of Pool size, machines R5.58). A refused value is a message in the owner's words ("Use a whole number of minutes above 0.", "The job timer must be shorter than the run timer.", "The hold is at most 2 minutes."). A saved set that does not validate as a whole is replaced by the defaults when read, so a bad value never makes a timer fire at once. The grace (30 s) and the extension (10 min) are fixed.

**R5.105** (OPS81; built) — **What is recorded per job.** Migration `00039_timers.sql` adds the tables `job_clocks` (per GitHub job id) and `run_clocks` (per run attempt), keyed like `jobs` and `runs` and independent of them, so the jobs upsert is unchanged. A job has its queued, start-up, hold and run durations, its job-timer and run-timer elapsed time, the start, the limit, whether it was extended, the state (`running`, `grace`, `stopped`, `ended`), the grace deadline and the note. A run has the same clock fields. The console reads them later. The tables, not columns of `jobs` and `runs`, because added columns change the generated row types that the jobs code converts between. The queued and start-up durations are filled by OPS80's code, which calls `Engine.JobStarted` with them.

**R5.106** (OPS81; built) — **API.** `GET /api/v1/timer-settings` (user), `PUT /api/v1/timer-settings` (admin) and `POST /api/v1/timer-settings/check` (user, nothing saved); `GET /api/v1/jobs/{jobId}/timer` and `GET /api/v1/runs/{runId}/timer?attempt=` (user) give the state, the deadline and the text; `POST /api/v1/jobs/{jobId}/timer/stop-now`, `.../timer/extend`, `POST /api/v1/runs/{runId}/timer/cancel-now` and `.../timer/extend` (admin). A refusal is 409 with the reason, an unknown or ended timer is 404. GitHub's run cancel needs the App's Actions permission at write level, which the App is made without today (github-integration R5.23); until it is granted the cancel is refused by GitHub, the audit row `timer.run.cancel_failed` says so and the doctor's permission check is the place to raise it.

**R5.107** (OPS81; built) — **Timers start in observe mode.** The timer setting `enforce` (boolean, in the same saved timer settings, in the API as `enforce`, editable with `PUT /api/v1/timer-settings` and checked by `POST /api/v1/timer-settings/check`) is `false` on a new install and on upgrade: settings saved before the setting existed have no `enforce` and read as `false`, and a saved set that does not validate is replaced by the defaults, which are observe mode. Only the owner switches it on, in Settings. **Observe mode** (`enforce` false): the countdowns and the 30 s grace run and show as before (the text says "would stop in 30 s" or "would cancel in 30 s"). When a grace ends, crsp writes the audit row `timer.job.would_stop` or `timer.run.would_cancel`, sets the note "would stop at 30:00 (timers in observe mode)" on the job or "would cancel at 45:00 (timers in observe mode)" on the run, and sends no stop to the agent and no cancel to GitHub. The clock then goes back to `running` with that note and is reported once, also after a restart of the controller. **Stop now**, **Cancel now** and **Extend 10 min** are pressed by a person and act in both modes, so a grace that is open in observe mode can still be ended by the owner. **Enforce mode** (`enforce` true) is R5.100 unchanged. The mode is read when a grace ends, so switching it on during a grace makes that grace act. The doctor says "Timers are in observe mode: jobs over the limit are reported, not stopped" as an info finding with a link to the setting (doctor R5.65).

**R5.108** (OPS78; runners R5.134) — **Admission can start a gated persistent runner instead of making a JIT runner.** When `CheckRoom` admits a job on a machine (R5.90), the controller offers the job to the listener gate before it makes a runner: a persistent runner that runs on the machine itself and serves the job's labels is given the job-name label and its listener is started, and no JIT runner is made; the room it holds is counted like any runner's. The gate starts in observe mode (runners R5.138): it only writes `listener.would_start` and the job takes the JIT path as before. After the completed event the gate stops the listener (runners R5.134). A job waiting for room still waits queued on GitHub (R5.90); the gate changes who runs it, not when. The 2 minute hold of the job-started hook (R5.73) stays as the net for the second-job race.

**R5.109** (CRSP610; built) — **Shortest first is an optional key of the order of service.** `PUT /api/v1/settings/queue` accepts `shortest_first` as a fifth key beside `priority`, `event_class`, `fair_share` and `queued_at` (each once; the saved four-key order keeps working and is the default). Waiting jobs are ordered by the median duration of the job's past successful runs, shortest first, by repository, workflow and job name (the job key of the Jobs section), over the last 30 days and at most 25 runs. A job with no history, or one crsp has not recorded, goes last among equals. Where the key sits decides how it works: listed before `queued_at` it replaces oldest first among tickets that tie on priority, event class and fair share (the console's *Shortest first*); listed after it only breaks a tie of the queued time. Oldest first and fair share are unchanged and stay the default. The medians and the setting are kept for 5 minutes and 5 seconds, so the gate does not read the store on every poll; a read that fails answers "no history" and the order falls back to oldest first. Owner decision D182. Tests TestShortestFirst, TestQueueOrderAcceptsShortestFirst, TestMedianByJobKey, TestPlaceOf. Code `internal/scheduler/slots/order.go` (`OrderBy`), `internal/queueorder`.

**R5.111** (CRSP611; built) — **The Queue order choice drives the start order.** Settings > Queue order saves one of three orders and the scheduler reads it on every poll (kept 5 seconds). *Oldest first* is `priority, event_class, queued_at`: the repository with the fewest jobs running gets no turn, the job that waited longest goes first. *Shortest first* is `priority, event_class, shortest_first, queued_at` (R5.109). *Fair share* is `priority, event_class, fair_share, queued_at` (R5.8). `fair_share` and `shortest_first` are optional keys of the saved order; `priority`, `event_class` and `queued_at` must be named, each once. Fair share is applied only when the order lists `fair_share`; a saved four-key order keeps it. After the fixed rules (repository priority, then event class: ready pull requests and the default branch before other pushes) a tie falls to the random suffix. Tests TestQueueOrdersTable, TestQueueOrderAcceptsTheThreeChoices, TestOptionsLeaveFairShareOutForOldestAndShortest. Code `internal/scheduler/slots/order.go` (`NoFairShare`), `internal/queueorder`, `internal/settings/pool.go`. **Changed by the runner model (CRSP820; D93; Specified by CRSP820, not built yet.)** *Fair share* is the default order of service, weighted by R5.112; *Oldest first* and *Shortest first* stay as choices.

**R5.110** (CRSP610; built) — **Re-run and Cancel through GitHub, with an optional permission.** `POST /api/v1/jobs/{jobId}/rerun` re-runs the failed jobs of the job's run (`POST /repos/{owner}/{repo}/actions/runs/{id}/rerun-failed-jobs`; GitHub has no re-run of one job without its run's failed jobs and their dependents) and `POST /api/v1/runs/{runId}/cancel` cancels the whole run (GitHub has no per-job cancel). Both are admin routes, answer 202 `{accepted, run_id, job_id}` and write one audit row each (`run.rerun`, `run.cancel`; target `owner/name#run`; none when GitHub refuses or the permission is missing). Both need the App permission `actions: write`, which the App is made **without** (owner decision D187): it is optional, never shown as missing in App health, and asked on first use through the grant flow. Before it calls GitHub, crsp reads the grant (github-integration R5.86) for `actions:write`; when the installation does not hold it, or GitHub answers 403, nothing is sent and the answer is 409 `needs_permission` with `grant` (`permission: actions_write`, the ask and accept steps and their GitHub pages), so the console can show *Allow crsp to re-run jobs*. A run that is already finished cancels as a no-op. A GitHub failure is 502 `github_refused`; an unknown job or run is 404. Tests TestRerunAskedWithGrantWritesOneAuditRow, TestNeedsPermissionBeforeCalling, TestRunControlNeedsPermission, TestRerunFailedJobs, TestActionsWriteIsOptional. Code `internal/runctl`, `internal/api/handlers_runcontrol.go`, `internal/github/rerun.go`.

### 5.16 The runner model: weights, overcommit, too large, one wait reason (CRSP820)

Specified by CRSP820, not built yet. Owner decisions D92, D93, D103, D104, D108, D109 (14 and 15 Dec).

**R5.112** (CRSP820; D93, D109) — **A repository weight for fair share.** Each repository has a weight from 1 to 10, default 1, set on the repository page (web-console R5.202). In fair share (R5.9) a repository of weight 2 gets two turns per round, one of weight 1 gets one. The weight never lets a job pass a higher repository priority or event class (R5.8). A change is audited (`repository.weight`, before and after, the actor).

**R5.113** (CRSP820; D92) — **CPU overcommit up to 1.5 times, only when measured.** When the machine's basis is `measured` (machines R5.71), the CPU sum of the running jobs may reach 1.5 times the CPUs of the CI budget; while `measuring` or `unknown` the factor is 1.0. Memory is never overcommitted: the GB sum of the running jobs never passes the CI budget's GB. The factor is fixed, not a setting. The machine page shows it in words (*Up to 9 CPUs of jobs at once: 6 CPUs, CPU shared 1.5 times*).

**R5.114** (CRSP820; D649, D659) — **A job that no machine can hold is `too_large`.** When the job's size (runners R5.222) is above the CI budget of every machine of its system, or above Large, the job is `too_large`, never *waiting for room*. If that size is listed for the system in the repository's `hosted_sizes` (github-integration R5.130) the job runs on GitHub-hosted; otherwise it waits on GitHub with the reason of R5.115 and two actions, *Open Machines* and *Run on GitHub-hosted* (the second adds the size to `hosted_sizes`). The doctor names it (doctor R5.72).

**R5.115** (CRSP820; D108; RES23 Q13 and F3) — **Each waiting job carries exactly one wait reason.** One source, the controller, gives every queued or held job one reason: a code, one line in plain words and one action. The reasons are checked in this order and the first that holds is the job's reason:

| Code | Line (words in the design-system content) | Action |
|---|---|---|
| `repository_off` | *The pool is turned off for {repository}.* | *Open the repository* |
| `no_machine` | *No machine runs {system} jobs.* | *Add a machine*, or *Run on GitHub-hosted* |
| `public_not_kept` | *Public repositories do not run {system} jobs on kept runners.* | *Run on GitHub-hosted* |
| `too_large` | *This job asks for {size}; no {system} machine can hold it.* (R5.114) | *Open Machines*, *Run on GitHub-hosted* |
| `machine_offline` | *Every {system} machine is offline.* | *Open Machines* |
| `machine_paused` | *Every {system} machine is paused or in a maintenance window.* | *Open Machines* |
| `no_runner` | *No runner carries the labels {labels}.* (a kept runner's labels) | *Add runners* |
| `budget_used` | *The CI budget of {machine} is in use: the job needs {cpus} CPUs and {gb} GB; {free_cpus} CPUs and {free_gb} GB are free.* | *Open {machine}* |
| `no_room` | *No room now: all job slots are busy; {n} jobs ahead.* | none (it starts by itself) |
| `warming` | *Waiting for a warm {system} VM to start.* | none |

A job that waits only behind other jobs in the order of service has `no_room` with its place. The code and the line are on the job in the API (`Job.wait_reason {code, text, action}`), are what the hook prints on a held job, and replace the gate words of R5.48 (`no_runner_with_labels`, `machine_drained`, `free_slot` map to `no_runner`, `machine_paused`, `no_room`; `load_over_budget` and `load_not_measured` are gone with D103). The console shows the line in one place per screen (web-console R5.205): the Jobs queue (*Waiting* column), the job page, the run page's job rows and the repository page. The doctor check `repo.waiting` (doctor R5.39) reads the same codes.

## 6. Non-functional requirements

**R6.1** — With a free slot and a machine under budget, the job-started hook returns within 2 s. No measurement sleeps. M1. Built. Source: `load.py` `measure_now`.

**R6.2** — Two concurrent takers that each take and free one slot 500 times never hold it at the same time. M1. Built. Source: `test_machine.py` `test_race_two_processes_never_share_one_slot`.

**R6.3** — Every scheduler query runs under a context deadline (10 s when the caller sets none), and the database uses a 5 s busy timeout and WAL mode. M1. Built. Source: none (stack profile, section 14).

**R6.4** — Ticket and beat ages are measured on the controller's clock, so clock skew between machines cannot expire a live ticket. M1. Built. Source: none (new; learning 2).

**R6.5** — Scheduler logs and the slot log hold no token, key or secret. They hold repository, run id, job, runner and machine names only. M1. Built. Source: none (product rules).

**R6.6** — Fail open: an unmeasurable load, an unwritable log or an unreadable cache never holds or fails a job. The job-completed hook never fails a job. M1. Built. Source: `runner_load_gate.py` `wait`; `machine_slots.py` `write_log`; `runner_job_done.py` `main`.

**R6.7** — Measurement works on Windows, Linux and macOS, amd64 and arm64, with `CGO_ENABLED=0`. M1. NOT YET IMPLEMENTED. Source: none (decision 0001).

**R6.8** — Limits, default and ceiling:

| Setting | Default | Allowed |
|---|---|---|
| CI budget, CPUs | measured recommendation (machines R5.71) | 1 to the machine's cores (CRSP820) |
| CI budget, GB | measured recommendation (machines R5.71) | 4 to the machine's memory, 0.5 steps (CRSP820) |
| Job slots | 2 | 1 or more |
| Light slots | 1 | 0 or more |
| Heavy slots | 1 | 0 or more (0 = no limit) |
| Slot maximum age | 120 min | 1 or more |
| Gate maximum wait | 30 min | 0 or more |
| Gate poll | 15 s | 0 or more |
| Ticket beat limit | max(4 × poll, 120 s) | derived |
| Slot log | 5000 rows per machine | fixed |
| Published load age | 60 s | fixed |
| Sample reuse | 10 s | fixed |

M1. Built. Source: `machine_slots.py` `DEFAULT_CONFIG`, `normalise_config`, `beat_limit_sec`, `LOG_MAX_LINES`, `HOST_LOAD_MAX_AGE`; `load.py` `CACHE_TTL`.

## 7. Design

```mermaid
flowchart LR
  subgraph machine[Machine]
    runner[Persistent runner] -- job-started / job-completed --> hook[crsp hook]
    hook -- local socket or named pipe --> agent[Agent]
    agent --> probe[Load probe]
  end
  agent -- gRPC stream, decision 0004 --> gate[Scheduler: gate service]
  subgraph controller[Controller]
    gate --> store[(SQLite)]
    sweep[Sweeper] --> store
    place[Placement, M3] --> store
    demand[Demand: scale set, webhook, poll] --> store
    store --> jq[job_queue worker]
    jq --> gate
    jq --> place
    jq --> sweep
  end
```

**Go packages.**

- `apps/controller/internal/slots`: the pure slot and ticket logic. Settings and validation, the order of service, take and free with tokens, the stale rules, the slot log. No network.
- `apps/controller/internal/scheduler`: the gate service, the hook command, the sweeper, placement, demand intake, status.
- `apps/controller/internal/scheduler/load`: the load probe per OS, the sample cache, cgroup v2 and the WSL VM read.

**Tables** (SQLite, goose migrations). Free means no row.

| Table | Key | Holds |
|---|---|---|
| `machine_sched` | machine id | the settings of R5.1 |
| `repo_policy` | repository | priority, maximum parallel jobs, lowered budget |
| `slots` | machine id, kind (`ci`, `light`, `heavy`), slot number | token, repository, run id, run attempt, job, shard, runner, holder machine, holder process, gate process, taken at, holder id, lease end |
| `slot_tickets` | id | machine id, repository, run id, run attempt, job, shard, runner, repository priority, event class, queued at (ns), random suffix, beat at, holder machine, holder process, gate process |
| `slot_log` | id | the row of R5.38 |
| `machine_windows` | id | machine id, kind (`maintenance`, `quiet`), days, start, end, time zone, slots, budget |
| `gh_jobs` | GitHub job id | repository, run id, attempt, job, labels, status, placed machine |
| `job_queue` | id | kind (`place_job`, `wake_gates`, `sweep_job`, `reconcile_machine`), payload, run after |

A take is one transaction: check the ticket is first, count free slots, insert the slot row (the key makes a second insert fail), delete the ticket, insert the log row, all or nothing.

**Hook protocol.** The hook sends the job's identity (from the runner's environment), its event class, and its holder and gate process ids to the agent. The agent keeps one stream per waiting hook to the controller. The controller answers `go` (with the slot), `wait` (with the reasons) or `timeout`. A closed stream removes the ticket at once; the beat limit is the backstop.

**Interfaces with other specs.** Machines (budget, drain, windows, agent online state), runners (hook install, persistent and JIT runners), github-integration (scale set, `workflow_job`, job ids), observability (live views), doctor (hook and machine checks).

## 8. Failure modes

| Dependency | Fails | Why |
|---|---|---|
| Load probe | Open: the job goes without a load check, logged | A broken probe must not stop CI. The budget protects the owner, and memory alone still decides when only CPU is unknown. |
| Agent, from the hook | Open to a load-only wait, then the on-timeout rule | Same as dev-standards when the machine folder is unusable. The machine is still protected by its load. |
| Controller, from the agent | Open to a load-only wait (M1). In M3 the machine takes no new placement while offline | The slot count cannot be kept without the controller; the load budget still can. |
| SQLite busy | Retry within the query deadline, then as "controller unreachable" | One writer at a time (decision 0001). |
| Slot-log write | Open: ignored | A log must not hold a job. |
| Job-completed hook | Open: exit 0; the slot is freed later by R5.32 to R5.36 | A finished job must not fail. |
| GitHub (demand, completed events) | Closed for new JIT runners (none start without demand); leftovers wait for the slot maximum age | No demand means no work to place. Age still frees every slot. |
| Clock skew between machines | Ages are measured on the controller clock | A skewed agent clock cannot expire a live ticket (R6.4). |

## 9. How it is proven

A test with a path in backticks exists; one marked planned is NOT YET IMPLEMENTED (M2 and M3 requirements, R5.48, R5.49, R5.51 to R5.53, R5.55 to R5.57, R6.7). "Ported from" names the dev-standards test under `claude/plugins/delivery/tests/`.

| Requirement | Test | Ported from |
|---|---|---|
| R5.1 | planned (CRSP820): TestDefaults without the percent budget; `apps/controller/internal/scheduler/slots/slots_test.go` TestDefaults | `test_machine.py` Config `test_defaults_roundtrip_and_bad_values`; `test_dl310_windows_runner.py` `test_limits_are_the_pool_defaults` |
| R5.2 | `apps/controller/internal/scheduler/slots/slots_test.go` TestBadValuesKeepDefaults | `test_machine.py` Config `test_defaults_roundtrip_and_bad_values`; `test_dl267_light_slot.py` `test_config_validation` |
| R5.3 | `apps/controller/internal/scheduler/slots/slots_test.go` TestWriteRefusesUnknownKeys | `test_machine.py` Config `test_write_refuses_unknown_keys`; `test_dl327_heavy_slots.py` `test_config_round_trip` |
| R5.4 | removed (CRSP820, D103): the code task deletes `apps/controller/internal/scheduler/slots/slots_test.go` TestRepoCanLowerNeverRaise; `apps/controller/internal/scheduler/gate_test.go` TestRepositoryBudgetLowersNeverRaises | `test_machine.py` Limits `test_project_can_lower_never_raise`; `test_load.py` Limits `test_precedence_project_over_machine_over_default` |
| R5.5 | `apps/controller/internal/scheduler/slots/slots_test.go` TestSettingsPrecedence | `test_load.py` Gate `test_settings_precedence`; `test_machine.py` Gate `test_settings_read_machine_json_over_the_old_file` |
| R5.6 | `apps/controller/internal/scheduler/gate_test.go` TestStatus | `test_machine.py` Queue `test_order_ready_pr_and_default_branch_first_then_first_come` |
| R5.7 | `apps/controller/internal/scheduler/slots/slots_test.go` TestEventClass | `test_machine.py` Queue `test_priority_from_the_event_file` |
| R5.8 | `apps/controller/internal/scheduler/slots/slots_test.go` TestOrderOfService; `apps/controller/internal/scheduler/gate_test.go` TestPriorityAndFairShareThroughTheGate | `test_machine.py` Queue `test_order_ready_pr_and_default_branch_first_then_first_come` |
| R5.9 | `apps/controller/internal/scheduler/slots/slots_test.go` TestFairShare | new |
| R5.10 | `apps/controller/internal/scheduler/slots/slots_test.go` TestParallelLimitPassesOver; `apps/controller/internal/scheduler/gate_test.go` TestParallelLimitPassesOverInTheGate | new |
| R5.10a | `apps/controller/internal/settings/pool_test.go` TestQueueOrderMustBeAPermutation; `apps/controller/internal/api/handlers_pool_test.go` TestQueueSettingsGetPutAndRefuse | new |
| R5.11 | `apps/controller/internal/scheduler/slots/slots_test.go` TestFirstInLineSkipsPassedTickets | new |
| R5.12 | `apps/controller/internal/scheduler/gate_test.go` TestFreeSlotQuietMachineGoesAtOnce; `apps/controller/internal/hooks/hooks_test.go` TestFreeSlotQuietMachineGoesAtOnce | `test_machine.py` Gate `test_free_slot_and_quiet_machine_goes_at_once`, `test_main_with_the_layer_takes_a_slot_and_job_done_frees_it` |
| R5.13 | `apps/controller/internal/scheduler/gate_test.go` TestTicketAheadHoldsEvenWithFreeSlot | `test_machine.py` Gate `test_a_ticket_ahead_holds_this_job_even_with_a_free_slot`, `test_waits_for_load_then_goes_and_keeps_the_wait_marker_while_waiting` |
| R5.14 | `apps/controller/internal/scheduler/gate_test.go` TestTakeUntilFullFreeAndTakeAgain | `test_machine.py` Slots `test_take_until_full_free_and_take_again` |
| R5.15 | `apps/controller/internal/scheduler/gate_test.go` TestFreeWithWrongClaimKeepsTheSlot | `test_machine.py` Slots `test_free_with_a_wrong_token_keeps_the_lock` |
| R5.16 | `apps/controller/internal/scheduler/gate_test.go` TestStaleSlotFreedWhileWaiting | `test_machine.py` Gate `test_a_stale_slot_is_freed_while_waiting` |
| R5.17 | `apps/controller/internal/scheduler/gate_test.go` TestFreedSlotWakesWaitingGate | new (poll part: `test_dl292_ticket_heartbeat.py` `test_poll_loop_beats_each_poll_without_renaming`) |
| R5.18 | `apps/controller/internal/scheduler/gate_test.go` TestBeatKeepsPlaceNeverRecreates | `test_dl292_ticket_heartbeat.py` `test_enqueue_sets_beat_ts`, `test_beat_keeps_the_file_name`, `test_beat_does_not_recreate_a_missing_ticket`, `test_poll_loop_beats_each_poll_without_renaming` |
| R5.19 | `apps/controller/internal/scheduler/gate_test.go` TestDroppedTicketQueuedAgainKeepsPlace; `apps/controller/internal/hooks/hooks_test.go` TestVanishedTicketQueuesAgain | `test_dl200_gate_vanished_ticket.py` `test_dropped_ticket_is_queued_again_and_the_job_gets_a_slot`, `test_a_leaked_getpid_patch_does_not_hide_the_gate_ticket`; `test_dl292_ticket_heartbeat.py` `test_dropped_ticket_is_queued_again_with_its_old_queued_ts` |
| R5.20 | `apps/controller/internal/hooks/hooks_test.go` TestTimeout | `test_machine.py` Gate `test_all_slots_busy_times_out_with_exit_1_and_removes_ticket_and_marker`, `test_on_timeout_run_goes_without_a_slot`, `test_main_over_the_load_limit_times_out_with_exit_1`; `test_load.py` Gate `test_times_out_with_clear_log`, `test_timeout_run_mode_lets_job_go` |
| R5.21 | `apps/controller/internal/hooks/hooks_test.go` TestLogLines | `test_load.py` Gate `test_waits_then_passes_and_logs_what_it_waited_for`, `test_passes_at_once_when_under` |
| R5.22 | removed (CRSP820, D103): the code task deletes `apps/controller/internal/scheduler/gate_test.go` TestUnmeasurableLoadHolds; `apps/controller/internal/hooks/hooks_test.go` TestNoAgentFallsBackToLoadOnlyWait, TestUnmeasuredTimeoutNeverRuns; `apps/controller/internal/doctor/checks/checks_test.go` TestLoadMeasured | Differs on purpose (decision D53): the old tests `test_machine.py` Gate `test_unmeasurable_load_does_not_hold_the_job` and `test_load.py` Gate `test_unmeasurable_fails_open` say the gate fails open; this product holds the job |
| R5.23 | `apps/controller/internal/hooks/hooks_test.go` TestNoAgentFallsBackToLoadOnlyWait, TestUnmeasuredTimeoutNeverRuns (the unmeasured case differs from the old pool on purpose, decision D53) | `test_machine.py` Gate `test_main_without_the_layer_is_the_old_load_gate`; `test_load.py` Gate `test_script_end_to_end` |
| R5.24 | `apps/controller/internal/scheduler/gate_test.go` TestLightSlots, TestLightOffMeansNormalQueue | `test_dl267_light_slot.py` `test_light_job_takes_light_1_while_both_ci_slots_are_held`, `test_second_light_job_takes_a_free_ci_slot`, `test_second_light_job_waits_when_no_slot_is_free`, `test_light_slots_zero_is_todays_behaviour`, `test_load_over_the_limit_holds_a_light_job`, `test_glob_match_on_delivery_shard` |
| R5.25 | `apps/controller/internal/scheduler/slots/slots_test.go` TestHeavyMatch | `test_dl327_heavy_slots.py` `test_exact_glob_and_repo_prefix`, `test_zero_heavy_slots_means_no_limit`, `test_heavy_beats_light`; `test_dl267_light_slot.py` `test_heavy_job_never_takes_a_light_slot` |
| R5.26 | `apps/controller/internal/scheduler/gate_test.go` TestHeavySlots, TestHeavyFreedWhenNoCISlot | `test_dl327_heavy_slots.py` `test_heavy_takes_both_slots_and_release_frees_both`, `test_second_heavy_waits_and_holds_no_ci_slot`, `test_normal_job_flows_while_heavy_waits`, `test_waiting_heavy_runs_after_release`, `test_heavy_slot_freed_when_ci_wait_times_out` |
| R5.27 | `apps/controller/internal/scheduler/guard_test.go` TestNoProcessSignalled | new (guard: no call to process kill or signal APIs in the scheduler packages) |
| R5.28 | `apps/controller/internal/scheduler/gate_test.go` TestFreesEveryKindHeldByTheJob; `apps/controller/internal/hooks/hooks_test.go` TestJobDoneHeldNoSlot | `test_machine.py` Slots `test_find_held_matches_the_job`; `test_dl267_light_slot.py` `test_job_completed_frees_light_1` |
| R5.29 | `apps/controller/internal/hooks/hooks_test.go` TestWorkFolder | `test_machine.py` JobDone `test_work_folder_only_inside__work`, `test_empties_the_workspace_and_keeps_the_folder` |
| R5.30 | `apps/controller/internal/hooks/hooks_test.go` TestFailOpen | `test_machine.py` JobDone `test_main_never_fails` |
| R5.31 | `apps/controller/internal/scheduler/slots/slots_test.go` TestHolderSkipsShell | new (from `machine_slots.py` `holder_pid`) |
| R5.32 | Superseded by R5.70 (the three reconcile tests are replaced by the lease tests) | `test_machine.py` Slots `test_dead_holder_is_freed_at_once_and_logged`, `test_live_holder_and_other_host_stay_old_slot_is_freed`; `test_dl327_heavy_slots.py` `test_dead_holder_is_freed` |
| R5.33 | `apps/controller/internal/scheduler/gate_test.go` TestOldSlotFreedByAge | `test_machine.py` Slots `test_live_holder_and_other_host_stay_old_slot_is_freed`, `test_unreadable_lock_is_only_freed_by_age`; `test_dl267_light_slot.py` `test_stale_light_lock_is_freed_like_a_ci_lock` |
| R5.34 | `apps/controller/internal/scheduler/gate_test.go` TestTicketExpiry; `apps/controller/internal/scheduler/slots/slots_test.go` TestTicketExpiryRule | `test_machine.py` Queue `test_dead_gate_and_old_tickets_are_dropped`; `test_dl292_ticket_heartbeat.py` `test_other_host_fresh_beat_stays`, `test_other_host_old_beat_dropped_and_logged`, `test_limit_follows_poll_sec`, `test_old_ticket_without_beat_ts_uses_queued_ts`, `test_same_host_dead_pid_still_dropped` |
| R5.35 | `apps/controller/internal/scheduler/gate_test.go` TestReconcileOnAgentReconnect | new |
| R5.36 | `apps/controller/internal/scheduler/gate_test.go` TestCompletedOnGitHubFreesLeftovers | new |
| R5.37 | `apps/controller/internal/scheduler/gate_test.go` TestFreeStaleCommand; `apps/controller/internal/scheduler/api_jobs_test.go` TestAPIFreeStaleCommand | new (from `machine_slots.py` `main`) |
| R5.38 | `apps/controller/internal/scheduler/gate_test.go` TestLogRowsAndTrim | `test_machine.py` SlotLog `test_log_lines_and_trim` |
| R5.39 | `apps/controller/internal/scheduler/gate_test.go` TestLogRowsAndTrim | `test_machine.py` SlotLog `test_log_lines_and_trim` |
| R5.40 | `apps/controller/internal/scheduler/load/load_test.go` TestMemoryParsers | `test_load.py` Parsers `test_linux`, `test_macos`; `test_machine.py` HostLoad `test_parsers` |
| R5.41 | `apps/controller/internal/scheduler/load/load_test.go` TestCPUParsersAndDelta, TestCPUDeltaAndFallbacks | `test_load.py` Parsers `test_windows_cpu_from_times`; Cache `test_no_sleep_and_delta_from_saved_raw`, `test_delta_and_fallbacks`, `test_unmeasurable_raises` |
| R5.42 | `apps/controller/internal/scheduler/load/load_test.go` TestReuseAndSmoothing | `test_load.py` Cache `test_reuse_within_ttl_and_smoothing`, `test_unwritable_cache_still_works`, `test_default_cache_is_per_user_not_shared_temp`, `test_write_leaves_no_temp_file_and_makes_folder`, `test_corrupt_cache_is_ignored` |
| R5.43 | `apps/controller/internal/scheduler/load/load_test.go` TestPublishedLoad | `test_machine.py` HostLoad `test_fresh_host_file_wins_over_own_figures`, `test_stale_host_file_falls_back_to_own_figures`, `test_no_host_file_is_own`, `test_write_mode_writes_host_load_json` |
| R5.44 | `apps/controller/internal/load/cgroup_test.go` | `test_machine.py` HostLoad `test_container_figures_from_cgroup_v2`, `test_the_worse_of_host_and_container_decides` |
| R5.45 | removed (CRSP820, D103): the code task deletes `apps/controller/internal/scheduler/load/load_test.go` TestOverNamesTheNumbers; `apps/controller/internal/scheduler/gate_test.go` TestOverNamesTheNumbers | `test_load.py` Limits `test_over_names_the_numbers` |
| R5.46 | `apps/controller/internal/scheduler/load/load_test.go` TestTopProcesses | `test_load.py` Parsers `test_process_names` |
| R5.47 | `apps/controller/internal/load/wslvm_test.go` (the VM read), `apps/controller/internal/load/docker_test.go` (Docker CLI first, then WSL), `apps/controller/internal/load/sizing_test.go` TestSizingReadIsMedianOfFiveSamplesOneSecondApart, TestFreshPublishedFigureWinsWhenLarger | `test_dl177_pool_measure.py` VmReadTests (4), DockerReadTests (5), HostTests (6); `test_dl176_pool_resize.py` MedianTests `test_a_spike_does_not_cut_the_cap`, `test_sampling_sleeps_between_reads_through_the_probe`, `test_even_count_uses_the_middle_pair`, `test_three_resize_plans_with_different_spikes_agree` |
| R5.48 | planned (fit rules): apps/controller/internal/scheduler/placement_test.go TestFittingMachines. Built (why a job waits, CRSP76): `apps/controller/internal/scheduler/gate_test.go` TestWaitWordsForEveryReason; `apps/controller/internal/overview/overview_test.go` TestWaitingListHasWords; `apps/controller/internal/api/handlers_live_test.go` TestGetOverview; `apps/controller-console/src/screens/pool/poolPanes.test.tsx` | new |
| R5.49 | planned (CRSP820): apps/controller/internal/scheduler/placement_test.go TestBestFitThenWarmImageThenLeastRecent | new |
| R5.50 | `apps/controller/internal/scheduler/placement_test.go` TestPlacementTakesSlotInOneTransaction, TestPlacementWithNoFreeSlotRecordsNothing, TestPlacingTheSameJobTwiceIsOnePlacement, TestPlacedSlotFreedWhenGitHubReportsCompleted, TestPlacedSlotFreedWhenTheRunnerIsGone | new |
| R5.51 | planned: apps/controller/internal/scheduler/demand_test.go TestScaleSetDemand | new |
| R5.52 | planned: apps/controller/internal/scheduler/demand_test.go TestWebhookThenPollFallback | new |
| R5.53 | planned: apps/controller/internal/scheduler/demand_test.go TestSameJobTwiceIsOneRecord | new |
| R5.54 | `apps/controller/internal/scheduler/guard_test.go` TestEnqueueInSameTransaction | new |
| R5.55 | planned: apps/controller/internal/scheduler/windows_test.go TestMaintenanceWindowTakesNoNewJob | new |
| R5.56 | dropped (OPS51) | none |
| R5.57 | planned: apps/controller/internal/scheduler/windows_test.go TestWindowStartStopsNoJob | new |
| R5.58 | `apps/controller/internal/scheduler/gate_test.go` TestStatus; `apps/controller/internal/scheduler/api_jobs_test.go` TestAPIListSlots | `test_machine.py` SlotsCommand `test_slots_command_prints_holders_queue_and_waits`; `test_dl270_light_slot_listing.py` `test_free_and_held_light_slot`, `test_light_slots_after_ci_slots`, `test_zero_light_slots_prints_no_light_line`, `test_json_keeps_light_slots`, `test_stale_light_lock_is_flagged_and_ok_line_counts_both` |
| R5.61 | `apps/controller/internal/hooks/visibility_test.go` TestUnreachableAgentIsAnnotatedAndRecorded, TestHealthyHookClearsTheRecord, TestAnnotationEscapesLines; `apps/controller/internal/scheduler/alert_test.go` TestJobEndedWithoutJobStartedRaisesAnAlert; `apps/controller/internal/hooks/hooks_test.go` TestNoAgentFallsBackToLoadOnlyWait (unmeasured load holds, decision D53); `packaging/hooks/hooks_test.go` | new |
| R5.59 | `apps/controller/internal/hooks/hooks_test.go` TestHookWrappers | `test_machine.py` ShardAndMarker `test_no_cmd_wrappers_ship`; `test_dl324_runner_policy.py` `test_env_keeps_hooks_first`; `test_dl289_refresh_drain.py` `test_hooks_still_exec_their_python`; `test_runner_pool.py` `test_hook_files_are_copied_with_the_full_python_path` |
| R5.60 | `apps/controller/internal/hooks/hooks_test.go` TestDiskGuardHoldsAndResumes, TestDiskGuardTimeoutFailsWithoutSlotEvenOnTimeoutRun, TestDiskGuardFailsOpenOnReadError | new, none in dev-standards |
| R5.62 | `apps/controller/internal/hooks/lessons_test.go` TestEveryHookTurnsPromptsOff, TestHookPackageHasNoNetworkOrGitPath, TestCallLimitsAreShortAndExplicit, TestSlowAgentFailsOpenWithAWarningAndOneLimit, TestUnreachableMidQueueCancelsTheTicket; `packaging/hooks/hooks_test.go` TestScriptsTurnPromptsOffBeforeCallingCrsp, TestShHookExportsNonInteractiveEnvToCrsp; `apps/controller/internal/hooks/visibility_test.go` TestProbeAnswersWithoutTheGate | new, from the 14 Nov runs of the old pool |
| R5.63 | `apps/controller/internal/hooks/lessons_test.go` TestDecisionIsLoggedBeforeTheSlowCall; `apps/controller/internal/runners/service_test.go` TestDrainLogsItsDecisionsBeforeTheSlowSteps | new |
| R5.64 | `apps/controller/internal/runners/service_test.go` TestRemoveWaitsOnlyForItsOwnRunner; `apps/controller/internal/agent/drain_idle_test.go` TestScopedHoldCountsOnlyItsOwnRunners; `apps/controller/internal/machines/holder_test.go` TestScopedDrainCountsOnlyItsOwnRunners, TestJobsOnKeepsTheWholeMachineWithoutNames | new |
| R5.65 | `apps/controller/internal/scheduler/gate_test.go` TestGateIgnoresTheRunnerName, TestLightSlots, TestLightOffMeansNormalQueue; `apps/controller/internal/repos/lightvar_test.go` TestLightVariableRewrittenToNormalLabels | new |
| R5.66 | apps/controller/internal/scheduler/warm_test.go TestWarmCountsAgainstSlotsAndBudget, TestWarmNeverOverLimits, TestWarmReleasedForARealJob, TestWarmRunnerOfTheJobIsNotDrained, TestWarmReplacedWhenStale, TestWarmRunnersSettingNormalises (CRSP84) | |
| R5.67 | apps/controller/internal/repos/sizelabels_test.go TestSizeVariableListsOnlyMachinesWithRoom, TestUnservableSizeIsNotWritten, TestSizeLabelMapsToClass, TestUnknownSizeLabelIsRefusedClearly, TestSizeVariablesSyncAndOwnerVariableIsKept (CRSP89) | |
| R5.67a | apps/controller/internal/demand/sizelabels_test.go TestMatchSizeAcceptsCPUAndRAMLabels, TestMatchSizeAcceptsClassLabels, TestMatchSizeRefusesMalformedSizes, TestSizedJobStartsARunnerWithTheSizeLabels, TestAskedSizeSetsTheContainerCaps, TestTooBigSizeWaitsWithAReason, TestMalformedSizeLabelStartsNothing; apps/controller/internal/runners/sizeclass_label_test.go TestValidateLabelsAcceptsClassNames; apps/controller/cmd/crsp/demand_wiring_test.go TestHostsCarryTheRoomOfThePool (CRSP815); apps/controller/internal/sizelabel/sizelabel_test.go TestParseReadsCPUAndRAMAndIgnoresOtherLabels, TestParseRefusesWithClearErrors, TestIsSizeLabel, TestFitAndPlacePicksSmallestMachineThatHolds, TestClampNeverRaisesAboveMachine; apps/controller/internal/runners/sizelabel_validate_test.go TestValidateLabelsAcceptsSizeLabelsAndRefusesBadOnes; apps/controller/internal/backend/container/sizelabel_limits_test.go TestLimitsForSizeLabelOnlyLowersTheCaps; apps/controller/internal/api/handlers_sizelabels_test.go TestListSizeLabelsGivesLabelsExampleAndMachines (CRSP264) | |
| R5.68 | `apps/controller/internal/scheduler/accepting_test.go` TestGateHoldsNewJobsWithTheReasonWhileNotAccepting, TestGateHoldsLightJobsWhilePaused, TestGateDoesNotHoldOnTheBudgetReason, TestPauseNeverCutsAJobThatHoldsASlot; `apps/controller/internal/agent/policy_test.go` TestAutomaticPausesOnBatteryAndNeverCutsARunningJob | built (CRSP75) |
| R5.69 | `apps/controller/internal/scheduler/weights_test.go` TestAdmissionByWeight, TestHeavyWeightBlocksWhileSlotNumberFree, TestUnknownClassDefaultWeight, TestWeightAboveBudgetRunsAlone, TestWeightFitsButLoadNotMeasured, TestWaitWordsNameTheWeight; `apps/controller/internal/scheduler/slots/weights_test.go` | new |
| R5.70 | `apps/controller/internal/scheduler/gate_test.go` TestRenewKeepsTheSlot, TestRenewJobsKeepsListedJobsOnly, TestExpiredLeaseReclaimsTheSlot, TestRenewAfterExpiryIsLost, TestReusedPidCannotStealASlot, TestCrashedHolderSlotIsReclaimedForTheQueue, TestRetriedGateRenewsTheLease; `apps/controller/internal/store/slot_lease_migration_test.go` TestIntegrationSlotLeaseMigrationKeepsHeldSlots | new (dev-standards lesson 4, rule D3) |
| R5.71 | `apps/controller/internal/scheduler/unclean_test.go` TestGateHoldsJobsOfAnUncleanRunner |
| R5.72 | `apps/controller/internal/forecast/forecast_test.go` TestQueueStartRange, TestPassedOverJobHasNoRange, TestRangeDoesNotChangeOrder |
| R5.73 | `apps/controller/internal/runners/slotcap_test.go` TestPlanAddRefusesMoreRunnersThanSlots, TestPeakCountsPoolPlusBusiestRepositoryAndSkipsRegistrationsAndFailed; `apps/controller/internal/doctor/checks/runnerslots_test.go` TestRunnerSlotsWarns |
| R5.74 | `apps/controller/internal/scheduler/facts_test.go` (the go fact carries `queued_at` and `slot_at`) |
| R5.75 | `apps/controller/internal/scheduler/slots/slots_test.go` TestHoldIsCutBelowTheJobTimeout, TestSettingsPrecedence |
| R5.76 | removed (CRSP820, D103): the code task deletes `apps/controller/internal/scheduler/gate_test.go` TestOverBudgetHoldsNewStartWhileAJobRuns; `apps/controller/internal/agent/gate_test.go` (budget reason) | new |
| R5.77 | removed (CRSP820, D103): the code task deletes `apps/controller/internal/doctor/checks/checks_test.go` TestLoadBudgetWarnsWhileJobsRun | new |
| R5.78 | removed (CRSP820, D103): the code task deletes `apps/controller/internal/machines/loadwatch_test.go` TestLoadWatchRaisesAndClearsWithoutFlapping, TestOverBudgetIsStrictAndIgnoresUnknown | new |
| R5.79 | planned, not built: no test yet (OPS66 only measures; `apps/controller/internal/store/insights_peaks_test.go` TestPeaksStoreRunAndKeySummary proves the summary it will read) |
| R6.1 | `apps/controller/internal/hooks/hooks_test.go` TestQuietGateUnderTwoSeconds | `test_load.py` Cache `test_no_sleep_and_delta_from_saved_raw` |
| R6.2 | `apps/controller/internal/scheduler/gate_test.go` TestTwoTakersNeverShareASlot | `test_machine.py` Slots `test_race_two_processes_never_share_one_slot` |
| R6.3 | `apps/controller/internal/scheduler/guard_test.go` TestQueriesHaveDeadline | new |
| R6.4 | `apps/controller/internal/scheduler/gate_test.go` TestSkewedAgentClockKeepsTicket | new |
| R6.5 | `apps/controller/internal/hooks/hooks_test.go` TestHookOverTheAgentSocket | new |
| R6.6 | `apps/controller/internal/hooks/hooks_test.go` TestFailOpen | `test_machine.py` Gate `test_unmeasurable_load_does_not_hold_the_job`; JobDone `test_main_never_fails`; `test_load.py` Cache `test_unwritable_cache_still_works` |
| R6.7 | planned: apps/controller/internal/scheduler/load/platform_test.go TestBuildsWithoutCgo (CI matrix) | new |
| R6.8 | `apps/controller/internal/scheduler/slots/slots_test.go` TestBadValuesKeepDefaults | `test_machine.py` Config `test_defaults_roundtrip_and_bad_values` |
| R5.80 | `apps/controller/internal/jobsize/resolve_test.go` TestResolvePrecedence, TestViewsShowBothOverridesAndSource; `apps/controller/internal/store/jobsizes_test.go` TestIntegrationJobSizesFeedSettings | new |
| R5.81 | `apps/controller/internal/jobsize/scan_test.go` TestScanStacks (19 fixture repositories: Playwright, Vitest, Jest, Go, pytest, Rust, JVM, .NET, services), TestScanFindsNothing | new |
| R5.82 | `apps/controller/internal/jobsize/scan_test.go` TestScanWorkflowFields, TestScanStacks (opaque script), TestParseSizes | new |
| R5.83 | `apps/controller/internal/jobsize/resolve_test.go` TestCostTableEdits; `apps/controller/internal/jobsize/scan_test.go` TestScanStacks; `apps/controller/internal/api/handlers_jobsizes_test.go` TestJobSizeRoutesContract | new |
| R5.84 | `apps/controller/cmd/crsp/jobsize_wiring_test.go` TestSizeTriggerScansEachCommitOnce; `apps/controller/internal/jobsize/resolve_test.go` TestScanRepoResetDropsMeasured | new |
| R5.85 | `apps/controller/internal/jobsize/resolve_test.go` TestReconcileTwoTimes, TestScanRepoResetDropsMeasured | new |
| R5.86 | `apps/controller/internal/jobsize/resolve_test.go` TestNewJobNeverBlocks; `apps/controller/internal/scheduler/slots/weights_test.go` TestWeightOfUsesSizesThenNameClasses | new |
| R5.87 | `apps/controller/internal/jobsize/resolve_test.go` TestViewsShowBothOverridesAndSource, TestSetOverrideValidates, TestCopyLine, TestScanReadsCrspFile; `apps/controller/internal/api/handlers_jobsizes_test.go` TestJobSizeRoutesContract, TestJobSizeRoutesRolesAndUnbuilt; console tests in `apps/controller-console/src/screens` (job sizes) | new |
| R5.88 | `apps/controller/internal/scheduler/slots/weights_test.go` TestWeightOfUsesSizesThenNameClasses; `apps/controller/internal/store/jobsizes_test.go` TestIntegrationJobSizesFeedSettings | new |

| R5.89 | `apps/controller/internal/runners/sizeclass_table_test.go` TestPresetsMatchTheOwnersTables, TestSmallestClassThatFits | new (OPS74) |
| R5.90 | `apps/controller/internal/scheduler/admit/admit_test.go` TestCheckCeilingThenPool, TestFreeNeverBelowZero; `apps/controller/internal/scheduler/admission_test.go` TestAdmissionPoolRoomAndPassing, TestAdmissionMemoryAloneHoldsAJob, TestAdmissionCeilingOfTheRunnerClass; `apps/controller/internal/scheduler/slots/admission_test.go` TestRequirementIsNotCutToTheJobSlotBudget | new (OPS74) |
| R5.91 | `apps/controller/internal/runners/sizeclass_table_test.go` TestValidateRefusesWithTheOwnersWords, TestRunnerClassMustFitThePool, TestNoPoolHoldsASizeIsANote, TestHintsDoNotBlock, TestSaveRefusesARunnerThatNoLongerFits; `apps/controller/internal/runners/sizeclass_service_test.go` TestClassServiceRefusesAndSavesNothing | new (OPS74) |
| R5.92 | `apps/controller/internal/runners/sizeclass_table_test.go` TestLoweringAClassInUseNeedsConfirm; `apps/controller/internal/runners/sizeclass_service_test.go` TestClassServiceChecksRunnersAndLowering | new (OPS74) |
| R5.93 | `apps/controller/internal/scheduler/admit/admit_test.go` TestPromoteByPassesOrByTime, TestPassedCountsOnlyBlockedJobsThatCouldRun, TestExpectedStartFromForecastEnds, TestReservationText; `apps/controller/internal/scheduler/admission_test.go` TestThreePassesReserveAndBlockLaterJobs, TestTenMinutesReserveWithoutPasses, TestReservationEndsWhenItsTicketIsCancelled | new (OPS74) |
| R5.94 | `apps/controller/internal/scheduler/admit/admit_test.go` TestBackfillEndsBeforeOrLeavesRoom, TestBackfillUnknownStartUsesWhatIsHeldNow; `apps/controller/internal/scheduler/admission_test.go` TestBackfillByForecastAndReservedJobStarts | new (OPS74) |
| R5.95 | `apps/controller/internal/memcap/memcap_test.go` TestCgroupWritesTheCapAndSeesTheKill, TestCgroupRefusesNoLimitAndBadID, TestOOMKillsReadsTheCount, TestWatcherStopsATreeOverTheLimit, TestWatcherIgnoresAGoneTreeAndReleasedJobs, TestFakeTripsAndHostPicksTheMechanism; `apps/controller/internal/scheduler/admission_test.go` TestAdmissionPoolRoomAndPassing (cap in the answer) | new (OPS74) |
| R5.96 | `apps/controller/internal/memcap/memcap_test.go` TestOverMemoryTextNamesTheClassToRaise; `apps/controller/internal/scheduler/admission_test.go` TestOverMemoryIsMarkedAndNamesTheClassToRaise, TestOverMemoryNeverLowersTheMeasuredSize | new (OPS74) |
| R5.97 | `apps/controller/internal/scheduler/admit/admit_test.go` TestCanEverRunAndDoctorLine (rule only; the Doctor check is not built) | new (OPS74) |
| R5.98 | `apps/controller/internal/api/handlers_runnerclasses_test.go` TestRunnerClassRoutesContract, TestRunnerClassRoutesRolesAndUnbuilt; `apps/controller/internal/runners/sizeclass_service_test.go` TestClassServiceSavesPresetAndReservationNumbers | new (OPS74) |
| R5.99 | `apps/controller/internal/timers/engine_test.go` TestClockStartDurationsAndRestore, TestPerJobLimitAboveRunTimerIsIgnored, TestRunTimerCancelsTheRun; `apps/controller/internal/timers/settings_test.go` TestFileLimits, TestDefaults; `apps/controller/internal/timers/adapters_test.go` TestHookStartsAndEndsTheClock | new (OPS81) |
| R5.100 | `apps/controller/internal/timers/engine_test.go` TestJobTimerGraceThenStop, TestRunTimerCancelsTheRun, TestStopFailureRetries; `apps/controller/internal/github/cancel_test.go` TestCancelWorkflowRun; `apps/controller/internal/timers/adapters_test.go` TestAgentAndGitHubAdapters | new (OPS81) |
| R5.101 | `apps/controller/internal/timers/engine_test.go` TestJobEndsDuringGrace, TestBothRunOutCancelRunOnly | new (OPS81) |
| R5.102 | `apps/controller/internal/timers/engine_test.go` TestExtendOnce, TestStopNow, TestCancelNowAndExtendRun, TestActionRefusedWhenAuditFails; `apps/controller/internal/timers/adapters_test.go` TestAuditAdapter | new (OPS81) |
| R5.103 | `apps/controller/internal/timers/engine_test.go` TestQueuedAndStartupSweeps | new (OPS81) |
| R5.104 | `apps/controller/internal/timers/settings_test.go` TestSettingsValidation, TestParseKeepsDefaultsForABadSet; `apps/controller/internal/timers/adapters_test.go` TestSettingsStore | new (OPS81) |
| R5.105 | `apps/controller/internal/timers/adapters_test.go` TestStoreAdapterRoundTrip; `apps/controller/internal/store/migrations_test.go` TestIntegrationMigrationsDownAndUp | new (OPS81) |
| R5.106 | `apps/controller/internal/api/handlers_timers_test.go` TestTimerSettingsRoutes, TestTimerActionRoutes, TestTimerRoutesUnbuilt | new (OPS81) |
| R5.107 | `apps/controller/internal/timers/observe_test.go` TestObserveJobWouldStop, TestObserveRunWouldCancel, TestEnforceStopsAndCancels, TestObserveManualButtonsAct, TestObserveReportedOnceAcrossRestart, TestEnforceDefaultsToObserve | new (OPS81) |
| R5.108 | `apps/controller/internal/assign/gate_test.go` TestGatedRunnerTakesTheJobAndNoJITRunnerIsMade, TestObserveModeLeavesTheJITFlowAsItWas, TestGateFailureKeepsTheJobWaitingWithABackoff, TestUnusedGatedRunnerIsStoppedNotDeleted |
| R5.112 | planned (CRSP820): `apps/controller/internal/queueorder` fair share is the default and a weight of 2 gives two turns per round | new |
| R5.113 | planned (CRSP820): `apps/controller/internal/scheduler/room_test.go` TestCheckRoomFitsAndSaysWhyNot (1.5 when measured, 1.0 when measuring, memory never) | new |
| R5.114 | planned (CRSP820): `apps/controller/internal/scheduler/room_test.go` too_large above every machine and above Large | new |
| R5.115 | planned (CRSP820): `apps/controller/internal/scheduler` one wait reason per job, first in the order of the table wins | new |

### Ported tests not in the table above

These dev-standards tests touch the same modules but are not ported here, or go to another spec.

| dev-standards test | Where it goes |
|---|---|
| `test_machine.py` Config `test_machine_dir_env_programdata_and_posix` | Not ported: the machine folder is replaced by SQLite (D1). |
| `test_machine.py` Gate `test_claim_lost_exits_3_and_frees_the_slot`; ShardAndMarker (all but `test_no_cmd_wrappers_ship`); Templates `test_every_ci_job_sets_delivery_shard` | Not ported: the ci-wait marker (D5). The shard name itself is kept in R5.24 and R5.25. |
| `test_machine.py` LocalHeavy (7 tests); `test_load.py` Classify, Refusal, Hooks, Schema, Dl54HeavyHolderTests, Dl54HooksJsonTests; `test_dl253_heavy_release.py` | Not ported: Claude Code tool-call guard (D6). |
| `test_machine.py` DoctorMachine (6), DoctorHookAndPush (6); `test_load.py` DoctorRunner (4); `test_doctor.py` `test_not_windows_or_not_ps1_skips`; `test_dl310_windows_runner.py` `test_another_machine_folder_warns` | Doctor spec: hook, machine and slot checks. |
| `test_dl310_windows_runner.py` `test_content`, `test_the_script_rewrites_the_env_every_run_even_without_registering` | Runners spec: Windows service setup. |
| `test_dl118_rearm_unstoppable.py`; `test_dl289_refresh_drain.py` (except `test_hooks_still_exec_their_python`) | Runners and operations specs: watchers and drain. |
| Other `test_*pool*.py` (images, layers, tool cache, browsers, sizing caps, routes) | Machines, runners and caching specs. |

## 10. Decisions

| ID | Question | Chosen | Date |
|---|---|---|---|
| D1 | Where do slots, tickets and the slot log live? | In the controller's SQLite tables, not lock files in a shared folder. A take is one transaction (decision 0001). | 2026-11-14 |
| D2 | Who judges whether a holder is dead? | The agent of the holder's machine judges the process; the controller judges ages on its own clock. This replaces "same host only" (learning 2). | 2026-11-14 |
| D3 | The order of service | Repository priority, then event class, then fair share, then queued time. Proposed; the owner confirms (section 11). | 2026-11-14 |
| D4 | A repository at its parallel limit | Its ticket is passed over, not the whole queue held. | 2026-11-14 |
| D5 | The ci-wait marker and claim-lost exit 3 | Not ported. They serve the dev-standards cloud fallback, which this product does not have. | 2026-11-14 |
| D6 | `load_guard.py` | Only its rules are ported: hold new work, never kill, fail open, a project may lower but never raise. The tool-call classifier is not. | 2026-11-14 |
| D7 | CPU smoothing | Two readers, two rules, both built. The one-shot hook reader (this spec, R5.42) takes the mean of up to 3 samples in 30 s. The agent's sampler (machines R5.16) samples every 5 s and decides on the median of the last 5. The median of 5 samples 1 s apart is for sizing (R5.47). | 2026-11-14 |
| D8 | Gate when the load cannot be measured | Fail open, as in the source. | 2026-11-14 |

## 11. Not built yet

Built in CRSP610 (Part 4 port): the queue order `shortest_first` (R5.109) and the re-run and cancel routes (R5.110). The console screens that use them are separate tasks.

Built in CRSP21 (M1): the slot queue, the gate, the job hooks, the dead-holder and age rules, the slot log, the load probe and the status and free-stale handlers. Still open:

- M2: the scale-set demand signal (R5.51). Built in CRSP50: the sizing read (R5.47) and the slot for an ephemeral runner on one machine (R5.50); the cgroup v2 read (R5.44) is M1 in the agent's sampler.
- M3: placement across machines (R5.48, R5.49), the liveness judge for holders on other machines (R5.32), maintenance windows (R5.55, R5.57).
- The webhook and poll intake of GitHub jobs (R5.52, R5.53) and the other `job_queue` follow-ups (R5.54) belong to github-integration and the agent link.
- The agent side of the hook socket (`hooks.Serve` is the protocol; the agent wires it to its controller stream), the `crsp slots` commands and the console views belong to the agent, CLI and web-console features.
- The order setting (R5.10a): the queue (`slots`) and the wait-reason code do not read `getQueueSettings` yet; the order, fair share and the no-runner wait are stored and shown, not applied.
- A hook-side wake on a freed slot: the engine's `Wake` is built; the agent stream that forwards it is not.

Open owner questions:

1. Order of service: should repository priority come before the event class (ready pull request or default branch first), as D3 proposes, or after it? Built as D3 proposes.
2. Placement: should cache warmth only break ties (R5.49), or win when free capacity differs by less than one slot?
3. R5.50 (CRSP50): an ephemeral runner's slot is a `ci` job slot, so it counts against the same limit as a gate. Built so. Alternative: a separate ephemeral slot kind.
4. Quiet hours: dropped (OPS51, R5.56).

## 12. Code map

Source: `apps/controller/internal/scheduler/slots/config.go`, `apps/controller/internal/scheduler/slots/order.go`, `apps/controller/internal/scheduler/slots/kinds.go`, `apps/controller/internal/scheduler/slots/holder.go`, `apps/controller/internal/scheduler/slots/event.go`, `apps/controller/internal/scheduler/slots/types.go`, `apps/controller/internal/scheduler/slots/jobs.go`, `apps/controller/internal/scheduler/engine.go`, `apps/controller/internal/scheduler/gate.go`, `apps/controller/internal/scheduler/release.go`, `apps/controller/internal/scheduler/status.go`, `apps/controller/internal/scheduler/placement.go`, `apps/controller/internal/load/sizing.go`, `apps/controller/internal/scheduler/load/parse.go`, `apps/controller/internal/scheduler/load/sample.go`, `apps/controller/internal/scheduler/load/top.go`, `apps/controller/internal/hooks/client.go`, `apps/controller/internal/hooks/gate.go`, `apps/controller/internal/hooks/jobdone.go`, `apps/controller/internal/hooks/command.go`, `apps/controller/internal/hooks/wrappers.go`, `apps/controller/internal/store/schedstore.go`, `apps/controller/internal/api/handlers_jobs.go`

- `apps/controller/internal/scheduler/slots`: settings, order of service, light and heavy match, holder rule, event class, row types and the `Store` seam.
- `apps/controller/internal/scheduler`: the engine: gate, beat, cancel, release, reconcile, sweep, free stale, status, and the sweeper loop.
- `apps/controller/internal/scheduler/load`: parsers, the sample cache, published load and the probes per OS.
- `apps/controller/internal/hooks`: the `crsp hook` commands, the gate loop, the job-completed hook, the agent socket protocol and the wrappers.
- `apps/controller/internal/store/schedstore.go`: the SQLite side of `Store`, and the jobs reads.
- `apps/controller/internal/api/handlers_jobs.go`: listJobs, getJob, listSlots, freeStaleSlots.
- `apps/controller/internal/scheduler/admit`: admission, passes, the reserved job and backfill (pure); `apps/controller/internal/scheduler/admission.go` wires it into the gate; `apps/controller/internal/store/schedadmit.go` and migration `00037_admission.sql` keep its state (OPS74).
- `apps/controller/internal/memcap`: the memory cap per job behind one interface (cgroup, job object, watcher, fake); `apps/controller/internal/runners/sizeclass_table.go` and `sizeclass_service.go`: the class table, presets and save rules; `apps/controller/internal/api/handlers_runnerclasses.go`: the routes (OPS74).
- `apps/controller/internal/jobsize`: the scan, the stack and cost tables, the precedence and the 2x reset (OPS67); `apps/controller/internal/store/jobsizes.go` keeps its rows; `apps/controller/internal/api/handlers_jobsizes.go` serves them; `apps/controller/cmd/crsp/jobsize_wiring.go` starts the scan from job events.
- `apps/controller/internal/timers`: crsp's job and run timers (OPS81): settings and their check, the `.crsp.yml` override, the grace engine over interfaces (agent, GitHub, audit, store, clock), the adapters and the API service; `apps/controller/internal/scheduler/lifecycle.go` tells it when a job starts and ends; `apps/controller/internal/github/cancel.go` cancels a run; `apps/controller/internal/store/timers.go` and migration `00039_timers.sql` keep the clocks; `apps/controller/internal/api/handlers_timers.go` serves them; `apps/controller/cmd/crsp/timers_wiring.go` wires them.

Planned, not built: `demand.go`, `windows.go` (M2 and M3); placement across machines (R5.48, R5.49). Built in CRSP50: `placement.go` (one machine). The tables are those of `apps/controller/internal/store/migrations/00006_scheduling.sql`.

## Design-system proof

A rule this spec cites is proven by a test that exists. A rule whose guard is still `none yet` (ux-rules.md) is held by the follow guard, which fails when the rule table is malformed or a citation does not resolve.

Proof: UX-6, UX-14, UX-19, UX-26, UX-28, UX-29, UX-34, UX-41, UX-52, UX-53, UX-58, UX-62 `scripts/design/design-system-follow.test.ts`
Proof: UX-17 `e2e/tests/web-console/ux-routes.spec.ts`
Proof: UX-38 `scripts/design/wizard-behaviour.test.ts`
