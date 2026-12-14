# RES24: runner model spec plan and task plan

Plan only. No code, no change to `docs/features` or `docs/design-system`. Branch `RES24-runner-model-plan`, from `origin/main` (head `b70e3104` at the start).
Input: the RES23 report (`CRSP590-work-notes:docs/work/RES23/report.md`) and the owner decisions of 14 Dec (D87 to D100, D646 to D661).
This rewrites the lost RES24c plan. Written 14 Dec 2026, 21:00 to 21:45 Lisbon.

What this plan holds: the decisions in force (1), the spec changes per feature with requirement IDs (2), the design-system changes (3), the tasks by file ownership (4), dependencies and release order (5), the test changes the owner must approve (6), open questions with a recommended answer (7).

Base facts checked on `origin/main` before numbering (highest requirement ID defined in each spec, as a `**R5.n**` paragraph or table row):

| Spec | Highest R5 | Highest R6 | Duplicate R5 IDs today | New R5 IDs start at |
|---|---|---|---|---|
| runners | R5.218 (twice) | R6.9 | R5.79, R5.156, R5.157, R5.172, R5.182, R5.183, R5.206, R5.207, R5.218 | R5.220 (R5.219 is the renumbered runner-fit) |
| scheduling | R5.111 | R6.8 | none | R5.112 |
| machines | R5.95 | R6.10 | none | R5.96 |
| github-integration | R5.128 | R6.13 | R5.120, R5.121, R5.122, R5.123 (LOOK159 run actions reuse them) | R5.129 |
| web-console | R5.200 | R6.15 | R5.123, R5.168, R5.171, R5.172, R5.197 | R5.201 |
| caches | R5.84 | R6.11 | R5.65 | none needed |
| doctor | R5.71 | R6.8 | R5.65 (3 times), R5.66, R5.67 | R5.72 |

Also found: `web-console` R5.194 and `apps/controller-console/src/screens/repositories/needs.tsx` (and its test) cite `github-integration R5.131`, which does not exist. The repositories task fixes the citation to R5.120 (the needs match), so R5.129 to R5.131 are safe to use.

Pending release: RELEASE-165 (`CRSP814-integration`: CRSP813 Add runners count from runner-fit, CRSP815 size labels accepted by the ephemeral matcher, which is D97/F1) is not merged yet. It adds no requirement ID; it edits runners R5.36 and R5.218, scheduling R5.67a, web-console section 4. This plan builds on it.

The prototype (`apps/ci-run-prototype`) is not in this repository. The screens below are named from the owner decisions and the LOOK IDs (LOOK374, LOOK376); the spec task reads the prototype where the orchestrator gives it access.

## 1. Decisions in force

| ID | Decision | Where it lands |
|---|---|---|
| D87 (OD1) | Linux default is ephemeral (a fresh container per job). Persistent Linux only as an opt-in for a private repository, from the repository's page. | runners R5.1, R5.88, R5.92, new R5.220, R5.221; github-integration R5.60; web-console R5.102, new R5.202 |
| D88 (OD2) | No Type question. CRSP decides the kind per system and says it in one plain line per system. | runners R5.1, R5.139 (removed), new R5.220; machines new R5.97; web-console R5.101; UX-123 |
| D89 (OD3) | No ephemeral ceiling slots. The machine CI budget and job slots are the limit. A container starts per job at the job's size. | runners R5.92, R5.98, R5.219, new R5.222; scheduling R5.73, R5.90; doctor R5.60 |
| D90 (OD4) | Pool-on Review proposes missing runners and hosted fallback per need. One Apply. Never silent. | github-integration new R5.129; web-console R5.18, R5.195, R5.196, new R5.204; UX-124 |
| D91 (OD5) | Container backend: asked once on a new machine that has Docker; yes is recommended. | machines R5.12, R5.22, new R5.96; web-console R5.17 |
| D92 (OD6) | CPU overcommit up to 1.5x when the basis is `measured`. Memory is never overcommitted. | scheduling R5.90, new R5.113; runners R5.219 |
| D93 (OD7) | Fair share: round-robin per repository, with an optional weight per repository, equal by default. | scheduling R5.9, R5.111, new R5.112 |
| D94 (OD8) | Warm pool: `min_idle` per system, 0 by default, on (1) for VM backends. | scheduling R5.66; runners R5.131 |
| D95 (OD9) | A kept (persistent) runner is recycled after 100 jobs or 7 days; the values are settings. | runners new R5.223 |
| D96 (OD10) | A public repository's Windows and macOS jobs never run on a kept runner: they wait or use GitHub-hosted. | runners new R5.220; github-integration R5.60, new R5.129 |
| D97 | F1 (size labels refused) is fixed as its own release: CRSP815 in RELEASE-165. | dependency only |
| D98 | Prototype and spec plan first. | release order: spec release before code |
| D99 | After the update no private repository keeps kept Linux runners: all move to fresh containers; opt back in per repository. | github-integration R5.60 (default off), runners R5.221 |
| D100 | No migration: the owner deletes all machines and runners before the update. No migration code. | every task: no migration, no compatibility reader |
| D646 | The machine CI budget is in CPUs and GB, never percent. | machines R5.22, R5.58; scheduling R5.1, R5.2; web-console R5.22, new R5.201; UX-125 |
| D647 | Sizes: Small 2 CPU / 4 GB, Medium 4 / 8, Large 8 / 16. | runners R5.71; scheduling R5.67, R5.89; content |
| D648 | No machine of a job's system: Review offers GitHub-hosted or Add a machine. | github-integration R5.120, new R5.129; web-console new R5.204 |
| D649 | A `too_large` job: Open Machines and the hosted fallback. | scheduling new R5.114; doctor new R5.72; web-console new R5.203 |
| D650 | Windows with WSL2 Docker gets the container question and runs Linux jobs in containers. | machines new R5.96; runners R5.47 note, R5.93 |
| D651 | The new model everywhere; the old model is removed. | removals in section 2 |
| D652 | Review preselects GitHub-hosted for jobs no machine runs and for public repositories' Windows and macOS jobs. | github-integration new R5.129 |
| D653 | Public repositories may use GitHub-hosted. | github-integration R5.42, R5.60 |
| D655 | Words: Turn on / Turn off. | content; web-console new R5.202 |
| D658 | No pool-wide default budget: each machine starts on its measured recommendation. | machines R5.22a, R5.71; web-console R5.27 |
| D659 | Too-large jobs route to GitHub-hosted by a per-size setting (for example `CRSP_RUNS_ON_WINDOWS_LARGE`), in the API contract. | github-integration R5.42, R5.43, new R5.130; scheduling R5.67; contract |
| D660 | Drop the `xl` size. | runners R5.71; scheduling R5.67, R5.67a, R5.89; contract enum |
| D661 | Machines list filter *Size* is renamed *Memory*. | web-console section 4 (Machines list); machines R5.50 |
| LOOK376 | Add a machine: Done shows the machine first; numbered guidance per join way; SSH fields in their own pane with hints. | machines R5.3a; web-console R5.17 |
| LOOK374 | Setup tab *Pool configuration* renamed *Pool* and moved first. | web-console section 4 (Setup tabs) |

## 2. Spec changes per feature

Legend: **C** changed, **R** removed (the paragraph stays with "Removed (D…)", as R5.57 does today), **N** new. Every changed spec gets a change note (`docs_fold.py note --doc features/<f> --task <TASK> --change minor`); version tables are never edited by hand.

### 2.1 runners (`docs/features/runners/spec.md`)

| ID | Kind | Change |
|---|---|---|
| R5.218 (CRSP812, runner-fit, line 543) | C, renumbered | Renumbered **R5.219** (the removal job of CRSP810 keeps R5.218). Every citation moves with it: the test table row (line 1033), `areas_wiring.go:526`, `handlers_runner_fit.go:15`, `openapi.yaml:2535`, and the CRSP813 console files of RELEASE-165 (`fitWords.ts`, `AddRunners.fit.test.tsx`). The citations of the removal job (`Runners.tsx`, `RunnerPage.tsx`, `RemoveRunnerPage.tsx`, `runner-removal-wizard.spec.ts`, web-console line 239) stay R5.218. Content change under D89/D92: (a) only kept runners reserve their size; a fresh container reserves only while its job runs; `kind=ephemeral` leaves the query. (c) the budget is the machine CI budget in CPUs and GB (machines R5.58). (d) the recommendation is for kept runners (Windows, macOS, an opted-in Linux repository). (e) `runners_do_not_fit` stays for kept runners. |
| R5.1 | C | No Type choice (D88). The console and the CLI add **kept runners** for Windows and macOS only: System, Machine, Number (runner-fit R5.219), Size. Linux is not offered in Add runners: the step shows the line *Linux jobs run in a fresh container each time.* and where. A request with `kind` is refused (400, the field is gone from the contract). Drop the OPS28 text (D93/D94 old defaults). |
| R5.88 | C | Pool runners are kept runners of Windows and macOS. The hidden registration per repository stays for them. A kept Linux runner exists only for an opted-in private repository (R5.221) and serves that repository only (open question Q1). |
| R5.92 | C | Keep "a fresh container for every job". Remove the ceiling: *Add runners with the kind Ephemeral* and the ceiling slot record go (D89). The limit is the machine CI budget, job slots and the CPU overcommit rule (scheduling R5.113). The `ephemeral` label stays on every container runner. |
| R5.93 | C | A persistent Linux runner on a Windows machine exists only as the kept runner of an opted-in private repository (R5.221). Linux jobs of every other repository run in WSL2 Docker containers (D650). |
| R5.98 | C | The count is kept runners only; ephemeral ceiling slots are gone from the sum. |
| R5.71 | C | Classes `small`, `medium`, `large` (D660, D647). The words: Small (2 CPU, 4 GB), Medium (4 CPU, 8 GB), Large (8 CPU, 16 GB). A record or request with `xl` is refused as an unknown class (no migration, D100). |
| R5.125 | C | The room check uses the machine CI budget (CPUs, GB), the CPU overcommit of scheduling R5.113 and memory without overcommit; a job above every machine of its system is `too_large` (scheduling R5.114), never `waiting for room`. |
| R5.131 | C | Warm runners follow scheduling R5.66: per system `min_idle`, 0 for the container backend unless set, 1 for VM backends (D94). "One warm runner for each busy label set" stays as the rule of which set gets the warm runner when `min_idle` is above 0. |
| R5.139 | R | Removed (D88, D651): there is no kind to offer. Its default names (OPS87) move to R5.1. |
| R5.151 | C | The Type column shows the kind words of R5.220 (*Fresh container*, *Kept runner*; words in content). Isolation stays. |
| R5.220 | N | **CRSP decides the kind per system, and says it in one line.** Linux: a fresh container per job, on every machine whose container backend is on. Windows and macOS: a kept runner, cleaned between jobs, until the VM backends (R5.28, R5.29) land. A public repository's Windows and macOS jobs never go to a kept runner: they wait, or run on GitHub-hosted when its fallback is on (D96, D653). The line per system is in content. |
| R5.221 | N | **Keep caches between jobs: a kept Linux runner for one private repository.** From the repository's page, *Turn on* / *Turn off* (D655). Only for a private or internal repository; refused for a public one with the reason. Turning it on adds kept Linux runners for that repository by runner-fit's recommendation, on machines CRSP picks; turning it off drains and removes them (R5.4). Off by default for every repository (D99). A repository that turns public turns it off at once (github-integration R5.47). |
| R5.222 | N | **A container starts at the job's size.** Size order: the size variable `CRSP_RUNS_ON_<OS>_<SIZE>` (scheduling R5.67), the `cpu=` / `ram=` labels (R5.67a, CRSP815), the measured size (scheduling R5.79), else Medium. The container's CPU and memory caps are the size; memory is a hard cap (scheduling R5.95). |
| R5.223 | N | **A kept runner is recycled.** After `recycle_after_jobs` (default 100) or `recycle_after_days` (default 7), whichever comes first, the runner is drained, removed and registered again from clean (R5.4, R6.4: never cut a job). Both are pool settings (Settings, 1 to 10 000 jobs, 1 to 90 days; 0 turns it off). Audited. |

Test table (section 9 of the spec): rows for R5.219 to R5.223 and the changed rows; R5.139 row removed.

### 2.2 scheduling (`docs/features/scheduling/spec.md`)

| ID | Kind | Change |
|---|---|---|
| R5.1 | C | The owner-facing budget is the machine CI budget in CPUs and GB (machines R5.58; D646). The percent load budget leaves the settings: it stays only as the machine's fixed internal guard (open question Q2). Job slots stay. |
| R5.2 | C | Validation of CPUs (whole, 1 to the machine's cores) and GB (0.5 steps, 4 to the machine's memory) replaces "a budget percent must be above 0 and at most 100". |
| R5.9 | C | Fair share is round-robin by repository, weighted by the repository weight of R5.112 (D93). |
| R5.66 | C | `warm_runners` becomes `min_idle` per system: default 0 for containers, 1 for a VM backend (D94). The stored field is built. |
| R5.67 | C | Sizes `small`, `medium`, `large` (D660). A size no machine of the system can hold is written to the hosted label when the repository's per-size hosted setting is on (github-integration R5.130, D659); otherwise it is not written and the doctor says so. |
| R5.67a | C | `cpu=` / `ram=` resolve to the smallest class that holds them; a request above Large is `too_large` (R5.114). |
| R5.73 | C | Counts kept runners only (no ceiling slots). |
| R5.89 | C | Three classes. Presets: Standard 2/4, 4/8, 8/16; Compact 1/2, 2/4, 4/8; Memory-heavy 2/6, 4/12, 8/24; Custom. |
| R5.90 | C | Check (2) uses the CPU allowance of R5.113. The wait line names the overcommitted figure when it applies. |
| R5.95 | C | For a fresh container the container itself is the cap (CPU and memory at the job's size, runners R5.222). |
| R5.111 | C | Fair share becomes the default order of service (D93); the other orders stay as choices. |
| R5.112 | N | **A repository weight for fair share.** Optional per repository, 1 to 10, default 1; a repository of weight 2 gets two turns per round. Set on the repository page; audited. |
| R5.113 | N | **CPU overcommit up to 1.5x when measured.** When the machine's basis is `measured` (machines R5.71), the CPU sum of the running jobs may reach 1.5 times the CI budget's CPUs. While `measuring` or `unknown`: 1.0. Memory is never overcommitted. The factor is fixed (not a setting). |
| R5.114 | N | **A job that no machine can hold is `too_large`.** When the job's size is above the CI budget of every machine of its system (or above Large), the job is `too_large`, not waiting for room. It is routed to GitHub-hosted when the per-size setting is on (github-integration R5.130); otherwise it waits on GitHub with the reason and two actions, *Open Machines* and *Run on GitHub-hosted* (D649). |

### 2.3 machines (`docs/features/machines/spec.md`)

| ID | Kind | Change |
|---|---|---|
| R5.3a | C | LOOK376: the guidance of each join way is numbered steps; *Over SSH* has its fields in their own pane, each with a hint; Done shows the machine first (name, systems, the system lines of R5.97), then the rest. |
| R5.12 | C | The container backend is allowed by the answer to the join question (R5.96); every other backend stays "detected is not allowed". |
| R5.22 | C | Rows *Load budget, memory* and *Load budget, CPU* (percent) are replaced by *CI budget, CPUs* and *CI budget, GB* (D646). *Allowed backends* default: the persistent runner, plus the container backend when the join question was answered yes. |
| R5.22a | C | The pool-wide default memory and CPU budgets are removed (D658). The pool defaults keep job slots sizing and the drain timeout. |
| R5.50 | C | The Machines list filter *Size* is *Memory* (D661). |
| R5.58 | C | The pool size is the machine CI budget: one setting in CPUs and GB, prefilled with the measured recommendation (R5.71). The fit rules stay (floors 2 CPUs and 4 GB, 1.5 GB per CPU). |
| R5.71 | C | A new machine starts on its measured recommendation; until `measured` it uses the floor (2 CPUs, 4 GB) and says so (D658). |
| R5.96 | N | **The container question, once, on a new machine with Docker.** When a joining machine reports Docker (a Linux machine, or Windows with WSL2 Docker, D650), Add a machine asks *Run Linux jobs in fresh containers on this machine?* with *Yes (recommended)* preselected. Yes allows the container backend; No leaves it off and says Linux jobs will not run here. Asked once; changed later on the machine page. |
| R5.97 | N | **One plain line per system the machine serves.** The machine page and Done of Add a machine show, per system, the kind (runners R5.220) and the room: *Linux jobs: a fresh container each time, up to N at once.* / *Windows jobs: a kept runner, cleaned between jobs.* N comes from the CI budget and Medium. |

### 2.4 github-integration (`docs/features/github-integration/spec.md`)

| ID | Kind | Change |
|---|---|---|
| R5.42 | C | Hosted fallback per system and per size (D659): the policy gains `hosted_sizes` (per OS, the sizes that run on GitHub-hosted when no machine can hold them). Public repositories may use GitHub-hosted (D653). |
| R5.43 | C | The flip also covers the size variables `CRSP_RUNS_ON_<OS>_<SIZE>` named in `hosted_sizes`. |
| R5.60 | C | `runner_kinds` (`ephemeral_only`, `any_runner`) is removed (D651). New field `keep_linux_runner` (bool, off by default, private and internal only, runners R5.221). A public repository: Linux in fresh containers, Windows and macOS on GitHub-hosted or waiting (D96). |
| R5.90 | C | Hidden registrations are made for kept runners only. |
| R5.120 | C | Statuses: a Linux need is `ready` when a machine has the container backend on (no runner object); `needs_runner` is for Windows and macOS only; new status `too_large` (scheduling R5.114) with actions `open_machines` and `hosted`; `add_machine` for a system no machine runs, beside `hosted` (D648). |
| R5.129 | N | **The pool-on Review proposes what is missing, and one Apply does it.** For each need: a missing kept runner (Windows, macOS) is proposed on a machine, checked when exactly one machine fits, unchecked with a choice when several fit; a system no machine runs proposes GitHub-hosted (preselected, D652) or *Add a machine*; a public repository's Windows and macOS jobs propose GitHub-hosted (preselected, D652). Nothing is created or written before Apply; Done lists what was done and what failed (D90). |
| R5.130 | N | **Per-size routing to GitHub-hosted.** `hosted_sizes` in the repository policy (contract: `RepositoryPolicy.hosted_sizes: {linux|windows|macos: [small|medium|large]}`). When a size of an OS is listed and no machine of that OS can hold it, `CRSP_RUNS_ON_<OS>_<SIZE>` holds the hosted label (for example `CRSP_RUNS_ON_WINDOWS_LARGE`); when a machine can again, it holds the pool labels. Audited. |
| R5.194 citation | fix | `web-console` R5.194 and `needs.tsx` cite R5.131; fix to R5.120. |

### 2.5 web-console (`docs/features/web-console/spec.md`)

| ID / section | Kind | Change |
|---|---|---|
| R5.17 | C | Add a machine: numbered guidance per join way, the SSH pane with hints, Done shows the machine first (LOOK376); the container question step when Docker is reported (machines R5.96). |
| R5.18, R5.195, R5.196 | C | Turn on the pool: Review shows the proposals of github-integration R5.129 as rows with a check box; one *Apply*; Needs step after Apply reads the needs again. |
| R5.22 | C | The machine page edits the CI budget in CPUs and GB (D646); the Pool size wizard words follow. |
| R5.23 | C | Runners screen: Type column words *Fresh container* / *Kept runner*; Size filter values Small, Medium, Large. |
| R5.27 | C | Settings Budgets: the memory and CPU budget for new machines leave the form (D658); the recycle settings of runners R5.223 join it. |
| R5.101 | R | Removed (D88, D651): Add runners asks no kind. The runner page's keep-dependencies setting moves to R5.201's kept runner page text (it stays for kept runners). |
| R5.102 | R | Removed (D651): the Runner type column and choice of Repositories go; replaced by R5.202. |
| R5.173 | C | The add-runners wizard is the kept-runner wizard; progress unchanged. |
| R5.201 | N | **The machine page says what the machine runs and its CI budget.** The lines of machines R5.97, the CI budget in CPUs and GB with the measured recommendation, and the container setting (Turn on / Turn off). |
| R5.202 | N | **Keep caches between jobs, on a private repository's page.** Turn on / Turn off (D655) for runners R5.221; greyed for a public repository with its reason (UX-38). |
| R5.203 | N | **A too-large job says so, with two actions.** On Runs, Jobs and the repository page: the reason line and *Open Machines*, *Run on GitHub-hosted* (sets the size in `hosted_sizes`) (D649). |
| R5.204 | N | **The Review of Turn on the pool lists the proposals** (github-integration R5.129), preselected by D652, with one Apply. |
| Section 4 Setup tabs | C | LOOK374: the Setup tab that holds the pool configuration is named *Pool* and is the first tab. |
| Section 4 Machines list | C | Filter *Size* is *Memory* (D661). |
| Section 4 Add runners | C | Kept runners only (Windows, macOS): System, Machine, Number, Size; the Linux line instead of a Linux choice. |

### 2.6 caches (`docs/features/caches/spec.md`)

| ID | Kind | Change |
|---|---|---|
| R5.56 | C | Applies to kept runners (Windows, macOS, an opted-in Linux repository, runners R5.221). |
| R5.43 | none | The per-repository cache lane already serves fresh containers. No change. See Q5 for the measurement the report asked for. |

### 2.7 doctor (`docs/features/doctor/spec.md`)

| ID | Kind | Change |
|---|---|---|
| R5.47 | C | `repo.ephemeral_capacity` becomes `repo.container_capacity`: for every repository with Linux jobs, at least one online machine has the container backend on; `ok`, else `fail` with *Turn on containers on a machine* or *Add a machine*. |
| R5.60 | C | `runner.slots` counts kept runners only. |
| R5.39 | C | `repo.waiting` also names `too_large` jobs. |
| R5.72 | N | **`job.too_large`: a job no machine of its system can hold.** `warn`, with the size asked and the largest machine budget; fix: *Open Machines* or turn on the size in `hosted_sizes`. |

## 3. Design-system changes (`docs/design-system/next-version` first, a `CHANGES` entry each)

Base: v5 is the highest numbered folder. All changes go into `next-version` with `C-<TASK>-n` entries, then `design_system.py visuals next-version --apply`.

Rules (`ux-rules.md`, highest today UX-122):

| ID | Rule | Decision |
|---|---|---|
| UX-123 | **CRSP decides the runner kind; the page says it in one line per system and never asks.** | D88 |
| UX-124 | **A Review proposes every missing piece, preselected by the rule, and changes nothing before one Apply.** | D90, D652 |
| UX-125 | **A budget is CPUs and GB, never a percent.** | D646 |

Components (`components.md`): component 4 Wizard unchanged; the shared Needs part gains a proposal row (check box, the proposal sentence, the machine choice when several fit); no new component number unless the spec task finds the Needs part has none (then component 151, the highest today is 150).

Content (`content.md`):

- Removed (D651): the Type choice words (lines 1280 to 1287: *Persistent*, *Ephemeral* and their lines and greyed reasons), *Ephemeral is chosen because…*, *Persistent is chosen because…*, *Runner kind* and its values (1304, 1305), *Runner type* (1748), the Isolation third line *Persistent. Keeps dependencies* (1295), *Add runners (Ephemeral)* ceiling words, the `xl` size word, filter *Size* on Machines.
- Added: the system lines (*Linux jobs run in a fresh container each time.*, *Windows jobs run on a kept runner, cleaned between jobs.*, the same for macOS); the kind words *Fresh container*, *Kept runner*; the container question and its two answers; *CI budget*, *CI may use up to {cpus} CPUs and {gb} GB*, *Recommended from this machine's use*; sizes *Small (2 CPU, 4 GB)*, *Medium (4 CPU, 8 GB)*, *Large (8 CPU, 16 GB)*; *Keep caches between jobs* with *Private repositories only* (greyed reason); the too-large line (*This job asks for {size}; no {system} machine can hold it.*) and its actions *Open Machines*, *Run on GitHub-hosted*; the Review proposal lines (*Add 1 kept {system} runner on {machine}*, *Run on GitHub-hosted*, *Add a machine*); recycle setting words; filter *Memory*; tab *Pool*.
- Kept: *Turn on*, *Turn off* (D655, lines 39 and 40, 1428).

Tokens: none.

## 4. Tasks by file ownership

All code agents: Sonnet, `effort: "medium"` (DL-37); P1 is Opus medium (ambiguous spec writing). Cloud agents (DL-39). Each agent: report first, push after every step, test only what it touches, change note per spec it marks built. No migration code (D100). Task IDs (CRSP8xx) are assigned by the orchestrator at launch; P labels below are this plan's.

ETA parts: setup 3 min (cloud setup, `pnpm install`, golangci-lint), work by files touched, checks of the touched suites (go test -race on touched packages, vitest of touched files, docs_check).

| Task | Scope | Files (ownership) | Tests to change and why | ETA (setup + work + checks) |
|---|---|---|---|---|
| **P1 spec** | Write every spec change of section 2 and the design-system changes of section 3; renumber runner-fit to R5.219 in the spec and its citations in docs; fix the R5.131 citation in docs. Docs only. | `docs/features/{runners,scheduling,machines,github-integration,web-console,caches,doctor}/spec.md` and their `changes/`, `docs/design-system/next-version/*` | none (docs); `docs_check.py --strict` 0/0 | 3 + 60 + 5 = **68 min** |
| **P2 contract and sizes** | The shared contract before the wave (DL-45): `openapi.yaml` changes (drop `kind` from runner plans, drop `kind=ephemeral` from runner-fit, size enum without `xl`, machine `ci_budget {cpus, gb}` replaces the percents, machine `container_question` answer, policy `keep_linux_runner`, `hosted_sizes`, `weight`, remove `runner_kinds`, need status `too_large`, plan proposals, settings `recycle_after_jobs/days`, `min_idle` per system); regenerate Go and TS; the size table to three classes; R5.218 to R5.219 in code comments. | `packages/contract/openapi.yaml`, `apps/controller/internal/api/gen/`, `apps/controller/internal/api/client/`, `packages/contract/ts/generated/`, `apps/controller/internal/runners/sizeclass*.go`, `apps/controller/internal/memcap`, `apps/controller/internal/sizelabel`, `apps/controller/internal/api/handlers_runnerclasses*.go`, `handlers_runner_fit.go` (comment) | `sizeclass_table_test.go`, `sizeclass_service_test.go`, `memcap_test.go`, `handlers_runnerclasses_test.go`: the `xl` cases go (D660). Handlers whose request shape changed get stubs answering 501 only until their wave task lands in the same train | 3 + 40 + 15 = **58 min** |
| **P3 admission** | On-demand containers without ceiling; container at the job's size; CPU overcommit 1.5x when measured; `too_large`; warm `min_idle` per system; fair share default with weights. | `apps/controller/internal/demand/`, `apps/controller/internal/scheduler/` (not `slots/config.go`), `apps/controller/internal/queueorder/`, `apps/controller/internal/assign/` | `demand/ceiling_test.go` (ceiling gone), `scheduler/room_test.go` (no ceiling; overcommit; too_large), `scheduler/admission_test.go`, `scheduler/slots/admission_test.go` (`xl`), queue order tests (fair share default) | 3 + 70 + 15 = **88 min** |
| **P4 runner kinds** | Kind decided per system; kept runners only in plans; Linux kept runner per opted-in repository; recycle; runner-fit for kept runners; CLI `runner add` without `--kind`. | `apps/controller/internal/runners/` (not `sizeclass*.go`), `apps/controller/internal/runnerfit/`, `apps/controller/cmd/crsp/fit_wiring.go`, `areas_wiring.go` (runner parts), `apps/controller/internal/api/handlers_runner*.go`, `apps/controller/internal/cli/cmd_runner*.go` | `runners/kind_test.go`, `runners/fit_test.go`, `runners/route_size_test.go`, `runnerfit/runnerfit_test.go`, `api/handlers_runner_fit_test.go`, `cli/runnerkind_test.go` (runner part) | 3 + 60 + 12 = **75 min** |
| **P5 repositories** | `keep_linux_runner` replaces `runner_kinds`; pool-on plan with proposals and one Apply; needs statuses (`too_large`, Linux ready by containers, `add_machine` + `hosted`); per-size hosted routing; fix the R5.131 citation in code. | `apps/controller/internal/repos/`, `apps/controller/internal/needs/`, `apps/controller/internal/routing/`, `apps/controller/internal/cli/cmd_repo.go`, `apps/controller/internal/configio/sections.go` | `repos/runnerkinds_test.go` (replaced), `repos/sizelabels_test.go`, `routing/routing_test.go` (`xl`), needs tests (new statuses), `cli/runnerkind_test.go` TestRepoPolicyRunnerKind | 3 + 60 + 12 = **75 min** |
| **P6 machines** | CI budget in CPUs and GB; no pool-wide default budget; container question at join (Linux, WSL2); system lines; measured start. | `apps/controller/internal/machines/`, `apps/controller/internal/poolsize/`, `apps/controller/internal/settings/`, `apps/controller/internal/scheduler/slots/config.go`, `apps/controller/internal/agent/` (join report only) | `settings/settings_test.go` (pool default budgets go), `slots/slots_test.go` TestDefaults and TestBadValuesKeepDefaults (percent leaves the owner settings), `machines/joincode_test.go` (allowed backends after the answer) | 3 + 45 + 10 = **58 min** |
| **P7 doctor** | `repo.container_capacity`, `runner.slots` kept only, `repo.waiting` with `too_large`, new `job.too_large`. | `apps/controller/internal/doctor/` | `doctor/checks/runnerkind_test.go` TestRepoEphemeralCapacity, slots check tests, `doctor/engine_test.go` (check list) | 3 + 25 + 7 = **35 min** |
| **P8 console: machines and Setup** | Add a machine (LOOK376, container question), machine page (CI budget, system lines, container Turn on / Turn off), Machines filter Memory, Settings Budgets without percents and with recycle, Setup tab Pool first (LOOK374). | `apps/controller-console/src/screens/machines/`, `screens/crsp/setup/machines/`, `screens/crsp/setup/configuration/`, `screens/settings/`, `screens/setup/SetupTabs*`, `screens/budgetWords.ts` | `AddMachine.test.tsx`, `Machines.test.tsx` (filter), `PoolSizeMeasured.test.tsx`, `SetupTabs.test.tsx`, `crsp518-parts.test.tsx` (Budgets); e2e `flows-machines.spec.ts`, `machines-panes.spec.ts` | 3 + 55 + 15 = **73 min** |
| **P9 console: runners and sizes** | Add runners for kept runners only (no Type, Linux line), Runners list Type words and Size values, runner page, Size page three classes. | `apps/controller-console/src/screens/runners/`, `screens/crsp/setup/runners/`, `screens/setup/SizePage*` | `Kinds.test.tsx` (kind block replaced), `AddRunners.fit.test.tsx` (kept only), `SizePage.test.tsx` (`xl`); e2e `exports-stop.spec.ts` (Ephemeral radio), `design-layout.spec.ts` (size fixture) | 3 + 45 + 15 = **63 min** |
| **P10 console: repositories and jobs** | Turn on the pool Review proposals with one Apply, repository page Keep caches (Turn on / Turn off) and weight, Runner type column removed, too-large line and actions on Runs, Jobs and repository page; R5.131 citation in `needs.tsx`. | `apps/controller-console/src/screens/repositories/`, `screens/crsp/setup/repositories/`, `screens/jobs/`, `screens/runs/` | `needsStep.test.tsx`, `RepositoryWizard.test.tsx`, `ChangePool.test.tsx`, `repositoryPage.test.tsx`, `Kinds.test.tsx` 'Repositories: runner kind' block (moves here as the repository test), `RunPage.test.tsx` (too-large) | 3 + 60 + 15 = **78 min** |

Totals: **10 tasks**, agent time 68 + 58 + 88 + 75 + 75 + 58 + 35 + 73 + 63 + 78 = **671 min (11 h 11 min)**. Wave 2 (P3 to P10) runs 8 cloud agents at once.

The join (orchestrator, scripts): merge the 8 wave branches in the order P3, P4, P5, P6, P7, P8, P9, P10 (controller first, then console); the joined branch gets one full branch gate (about 15 min) and opens the one ready PR; its first CI is the full suite (about 25 min). Spec "built" marks: each wave task flips only its own IDs' status words in the spec; a conflict there is resolved by one Sonnet agent.

## 5. Dependencies and release order

```
RELEASE-165 (CRSP813 + CRSP815, F1/D97) ─► merged first
P1 spec ─► owner reviews the spec (gap) ─► RELEASE-166 (docs only)
                                         └► P2 contract and sizes (on RELEASE-166) ─► committed to the integration branch
                                              └► wave: P3 P4 P5 P6 P7 (controller) ∥ P8 P9 P10 (console)
                                                   └► join ─► branch gate ─► ready PR ─► CI ─► RELEASE-167 (the new model)
```

- P2 before every wave task: the API shapes and the size enum are the shared contract (DL-45).
- P3 and P4 meet at the ceiling: P4 removes the ceiling records in `runners/ephemeral.go`, P3 removes the reader in `demand/`. Each builds against P2's contract; neither edits the other's package.
- P5 needs P3's `too_large` state only through the contract enum (P2).
- P8 to P10 need only P2 (generated TS) and P1 (content words).
- RELEASE-167 is one train on purpose: D100 has the owner delete every machine and runner before the update, and D651 removes the old model, so the controller and console change ship together, once.

Clock times (Lisbon, which is UTC in December), from the moment the owner approves this plan and the test list (call it T):

| Step | Start | Typical | Ends |
|---|---|---|---|
| P1 spec | T | 68 min | T+1:08 |
| Owner spec review | T+1:08 | owner's gap | A |
| RELEASE-166 CI (docs) | A | ~15 min | A+0:15 |
| P2 contract and sizes | A | 58 min | A+0:58 |
| Wave P3 to P10 (longest P3) | A+0:58 | 88 min | A+2:26 |
| Join + branch gate | A+2:26 | ~30 min | A+2:56 |
| Ready PR CI (full suite) | A+2:56 | ~25 min | A+3:21 |
| RELEASE-167 merged and deployed | A+3:21 | deploy + smoke ~10 min | A+3:31 |

Example: approval at 09:00 Lisbon and spec approved at 10:30 Lisbon gives RELEASE-167 at about 14:01 Lisbon the same day.

## 6. Test changes that need the owner's approval

Each line: old test → new test, and why. "Removed" means the behaviour is gone by an owner decision; no test is skipped or quarantined.

Controller (Go):

1. `demand/ceiling_test.go` TestCeilingBoundsEphemeralRunners → TestBudgetBoundsContainers: jobs at once are bounded by the CI budget, job slots and the overcommit rule, not a ceiling (D89).
2. `demand/ceiling_test.go` TestCeilingFreedByAFinishedJob → TestBudgetFreedByAFinishedJob (D89).
3. `demand/ceiling_test.go` TestMatchAcceptsTheEphemeralLabel → unchanged (the label stays).
4. `runners/kind_test.go` TestPlanKindRules → TestKindIsDecidedPerSystem: a plan has no kind; Linux is refused in a pool plan; Windows and macOS are kept (D88).
5. `runners/kind_test.go` TestEphemeralPoolRequestSetsTheCeiling → removed (D89, no ceiling).
6. `runners/kind_test.go` TestPersistentLinuxOnWindowsIsAContainerPoolRunner → TestKeptLinuxForAnOptedInRepositoryOnWindowsIsAContainerRunner (D87, D650).
7. `runners/kind_test.go` TestPersistentRunnerRefusesTheEphemeralLabel → unchanged.
8. `repos/runnerkinds_test.go` TestEffectiveRunnerKindsByVisibility, TestPolicyUpdateRunnerKinds, TestChangingRunnerKindsRewritesVariables → TestKeepLinuxRunnerIsOffByDefault, TestKeepLinuxRunnerIsRefusedForAPublicRepository, TestTurningKeepLinuxRunnerOnAndOffRewritesVariables (D87, D99, D651).
9. `repos/runnerkinds_test.go` TestRunsOnCarriesEphemeralLabelForPublicByDefault → TestPublicWindowsAndMacJobsNeverRouteToAKeptRunner (D96).
10. `repos/runnerkinds_test.go` TestViewEphemeralCapacity → TestViewContainerCapacity.
11. `doctor/checks/runnerkind_test.go` TestRepoEphemeralCapacity → TestRepoContainerCapacity.
12. `cli/runnerkind_test.go` TestRepoPolicyRunnerKind → TestRepoPolicyKeepLinuxRunner; TestRunnerAddKindAndKeepDependencies → TestRunnerAddHasNoKindAndKeepsDependencies (`--kind` removed).
13. `runnerfit/runnerfit_test.go` TestAnswerTable → the `kind=ephemeral` rows go; a fresh container reserves nothing while idle (D89). TestWindowsHostWithLinuxContainers → for an opted-in kept Linux runner only.
14. `scheduler/room_test.go` TestCheckRoomNeverCeilingAndLoad → TestCheckRoomBudgetAndLoad (no ceiling). TestCheckRoomFitsAndSaysWhyNot → adds the 1.5x CPU case when measured, 1.0 when measuring, memory never, and `too_large` (D92, D649).
15. `runners/sizeclass_table_test.go` TestPresetsMatchTheOwnersTables → three classes per preset (D660, D647).
16. `xl` cases removed or turned into "unknown class is refused" in `memcap_test.go`, `routing_test.go`, `repos/sizelabels_test.go`, `handlers_runner_fit_test.go`, `handlers_runnerclasses_test.go`, `scheduler/admission_test.go`, `scheduler/slots/admission_test.go`, `runners/fit_test.go`, `runners/route_size_test.go`, `runners/sizeclass_service_test.go` (D660).
17. `settings/settings_test.go` pool default budget cases → removed (D658).
18. `scheduler/slots/slots_test.go` TestDefaults, TestBadValuesKeepDefaults → the percent budget leaves the owner settings; CPUs and GB validated instead (D646; Q2).

Console (Vitest):

19. `screens/runners/Kinds.test.tsx` describe 'Add runners: kind (D93, D94(b))' (10 cases: Persistent and Ephemeral defaults, greyed reasons, Persistent Linux on Windows) → 'Add runners: kept runners only' (no Type step; Linux shows the container line; Windows and macOS only) (D88).
20. `Kinds.test.tsx` describe 'Repositories: runner kind (github-integration R5.60)' → `repositoryPage.test.tsx` 'Keep caches between jobs' (private only, Turn on / Turn off) (D87, D655).
21. `Kinds.test.tsx` 'has no dependency setting for an ephemeral runner' → unchanged.
22. `screens/runners/AddRunners.fit.test.tsx` (RELEASE-165) → the count is for kept runners; no ephemeral count.
23. `screens/setup/SizePage.test.tsx` `xl` rows → three classes.
24. `screens/machines/Machines.test.tsx` Size filter → Memory filter (D661).
25. `screens/machines/AddMachine.test.tsx` → numbered guidance, SSH pane, Done shows the machine first, container question (LOOK376, D91).
26. `screens/machines/PoolSizeMeasured.test.tsx` → CPUs and GB words (D646).
27. `screens/crsp518-parts.test.tsx` Budgets cases → no percent fields; recycle fields (D658, D95).
28. `screens/setup/SetupTabs.test.tsx` → Pool is the first tab (LOOK374).
29. `screens/repositories/needsStep.test.tsx`, `RepositoryWizard.test.tsx`, `ChangePool.test.tsx` → Review proposals with one Apply (D90, D652).

End to end (Playwright):

30. `e2e/tests/web-console/exports-stop.spec.ts` 'Add runners: a public repository preselects Ephemeral, with its reason, and adds the ceiling' → removed (D88, D89); 'Add runners: a pool of private repositories preselects Persistent and keeps dependencies' → 'Add runners: adds a kept Windows runner, with no Type step'; the three flows that check the Ephemeral radio (lines 222, 246, 290) drop that step.
31. `e2e/tests/web-console/flows-machines.spec.ts`, `machines-panes.spec.ts` → Memory filter, CI budget words, the container question.
32. `e2e/tests/design-layout.spec.ts` size fixture `xl` → `large`.

## 7. Open questions (each with a recommended answer)

1. **Does a kept Linux runner of an opted-in repository serve only that repository?** R5.88 (D30, D31) says runners are per machine, never per repository. Recommended: **yes, only that repository**: the point of the opt-in is that repository's warm cache, and sharing brings back the state leak between repositories.
2. **What happens to the percent load budget (memory 85 %, CPU 60 %)?** Recommended: **keep it as a fixed internal guard of the measured load, not shown and not editable**; the CI budget in CPUs and GB is the only budget the owner sets (D646). It still holds a start when the PC's own work is heavy.
3. **Placement across machines: most free slots (scheduling R5.49 today) or best fit (the report)?** Recommended: **best fit** (fewest CPUs and GB left), tie to the machine with the warm image, then least recent use; it keeps room for Large jobs.
4. **Recycle defaults: are 100 jobs and 7 days right for the owner's Windows PC?** Recommended: **yes, both settings, 0 turns off**.
5. **Measure warm cache before relying on fresh containers (report F6)?** D87 already makes containers the default. Recommended: **run the measurement after RELEASE-167 on this repository's CI**, and keep the opt-in as the answer for a repository that is slower.
6. **Fix the other duplicate requirement IDs now?** runners R5.79, R5.156, R5.157, R5.172, R5.182, R5.183, R5.206, R5.207; github-integration R5.120 to R5.123; web-console R5.123, R5.168, R5.171, R5.172, R5.197; caches R5.65; doctor R5.65, R5.66, R5.67. Recommended: **one docs-only task after RELEASE-167** that renumbers the later of each pair and its citations; not in this train, to keep its diff small.
7. **One wait reason per job (report Q13, F3) is not decided.** Recommended: **a separate task after RELEASE-167**; this train adds only `too_large`.
8. **Repository weight range 1 to 10?** Recommended: **yes, default 1, set on the repository page**.
9. **Warm pool for VM backends: 1 by default per system?** D94 says on for VM backends; the number is open. Recommended: **1**, as a Mac runs at most 2 VMs.
10. **Release split: one RELEASE-167 or sizes first?** Recommended: **one train** (D100, D651: one update moment for the owner).
