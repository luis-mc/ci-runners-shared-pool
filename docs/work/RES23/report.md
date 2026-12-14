# RES23: how CRSP should create and offer runners

Research and design only. No code change. Date: 2026-12-14.

Scope: how the pool should create runners and offer them to users, so that setup is simple and the machines are used well.

Sources inside the repository are cited as spec IDs or `file:line`. Code paths are relative to `apps/controller/internal/`. Outside sources are listed with URLs in section 9. Some outside facts come from search summaries of official pages, because `docs.github.com` could not be fetched from the research session. Those facts are marked *(unverified)*.

## 1. Summary

- **Linux: make ephemeral the default for every repository.** Keep persistent as an opt-in for one case: a private repository with a measured warm-cache win. Fix the cache story first (section 5.7), because that is the main thing persistent buys today.
- **Windows and macOS: keep persistent for now.** A real per-job sandbox there waits on the Hyper-V VM and macOS VM backends (spec R5.28, R5.29). A Mac can run at most 2 VMs at once.
- **The user decides capacity, not runners.** Per machine, the user sets a budget and which systems it serves. CRSP creates ephemeral runners on demand, per job, at the job's size. Rename "Add runners (Ephemeral)" to "Jobs at once" or remove it.
- **Read the repository's needs to set things up.** When a repository is added, CRSP already scans its `runs-on` (github-integration R5.119, R5.120). Use that to suggest the missing setup in one Review step. Never create persistent runners silently.
- **Sizes are limits per job, packed onto the machine's measured budget.** Small warm pool only where starting is slow. Fair share by repository. Always explain why a job waits.
- **A real gap was found.** The ephemeral matcher refuses the size labels `cpu=N` and `ram=N` (`demand/demand.go:584-588`). Scheduling R5.67a says those labels are supported. So a job that asks for a size never gets an ephemeral runner. See follow-up F1.

## 2. Current state (what exists today)

### 2.1 Runner kinds and backends

| Fact | Where |
|---|---|
| The user picks Type (Persistent or Ephemeral) in Add runners step 1. The default is Ephemeral while any public repository uses the pool, otherwise Persistent. | runners R5.1 (owner decisions D93, D94) |
| Ephemeral is refused on any system but Linux. | `runners/service.go:399-401` |
| Ephemeral needs the container backend allowed on the machine. It is off by default. | `runners/service.go:402-407`; R5.27 |
| Backend order, best first. Linux: firecracker, kvm (with `/dev/kvm`), podman, docker, persistent. Windows: hyperv, wsl2, docker, persistent. macOS: tart, persistent. | `backend/choose.go:11-24`; decision 0003 |
| Built backends: persistent services on all 3 systems, and Docker containers on Linux and WSL2. The VM and microVM backends are specified or partly built. | R5.13 to R5.24, R5.27 to R5.30 |
| A persistent Linux runner on Windows is one long-lived pool container with a supervisor. Hooks clean `/tmp` and `_work` between jobs. | R5.93 |
| Persistent runners have cache folders with quotas: tools 20 GiB, Rust 40 GiB. | R5.39; caches R5.36 to R5.39 |
| Pool runner model. The user adds runners per machine, never per repository. The controller keeps a hidden registration per pool runner and per opted-in repository. | R5.88 (D30, D31) |

### 2.2 Sizes

| Fact | Where |
|---|---|
| There are 4 size classes: small 2 CPU / 4 GiB, medium 4/8, large 8/16, xl 16/32. The default is medium. | `runners/sizeclass.go:22-38`; R5.71 |
| The table is editable, with presets Standard, Compact, Memory-heavy and Custom. | `runners/sizeclass_table.go:14-52`; scheduling R5.89 |
| A class is the ceiling of a job. It is also the hard memory cap of that job. | scheduling R5.90, R5.95; `memcap` |
| A job can ask for a size in 2 ways: a size variable `CRSP_RUNS_ON_<OS>_<SIZE>`, or free labels `cpu=N` and `ram=N`. | scheduling R5.67, R5.67a; `sizelabel/sizelabel.go:17-28` |
| **Gap.** The demand matcher accepts only `self-hosted`, `linux`, the arch, `docker`, `ephemeral` and the pool label. Any other label returns "label X is not offered by a container runner". | `demand/demand.go:554-590` |

### 2.3 How runners come to exist

| Fact | Where |
|---|---|
| **Persistent runners:** only from a user plan. | `POST /runner-plans`, `runners/service.go:335`, `:771-785` |
| **Ephemeral runners:** created on demand, one per queued job, as a JIT container. The jobs come from the REST poller (every 15 s, backing off to 5 min) or from the scale set. | `demand/demand.go:336`, `:452`; `runners/jit.go:67-130`; github-integration R5.37 |
| An "ephemeral runner" the user adds is only a **ceiling slot**: how many may run at once on that machine. With zero slots, nothing ever starts. | R5.92; `runners/ephemeral.go:37-55` |
| A machine has job slots (default 2) and a load budget (CPU 60 %, memory 85 %). | scheduling R5.1; `scheduler/slots/config.go:60-62` |
| Warm-pool code exists: `assign/warm.go` and `scheduler/warm.go` (WarmMaxAge 15 min). No production wiring of `assign.Controller` was found. | `assign/warm.go:22-60`, `scheduler/warm.go:13` |
| There is no min or max runner setting per system. | not found |
| Turning the pool on for a repository creates **no runner**. It writes the `CRSP_RUNS_ON_*` variables, syncs and checks. | `repos/plan.go:116-137`, `:434-460` |

### 2.4 Fit, needs and explanations

| Fact | Where |
|---|---|
| **runner-fit.** It computes what one runner of a size reserves, what is held, how many more fit (`fits_more`), and a recommended count. The recommendation is the 7-day peak of jobs at once, or 2 with no history. The add refuses a count over `fits_more` with 409 `runners_do_not_fit`. The basis is `measured` (24 h of samples), `measuring` or `unknown`. | R5.218; `runnerfit/runnerfit.go:202-250`; `poolsize/budget.go:23-27` |
| A persistent runner reserves its whole size, even when idle. An ephemeral ceiling slot also reserves one size. | R5.218(a) |
| There is no overcommit. | not found in code |
| **Needs scan.** It reads workflow files and `CRSP_*` variables. It resolves `runs-on` (string, list, `labels`, matrix, `vars`, `fromJSON`) and finds container needs, the system, the arch and the size. Each need gets one status and one next step: `needs_runner`, `needs_fix` (set variable) or "switch to crsp runners" (the runs-on pull request). | github-integration R5.119, R5.120, R5.121, R5.107 |
| **Doctor.** `repo.vars.runner`: "No online runner carries the labels of <var>". `workflow.labels`: the same for workflow label sets, with file and line. | `doctor/checks/repo.go:241-290`, `:388-440`; doctor spec lines 400, 407 |
| **Observability.** A job's wait reason, for example "waits: no online runner carries labels [...]". | observability spec |
| **Public repositories** default to `ephemeral_only`, and fork pull requests are guarded. | github-integration R5.60; `repos/plan.go` ActPoolOn |
| **Hosted fallback** is per repository and off by default. Overflow targets are owner rules, and an AWS EC2 overflow is proposed. | github-integration R5.42; `repos/fallback.go`; aws-overflow spec (PROPOSED) |
| **Pool label.** The default `crsp-home` is carried by every runner and written into `CRSP_RUNS_ON_*`. | runners R5.178; `poolname/name.go:20` |

**In one line:** CRSP already has the parts for "the needs drive the runners": the needs scan, the per-job JIT path and runner-fit. But the user still thinks in runners (count, kind and size per machine), while the system really runs jobs.

## 3. The owner's questions

### Q1. Should Persistent and Ephemeral be offered for every system and setup?

**What persistent buys.**

- Warm tool caches and build caches on local disk. Rust `target/`, `node_modules` and the toolchain store are kept between jobs.
- No container start per job, so about 2 to 10 s less per job.
- Long-running services that were already started.
- On Windows and macOS, it is the only built option today.

**What persistent costs.**

- State leaks between jobs and between repositories. R5.88 shares one pool runner across every opted-in repository.
- Unsafe for public repositories. A fork pull request runs code on your machine, and GitHub advises against self-hosted runners for public repositories (S5).
- Cleanup work: a dirty `_work` (R5.213), leftover processes (R5.214, R5.216) and profile folders (R5.215).
- A persistent runner holds its whole size reserved while idle (R5.218(a)). So it wastes capacity.
- Most of the hard incident specs from R5.209 to R5.218 are about the persistent pool container.

**What ephemeral buys.**

- A clean environment per job.
- The same model GitHub-hosted runners use: a fresh VM per job (S3).
- Self-healing: there is nothing to clean or restart.
- Capacity is held only while a job runs.
- ARC scale sets and the Philips module both default to, or strongly suggest, ephemeral runners (S1, S6).

**What ephemeral costs.**

- A cold cache unless caches are shared outside the container. The caches feature already has read-only tool and dependency stores (R5.80, caches).
- The start time of each job.

**By system.**

| System and setup | Ephemeral feasible today? | Persistent needed? | Recommendation |
|---|---|---|---|
| Linux, Docker or Podman | Yes (built) | Only for a measured warm-cache win on a private repository | **Ephemeral default.** Persistent is an "advanced" opt-in per repository, never preselected. |
| Linux with KVM | Later (microVM, R5.30) | No | Ephemeral. The microVM becomes the stronger isolation for public repositories. |
| Windows host, Linux jobs (WSL2 Docker) | Yes (built, R5.47) | No (same as Linux) | Ephemeral default. |
| Windows jobs | No. Hyper-V VM per job is M4 (R5.28). Hyper-V isolated containers are built (R5.65) but cannot run desktop toolchains, and job containers need Linux (S7). | Yes, for now | Persistent with its strong hygiene. Offer "ephemeral (VM)" only once R5.28 lands. Tell public repositories that Windows jobs fall back to hosted. |
| macOS | No. The VM backend is partly built (R5.29), with Apple's limit of 2 VMs per Mac (S8). | Yes, for now | Persistent. Later, ephemeral VM with at most 2 at once. Never offer a count above 2. |

**Recommendation.**

- Do not show the Persistent/Ephemeral choice as a first-step question at all.
- Show a per-system line instead: "Linux jobs run in a fresh container each time" or "Windows jobs run on a kept runner (cleaned between jobs)".
- Offer persistent on Linux only from a repository's page, as "Keep caches between jobs (private repositories only)".

**Why.** One safe default removes a decision the user cannot judge well. It also removes the costly state leaks, and it frees idle capacity.

### Q2. How are types and sizes offered, and how should they be?

**Today.** The user picks System, Type, Machine, Count, Size (default medium) and labels in Add runners. The size table has 4 classes and 4 presets. Jobs ask for a size through `CRSP_RUNS_ON_<OS>_<SIZE>` variables or `cpu=`/`ram=` labels. So the user meets 3 vocabularies: runner count, size class, and job labels.

**Options.**

| Option | For | Against |
|---|---|---|
| A. Keep it as it is | Nothing to build | Many choices. The count means "standing runners" for persistent but "ceiling" for ephemeral (R5.92). |
| B. Size belongs to the job, not the runner | Matches what actually runs. Ephemeral containers are sized per start. | Persistent runners still need a fixed size. |
| C. Fixed tiers named for GitHub's hosted sizes | Familiar | Not tied to this machine's real room |

**Recommendation: B, with plain words.**

- The machine page shows one setting, **"Use up to N CPUs and M GiB for CI"**. That is the existing pool size (machines R5.58, R5.71) with the measured recommendation. It also shows the systems the machine serves.
- Jobs get **"Standard" (medium)** unless their workflow asks for more.
- The size words go in `content`: "Small (2 CPU, 4 GB)", and so on.
- The size table stays an advanced setting.
- Persistent runners (Windows and macOS) keep one size, chosen by runner-fit's recommendation. That is the only place a size is picked at add time.

**Why.** Fewer decisions, and the numbers are the machine's own.

### Q3. Pre-create runners, create them on demand, or a mix?

**What others do.**

| Tool | Model | Warm pool | Routing |
|---|---|---|---|
| ARC scale sets (S1, S2) | Ephemeral per job. A listener long-polls for job assignment. Desired count = min(maxRunners, minRunners + jobs). | `minRunners` idle runners | The scale-set name. Several labels since 0.14 (March 2026). |
| GitHub larger runners (S3, S4) | Fresh VM per job; GitHub autoscales up to a max concurrency | Managed by GitHub | Runner name or label. Groups gate access. |
| Philips / github-aws-runners (S6) | `workflow_job` queued webhook scales up; a lambda scales idle runners down | `pool_config` on a cron, ephemeral org runners only. `idle_config` for persistent runners. | Label matchers, with an exact-match option checked first |
| garm (S9) | Providers create ephemeral runners | `min-idle-runners`, `max-runners` per pool | Pool labels |
| RunsOn (S10) | One EC2 instance per job | No | Labels in `runs-on` carry the size and image |

**CRSP today.** A mix by accident. Persistent runners are pre-created and reserve their size. Ephemeral runners are on demand, but behind user-made ceiling slots.

**Recommendation: on demand by default, plus a small warm pool only where starting is slow.**

- **Linux containers: pure on demand.** The start time of a container from a local image is seconds. The cost of a warm runner is a reserved size. Wire the existing scale-set listener (github-integration) first, and the poller as fallback.
- **Ceiling = the machine's budget**, not a user count. The number of jobs at once comes out of packing (Q5), capped by job slots.
- **Warm pool `min_idle` per system, default 0.** Turn it on for VM backends (Windows VM, macOS VM), where a start takes 20 to 60 s or more (`runners/jit.go:193-200`). Reuse `scheduler/warm.go` instead of writing new code. A warm runner ages out after 15 min (it exists).
- **Persistent runners stay pre-created**, because they are by nature. Their count = runner-fit's recommendation (the 7-day peak of jobs at once, R5.218(d)).

**Why.** This is the industry pattern: scale from zero with an optional floor. It also uses CRSP's existing parts, and it frees capacity that idle persistent runners hold.

### Q4. When a repository is added, should CRSP create the missing runners automatically?

**Today.** The needs scan runs on pool-on (R5.119). The Review shows each need's status (R5.120). The next step "Add this runner" opens Add runners prefilled. Nothing is created automatically.

**Options.**

| Option | For | Against |
|---|---|---|
| A. Silent auto-create | Zero clicks | Changes the user's machines without a yes. Breaks the "Review before change" rule (R5.1 step 3). Could fill a machine. |
| B. Suggest in the same Review, one yes | One click. The user sees what happens. | Needs a plan that spans repository and machine |
| C. Manual, as today | Safe | Extra screens. The user must translate labels into runners. |

**Recommendation: B.** The pool-on Review lists each need, with one line each:

- **Linux needs** are served by the on-demand container path. Nothing is created. The line says "Linux jobs: run in a fresh container on <machine>, up to N at once."
- **Windows or macOS needs with no runner** propose "Add 1 persistent <system> runner on <machine> (size from runner-fit)". It is checked when exactly one machine fits, and unchecked with a choice when several fit.
- **Ambiguous labels.**
  - A custom label no runner carries, such as `gpu` or a project label: show "needs fix". Offer the runs-on pull request (R5.107) or the variable fix (R5.121). Never invent a runner label: R5.36 keeps labels generic.
  - Matrix values that resolve to several systems: list one need per system.
  - Values that cannot be resolved, such as an expression from `inputs`: say "cannot tell", and point to the doctor.
- **A system the pool lacks** (macOS with no Mac): say "No machine can run macOS jobs. They wait unless Hosted fallback is on." Offer to turn hosted fallback on for that system only, or Add a machine.
- **GitHub-hosted labels** (`ubuntu-latest`): keep the existing "Switch to crsp runners" pull request (R5.119).

**Why.** It is one Review with a yes, so the user keeps control. Linux needs no runner object at all, so most repositories need zero runner decisions.

### Q5. Few runners of fixed sizes, but repositories ask for other sizes. How should CRSP adapt?

**Today.**

- Persistent runners reserve fixed sizes.
- An ephemeral slot reserves one size.
- Scheduling picks the smallest runner that fits (R5.71).
- Two checks run before a job starts: within the class ceiling, and within free pool CPU and memory (scheduling R5.90).
- runner-fit counts declared sizes, not use. There is no overcommit.

**Options, with the recommendation for each.**

| Lever | Recommendation | Why |
|---|---|---|
| **Sizes: limits or reservations** | **Admission by declared size, cap at the class (limit). Do not reserve while idle.** | Idle reservations waste the machine. The memory cap (R5.95) already protects the host. |
| **Resizing ephemeral containers per job** | **Yes: start each container at the job's size** (from `CRSP_RUNS_ON_<OS>_<SIZE>`, `cpu=`/`ram=`, or the needs scan default). Fix F1 first. | It is the cheapest win. The container is new anyway. |
| **Bin-packing** | **Best fit on one machine** (fewest leftover CPU and memory). Do not move running jobs. | It keeps big holes free for big jobs. It is simple. |
| **Overcommit with measured use** | **CPU: allow up to 1.5x the declared CPU sum when the basis is `measured`. Memory: never overcommit.** Use the p95 of each job from `ReportUsage` (R5.12) to suggest a smaller size per job. | CPU contention only slows a job. Memory pressure kills it, or the user's own work. |
| **Queue priority** | **Keep the existing order of service.** Let a smaller job pass a large one that cannot fit (R5.90 already does this). Add aging so a large job is not starved: after N minutes, hold new small starts until it fits. | Avoids starvation without a priority UI. |
| **Fair share between repositories** | **Round-robin by repository** when several repositories wait, with an optional weight per repository, default equal. | One busy repository cannot fill the pool. |
| **Spreading across machines** | **Pack first, spread on a tie.** Prefer the machine with the warm image and cache. Never send a job to a machine whose basis is `unknown`. | Packing keeps a machine free for big jobs. Cache affinity saves time. |
| **Persistent runners that are too small** | **Show "jobs of size large wait: no large runner on Windows"** with one fix (add, or change size via `CheckSizeChange`, R5.218(g)). | It explains instead of silently waiting. |

### Q6. Labels and runs-on mapping

- Keep the generic label rule (R5.36): `self-hosted`, system, arch, capability labels, size, and the pool label (`crsp-home` by default).
- Workflows read `fromJSON(vars.CRSP_RUNS_ON_<OS> || '"ubuntu-latest"')`. That gives a built-in hosted fallback when the variable is not set. Keep this as the one recommended form (R5.107).
- **Gap:** size labels in `runs-on` are refused by the ephemeral matcher (F1).
- **Recommendation:** the size variable is the main way to ask for a size. The `cpu=`/`ram=` labels are the power-user form. The needs scan shows both.
- Avoid the problem Philips warns about: a job that asks for a subset of labels lands on a more specific runner. CRSP should match on **all** labels and pick the smallest fit (already done by R5.71).

### Q7. What the user decides, and what CRSP decides

| The user decides | CRSP decides |
|---|---|
| Which machines join, and their CI budget (prefilled with the measured recommendation) | Backend per system (best allowed first, R5.31) |
| Which repositories use the pool | Ephemeral or persistent per system (by the rules in Q1) |
| Per repository: hosted fallback on or off, and the persistent opt-in for a private repository | Runner count, size and placement per job |
| Allowed backends per machine (advanced) | Labels and variables |
| The size table (advanced) | Warm pool size (0, unless it is a VM backend) |

### Q8. First-run defaults

- Pool name `crsp-home`.
- The container backend is **on** for Linux and WSL2 when Docker is detected. Today it is off by default (R5.27). Ask once in the first machine step: "Run Linux jobs in fresh containers on this machine? (recommended)".
- Budget: the measured recommendation once `measured`. Until then, use the conservative floor (4 GiB, 2 CPU) and say so.
- Hosted fallback: off, as today. But a repository whose needs include a system no machine has gets the suggestion in its Review.

### Q9. Public repositories and isolation

- Keep `ephemeral_only` for public repositories (R5.60) and the fork guard.
- Add: a public repository's **Windows and macOS jobs never go to a persistent runner**. They wait or fall back to hosted, and the Review says so.
- When the microVM or VM backends land, prefer them over containers for public repositories, because a container shares the host kernel (decision 0003).

### Q10. Caches across ephemeral runs

`actions/cache` on self-hosted runners still uploads to and downloads from GitHub's cache service. Its limits are 10 GB and 7 days free per repository (S11). For ephemeral runners, what makes them as fast as persistent ones is:

- (a) the image with tool layers (R5.32);
- (b) read-only shared dependency and tool stores mounted into each container (caches feature, R5.80);
- (c) a per-repository build cache volume that is **writable only by that repository's jobs**, and only for private repositories;
- (d) the registry mirror (R5.34).

**Recommendation:** measure persistent against ephemeral plus (b) and (c) on this repository's own CI before removing the persistent Linux option.

### Q11. Images per OS

- **Linux:** one base image plus opt-in layers (R5.32). Keep the newest 3 (R5.33).
- **Windows and macOS:** the persistent host is the image until the VM backends land. Then use one prepared disk per system.
- Show the image as "Linux base + browsers + packaging". The user should not need to pick an image per job.

### Q12. Idle cost

- An idle persistent runner holds its whole size in runner-fit.
- Idle pool listeners have burned CPU (R5.216).
- With on-demand ephemeral runners, idle cost is 0, apart from the image on disk.
- Show "Reserved while idle: N CPUs" on the machine page, so the trade-off is visible.

### Q13. Explaining why a job waits

One wait reason per job, in plain words, from one source. The parts exist: `waits:` in observability, `free_slot` in scheduling R5.90, the demand `Match` reason, the doctor checks. Merge them into one ranked list:

1. No machine serves <system>.
2. No runner carries <label>.
3. Size large does not fit any machine (the largest is medium).
4. All machines are busy: N jobs ahead.
5. The machine is offline.

Each reason gets one action.

### Q14. Removing and recycling runners

- **Ephemeral:** removed after each job (R5.26). Failed starts are retried 5 times (R5.150).
- **Persistent:** drain and remove (R5.4, R5.218 removal job).
- **Recommendation:** add an automatic "recycle" for a persistent runner after N jobs or D days (for example 100 jobs or 7 days). It is a drain plus a re-register from clean. This limits drift without the user acting.

### Q15. Multiple machines

- One budget per machine, and one queue for the pool.
- Placement prefers: (1) a machine that can run the job, (2) a warm image, (3) best fit, (4) the least recent use.
- A machine going offline moves its queued (not running) jobs to others at once.
- Show per system how many machines serve it: "Linux: 2 machines, up to 6 jobs at once".

## 4. Proposed end-to-end flow (what the user sees)

1. **Add machine.**
   - The user installs the agent and the machine appears.
   - The page shows: "This machine can run: Linux jobs (fresh container each time), Windows jobs (kept runner). CI may use up to 6 CPUs and 12 GB (measuring for 24 h; recommended from your usage)."
   - One question: "Run Linux jobs in containers here? (recommended)". It is a yes or no.
   - Nothing else to pick.
2. **Add repository.**
   - The user turns the pool on.
   - CRSP scans the workflows and shows a Review:
     - "8 Linux jobs: run in fresh containers (sizes: 6 standard, 2 large)."
     - "2 Windows jobs: need a Windows runner. Add 1 kept Windows runner on <machine>, size medium [x]."
     - "1 macOS job: no machine runs macOS. It waits [ ] Run it on GitHub-hosted instead."
     - "3 jobs name ubuntu-latest: they still run on GitHub. [Open switch pull request]."
   - The user presses one Apply. Variables are written and the Windows runner is created, with progress shown.
3. **Jobs run.**
   - A queued Linux job causes CRSP to start a container at the job's size on the best-fit machine. The container runs the job and is removed.
   - A Windows job goes to the kept runner, and hooks clean up after it.
   - The Runs page shows each waiting job's one reason and its action.
   - The machine page shows used, reserved and free capacity live.
4. **Over time.**
   - runner-fit's basis turns `measured`, and the budget recommendation updates (asking first).
   - Measured job sizes suggest smaller classes: "this job used 1.2 GB of 8".
   - Persistent runners recycle on schedule.

## 5. Open decisions for the owner

| # | Decision | Options | Recommended |
|---|---|---|---|
| OD1 | The default kind on Linux | (a) As today: persistent unless a public repository uses the pool (D94). (b) Ephemeral always; persistent opt-in per private repository. (c) Ephemeral only. | **(b)** |
| OD2 | Remove the Type question from Add runners | (a) Keep it in step 1. (b) Decide per system; persistent offered on the repository page only. | **(b)** |
| OD3 | What "Add runners (Ephemeral)" means | (a) Ceiling slots, as today (R5.92). (b) Removed; the machine budget and job slots are the ceiling. | **(b)** |
| OD4 | Create runners at pool-on | (a) Manual. (b) Suggested in the Review, one yes. (c) Silent. | **(b)** |
| OD5 | Container backend default on a new machine with Docker | (a) Off, as today. (b) Asked once, recommended yes. (c) On. | **(b)** |
| OD6 | CPU overcommit | (a) None. (b) Up to 1.5x when measured. (c) A user setting. | **(b)**, memory never |
| OD7 | Fair share | (a) Order of service only. (b) Round-robin per repository, with optional weights. | **(b)** |
| OD8 | Warm pool | (a) None. (b) `min_idle` per system, 0 by default, on for VM backends. | **(b)** |
| OD9 | Persistent recycle | (a) Never. (b) After 100 jobs or 7 days. (c) A user setting. | **(b)**, with the values in settings |
| OD10 | Public repositories' Windows and macOS jobs | (a) Allowed on persistent with the owner's yes. (b) Never; wait or use hosted. | **(b)** |

## 6. Follow-up tasks

- **F1 (bug, small).** The ephemeral matcher refuses `cpu=N`, `ram=N` and size-variable labels (`demand/demand.go:584-588`). That contradicts scheduling R5.67a. Accept valid size labels, and pass the size to the container caps. Add a test.
- **F2.** Size each ephemeral container per job from its asked size. Admission by best fit against the machine budget. Drop "ceiling slots" (depends on OD3).
- **F3.** One wait-reason source for jobs (Q13). Merge the demand `Match` reasons, scheduling `free_slot`, the doctor checks and observability `waits:`.
- **F4.** Pool-on Review proposes the missing persistent runners and hosted fallback per need (Q4). This extends github-integration R5.120.
- **F5.** Wire the warm pool (`scheduler/warm.go` / `assign`) with `min_idle` per system, default 0 (OD8). Remove the dead `assign` code if it is not used.
- **F6.** Measure on this repository's CI: persistent Linux against ephemeral with shared caches (Q10). The result decides OD1.
- **F7.** Fair share and aging in the queue order (OD7, Q5).
- **F8.** Spec updates in the runners, scheduling and web-console specs, plus change notes, once the owner decides.

## 7. Notes on method

- The code facts come from a read of the controller packages. These were not traced:
  - the Firecracker and KVM backend code;
  - the scale-set path;
  - the `Hosts()` placement internals;
  - whether `assign` is wired anywhere (no production constructor was found).
- F1 was confirmed by reading the code. It was not confirmed by a test run.

## 8. Glossary

- **Ephemeral runner:** a runner that takes exactly one job and is then removed (GitHub `--ephemeral` or a JIT config).
- **Persistent runner:** a runner that stays registered and takes many jobs.
- **Ceiling slot:** today's ephemeral "runner" record. It is a permission for one container to run at once on a machine.
- **Basis:** whether runner-fit's budget is `measured` (24 h of samples), `measuring` or `unknown`.

## 9. Outside sources

- **S1.** ARC concepts and scale sets: https://docs.github.com/en/actions/concepts/runners/actions-runner-controller
  - Deploy scale sets (min, max, scale from zero): https://docs.github.com/en/actions/how-tos/manage-runners/use-actions-runner-controller/deploy-runner-scale-sets
- **S2.** ARC chart values (`minRunners`, `maxRunners`, `containerMode`): https://raw.githubusercontent.com/actions/actions-runner-controller/master/charts/gha-runner-scale-set/values.yaml
  - ARC in a workflow: https://docs.github.com/en/actions/how-tos/manage-runners/use-actions-runner-controller/use-arc-in-a-workflow
  - ARC 0.14.0 adds several labels per scale set: https://github.blog/changelog/2026-03-19-actions-runner-controller-release-0-14-0/
  - Single-label discussion: https://github.com/actions/actions-runner-controller/discussions/3340
- **S3.** GitHub-hosted runners (a fresh VM per job): https://docs.github.com/en/actions/concepts/runners/github-hosted-runners
- **S4.** Larger runners (groups, autoscaling, sizes): https://docs.github.com/en/actions/concepts/runners/larger-runners
  - Larger runner sizes: https://docs.github.com/en/actions/reference/runners/larger-runners
  - Multi-label larger runners deprecated: https://github.blog/changelog/2024-04-16-deprecation-of-multi-label-larger-runners
- **S5.** Self-hosted runners and public repositories (forks can run code; groups block public repositories by default): https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/add-runners *(exact wording unverified)*
- **S6.** github-aws-runners (formerly philips-labs) terraform module:
  - Repository: https://github.com/github-aws-runners/terraform-aws-github-runner
  - Configuration (ephemeral, `pool_config`, `idle_config`): https://github-aws-runners.github.io/terraform-aws-github-runner/configuration
  - Multi-runner label matchers: https://philips-labs.github.io/terraform-aws-github-runner/modules/public/multi-runner
  - Pool notes: https://github.com/philips-labs/terraform-aws-github-runner/issues/2449
- **S7.** Self-hosted runner reference (all labels must match; a job fails after 24 h queued; job and service containers need Linux): https://docs.github.com/en/actions/reference/runners/self-hosted-runners
  - Service containers: https://docs.github.com/en/actions/tutorials/use-containerized-services/use-docker-service-containers
- **S8.** Apple's limit of 2 macOS VMs per Mac:
  - https://developer.apple.com/forums/thread/830383
  - https://eclecticlight.co/2022/08/04/virtualisation-on-apple-silicon-macs-8-how-apple-limits-vms/
- **S9.** garm (pools with `min-idle-runners` and `max-runners`): https://github.com/cloudbase/garm
- **S10.** RunsOn (one EC2 instance per job, labels carry the size): https://github.com/runs-on/runs-on
  - BuildJet shut down in 2026 *(secondary source)*: https://runs-on.com/blog/buildjet-shutting-down-runson-alternative/
- **S11.** Actions cache limits: https://docs.github.com/en/actions/reference/limits
  - Cache over 10 GB: https://github.blog/changelog/2025-11-20-github-actions-cache-size-can-now-exceed-10-gb-per-repository/
- **S12.** JIT runner config API (`generate-jitconfig`): https://docs.github.com/en/rest/actions/self-hosted-runners
