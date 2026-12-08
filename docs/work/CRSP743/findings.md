# CRSP743 findings: idle pool runners burn ~20 cores

Work from code and public sources only. The pool was stopped at 21:44 on 07 Dec, so nothing here was measured on the live machine. Every cause below needs the confirm step on the owner's PC.

## What was seen (07 Dec 21:30)
- `crsp-persistent-pool` up 3 h, no job. 17 `Runner.Listener`, each ~1.2 core, almost all **kernel** time, in the .NET Timer and Finalizer threads.
- `sleep 5` in the container at 44% CPU. `vmmemWSL` at 62% of host CPU.
- 8 workflow runs stuck "queued", cannot be cancelled.

## Causes, ranked by evidence

### 1. (most likely, root) WSL2 VM timer/clock is broken, usually after the host sleeps or resumes
Evidence:
- `sleep 5` does no work. It only arms one timer and waits. A sleeping process at 44% CPU means the cost is in the kernel's timer and clock path, or the VM's CPU accounting is wrong. Neither one comes from crsp or the runner.
- The CPU is kernel time, in the .NET **Timer** thread, which only waits on the clock, and the **Finalizer** thread, which is idle with no job. The managed code is not busy; waiting on the clock costs the CPU.
- `vmmemWSL` (the whole VM) at 62% of the host: the load is VM-wide, not inside one cgroup.
- Public reports of the same pattern:
  - WSL issue #9429, "WSL Becomes Non Responsive, Uses High Amounts Of CPU & Memory": users tie it to the host sleeping or hibernating. One `perf` trace is dominated by `hv_ce_set_next_event`, `asm_sysvec_hyperv_stimer0` and `read_tsc`, and `/proc/interrupts` shows a high count of "Hyper-V stimer0" interrupts. Users report that `wsl --shutdown` clears it. https://github.com/microsoft/WSL/issues/9429
  - WSL issue #11790, "clock skew in wsl2": the guest clock runs up to ~7% fast on every clocksource. https://github.com/microsoft/WSL/issues/11790
  - WSL issue #14072: the guest marks the TSC unstable at boot under Hyper-V and moves to `hyperv_clocksource_tsc_page`. https://github.com/microsoft/WSL/issues/14072
  - Microsoft Q&A "High CPU usage for vmmem": users say it starts after the laptop wakes from sleep. https://learn.microsoft.com/en-us/answers/questions/1191897/high-cpu-usage-for-vmmem
- No Microsoft statement gives the root cause. This is the best fit for the symptoms, not a proven cause.

Mechanism (hypothesis): after resume, the Hyper-V synthetic timer (stimer0) fires far too often, or the clocksource falls back to one that traps to the hypervisor. Every `clock_gettime` and timer re-arm then becomes a costly VM exit. A .NET runtime re-arms its timer and finalizer waits often, so with 17 runtimes each one burns about a core.

Confirm on the owner's PC (the console runs these through the agent, in the WSL distro that hosts the Docker engine; the owner types nothing):
- `cat /sys/devices/system/clocksource/clocksource0/current_clocksource` and `.../available_clocksource`. Expected: `hyperv_clocksource_tsc_page`. Bad: `hyperv_clocksource_msr`, `hpet`, `acpi_pm`, or `tsc` after a "Marking TSC unstable" line.
- `dmesg | grep -iE 'clocksource|tsc|hv_stimer|watchdog'`: look for "Marking clocksource ... as unstable" or "Switched to clocksource" after boot time.
- Two reads of `grep -i stimer /proc/interrupts`, 10 s apart. An idle VM gets a few hundred per CPU per second. Tens of thousands means a timer storm.
- `cat /proc/stat` twice, 10 s apart. Compare the `system` column with `user`.
- On Windows (agent, PowerShell): `Get-WinEvent -FilterHashtable @{LogName='System';ProviderName='Microsoft-Windows-Kernel-Power';Id=42,107} -MaxEvents 10`. Check whether the last sleep or resume comes before the time the CPU went high.
- Test of the cause: restart only the pool container (`docker restart crsp-persistent-pool`). If the CPU comes back high with no job, the cause is in the VM, not the runners. Then `wsl --shutdown` and start Docker again; if idle CPU is ~0, cause 1 is confirmed.

Fix:
- Now: restart WSL (`wsl --shutdown`, then the engine starts again). This stops every WSL distro, so the console must say so and must wait until no job runs. Restarting only the runners or the container does not help if cause 1 is the cause.
- Lasting: when the confirm step shows a wrong clocksource, crsp offers to pin one in `.wslconfig` under `[wsl2]` with `kernelCommandLine = clocksource=hyperv_clocksource_tsc_page`. Pinning works on some machines and fails on others (see #11790), so crsp only offers it after the confirm step, and Doctor checks the result.
- Doctor check (below): find it within N minutes instead of hours.

### 2. (confirmed in code, multiplies the damage) the persistent pool can run without any CPU cap
Evidence (code):
- `PersistentRunArgs` adds `--cpus` only when `Limits.CPUs > 0` and never passes a cpuset (`apps/controller/internal/backend/container/persistent.go`).
- `DefaultConfig` has `Limits{}`, which means no cap until a runner spec brings the machine's pool size (`container.go`).
- The pool is created once, by the first `StartPersistent`, with `limitsFor(r)` of **that** runner. It is not created again when the pool size changes later. A pool created before the pool size was known runs uncapped forever.
- **Bug, fixed on this branch:** a switch of the pool to a new image (`swap` in `refresh.go`, used by layer add, image refresh and crsp update) took its caps from `rec.limits`. That value is in memory only, so after a controller restart it was nil, and the new pool started with **no `--cpus` and no `--memory`**. The test `TestSwapKeepsThePoolCaps` reproduced it: caps `0 0` before the fix.
- 17 × 1.2 = ~20 cores is only possible when the container's cap is above 20 CPUs or it has none. A pool size on a normal PC would have held it at that size.

Confirm: `docker inspect crsp-persistent-pool --format '{{.HostConfig.NanoCpus}} {{.HostConfig.Memory}} {{.HostConfig.CpusetCpus}}'`. A value of `0 0` means no cap.

Fix:
- On this branch: a swap reads the old container's caps (`HostConfig.NanoCpus`, `HostConfig.Memory`) and keeps them when the controller remembers none.
- Still open: a pool whose caps differ from the machine's pool size should be created again with the right caps, only while it has no job. Proposed next task, not done here.

### 3. (amplifier, by design) 17 listeners in one container
Each listener is a full .NET runtime with its own timer and finalizer threads. In a healthy VM an idle listener costs almost nothing: it long-polls GitHub and sleeps. Under cause 1 the cost is per runtime, so 17 listeners make it 17 times bigger. The runner's own `safe_sleep.sh` only busy-waits when `sleep`, `ping` and `read -t` are all missing (https://github.com/actions/runner/blob/main/src/Misc/layoutroot/safe_sleep.sh). The base image has `sleep`, so that path is ruled out.

### Ruled out or unlikely (code read)
- crsp loops in the container: `pool-supervisor.sh` ticks every 5 s and only reads files (`kill -0`, `cat`). It scans `/proc/*/cmdline` only while a `.restart` marker waits. `list.sh` and `report.sh` run on controller calls. None of them tails a log per runner. They cost far less than 1 core and none runs inside a `Runner.Listener`.
- crsp does not write any WSL kernel or clock setting. It only reads `.wslconfig` (`internal/agent/wslconfig.go`).
- The job-started load gate (`internal/hooks/gate.go`) runs only when a job starts, not while idle.

## Doctor check design: `runner.idle_cpu`
- **Data:** the agent samples each persistent runner's `Runner.Listener` process (utime and stime from `/proc/<pid>/stat` inside the pool, through `docker exec` and a new read-only `cpu.sh` next to `list.sh`) every minute, and also reads the container's total from `cpu.stat`. Store a rolling 15-minute window for each runner. Add the VM-wide `system` share from `/proc/stat` and the stimer0 rate.
- **Rule:** a runner with no job (no busy file, no `Runner.Worker`, the same test as `runner_idle` in the supervisor) whose listener stays above **25% of one core** for **10 minutes** → Warn. When at least 3 idle runners are flagged at once, or a process that should be idle (the supervisor's `sleep`) shows CPU → Fail, with the cause "the WSL VM's timer" (cause 1).
- **Fix buttons:**
  1. Single runner → "Restart this runner": write `<n>.restart` (the supervisor already restarts the runner only while it has no job).
  2. VM-wide pattern → "Restart WSL": the agent runs `wsl --shutdown` and starts the engine again. It waits until no job runs and says that every WSL distro stops. If the confirm step shows a wrong clocksource, the console offers the `.wslconfig` pin with a WSL restart.
  3. A pool with no cap (cause 2) → shown in the same check: "The pool has no CPU cap", Fix: create the pool again with the machine's pool size while it has no job.
- **Not implemented**, because the brief says to stop at the design unless the fix is clear. Cause 1 is not confirmed on the machine, and the check needs a new agent sample path (exec script, storage, API field, console words in `content`). That is a feature task of its own (`medium`, about 45 to 60 min of agent work) and belongs to the next release, after the owner runs the confirm step.

## Stuck "queued" runs that cannot be cancelled
What holds them (code and public behaviour):
- GitHub keeps a queued job for a self-hosted label while no matching runner is online, for up to 24 h. After that the job fails.
- A job that GitHub already **assigned** to a listener (the listener took the job message, and with the VM storming the worker never started or never reported) is held by that runner's session. A normal cancel waits for that runner to acknowledge. The runner is stopped, so the cancel cannot finish and the run looks stuck.
- The listener gate (`internal/listenergate`) keeps gated listeners off until admission admits a job. In enforce mode a job for a gated runner waits "queued" on purpose until crsp has room. With the pool stopped, nothing admits it. (The gate starts in observe mode; check the `enforce` setting.)

What releases them:
1. Start the pool again on a healthy VM. The listeners reconnect, acknowledge the cancel, or run the job.
2. Or force-cancel each run through the REST API: `POST /repos/{owner}/{repo}/actions/runs/{run_id}/force-cancel` (GitHub docs, "Force cancel a workflow run"). crsp can do this from the console, for the owner's repositories only.
3. Or remove the stale runner registration that holds the job. That frees the job, but the runner then has to register again (R5.152 path).
- Proposed: the console's Jobs page offers "Force cancel" on a run that is queued or cancelling for more than 10 minutes while no runner of its labels is online.

## Summary
- Most likely root: the WSL2 VM's timer or clock after the host sleeps (not confirmed; confirm commands above).
- Confirmed and fixed: a swap of the persistent pool after a controller restart dropped the CPU and memory caps.
- Open: the pool is never created again for a changed pool size; the Doctor `runner.idle_cpu` check (design above); "Force cancel" for stuck runs.
