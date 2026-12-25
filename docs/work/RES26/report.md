# RES26: runners inside the machine page? (research)

Status: done. Effort: medium. Research only; no product code changes.

Question: should runner setup in the crsp web console live on the machine's page
(Machine setup) instead of a separate Setup > Runners tab and Add runners wizard?

Trigger: after Add a machine, *Set up runners* opens the separate Add runners wizard.
It asks for the machine again, says Linux needs no runners, and dead-ends.

Read for this report: `AGENTS.md`; machines spec (main and CRSP820: R5.98 to R5.102);
web-console spec (main and CRSP820: R5.200, R5.201, R5.206, Setup tabs); runners spec
CRSP820 (R5.219 to R5.223); RES24 plan; RES25 report (Add a machine steps); owner
decision D711; console code `screens/runners/AddRunners.tsx`, `screens/runners/MachineRunners.tsx`,
`screens/crsp/setup/runners/RunnersPage.tsx`, `screens/crsp/setup/machines/MachinePage.tsx`,
`screens/machines/AddMachine.tsx`, `screens/crsp/routes.tsx`.

## 1. Summary answer

Yes. Creating, changing and removing runners should start from the machine, never from a
list that asks "which machine?". Keep one fleet-wide Runners list, but read-only for setup:
it finds, filters and shows status, and each row links to its machine (option C, hybrid).
Also ask the Windows or macOS runner count inside Add a machine's Review step, next to the
D711 Linux question, so a new machine is ready at Done with no second wizard.
Remove the stand-alone Add runners wizard and its machine pick. Linux machines show no
runner step at all: their machine page says "Linux jobs run in a fresh container each time".

## 2. How other products place runners

Sources are the products' own docs (names below). The web fetch from this run was blocked
by the network policy, so the URLs were not re-opened today; the facts are from the product
docs as known up to mid-2026. Check a URL before quoting it outside this report.

| Product | Where runners / agents are configured | Global list? | Create starts from | Per-host capacity |
|---|---|---|---|---|
| GitHub Actions self-hosted | Repo, org or enterprise Settings > Actions > Runners; runner groups at org/enterprise | Yes, per scope (status, labels) | The scope page shows commands; the host registers itself | One job per runner process; no host object at all |
| GitHub ARC (scale sets) | Helm values on Kubernetes; the scale set shows in Settings > Actions > Runners | Yes, as one scale set row | The cluster (install a scale set) | Min/max per scale set; ephemeral pod per job; no long-lived runner |
| GitLab Runner | Admin, group or project > CI/CD > Runners; on the host `config.toml` (`concurrent`, executors) | Yes, at each level; a runner page lists its managers (hosts) | The UI object first ("New runner"), then `gitlab-runner register` on the host | `concurrent` per host, `limit` per runner |
| Buildkite | Organization > Clusters > a cluster: Queues and Agents | Yes, Agents per cluster and org-wide | Cluster and queue first; the host agent joins a queue by token and tag | `--spawn` agents per host; capacity counted per queue |
| CircleCI self-hosted | Organization Settings > Self-Hosted Runners (resource classes) | Yes, per resource class | Resource class first, then a token, then the host | Concurrency per resource class |
| Jenkins | Manage Jenkins > Nodes; each node has executors and labels | Yes, the Nodes list with executor status | The host (New Node), or a cloud template | **Executors per node, set on the node page** |
| Azure DevOps | Organization settings > Agent pools > a pool > Agents | Yes, per pool | Pool first; the host registers into it | One job per agent; VM scale set pools set min/max idle |
| TeamCity | Administration > Agents (Connected, Disconnected, Unauthorized), Agent pools, cloud profiles | Yes, one global Agents page with pool filter | The host connects, then an admin authorizes it | One build per agent; several agents per host |
| Harness CI / Drone | Harness: Delegates per scope, build infrastructure per stage. Drone: runner env vars | Harness: yes. Drone: thin | The host (install command from the UI) | Drone `DRONE_RUNNER_CAPACITY` per host |
| philips-labs terraform-aws-github-runner | Terraform variables | No own list; GitHub shows runners while they live | A webhook makes an instance per job | One ephemeral runner per instance; max count only |
| RunsOn | The `runs-on:` label of the job, plus a stack in the AWS account | None | Nothing is created ahead; the job label is the spec | Ephemeral; no host concept |

What the table says for crsp:

1. **Every mature product has one cross-host list.** Nobody removes it. It is where people
   search, filter by label or state, and see who is busy.
2. **Where creation starts depends on what owns capacity.** Where the host owns capacity
   (Jenkins executors, Drone capacity, GitLab `concurrent`), the count is set on the host.
   Where a pool or queue owns it (Azure DevOps, Buildkite, CircleCI), creation starts from
   the pool and the host just joins. crsp is the first kind: CI budget, job slots and
   runner-fit are machine facts (CRSP820, R5.219). So the machine should own the count.
3. **No product asks "which host?" in a separate wizard after the host joined.** The host
   either registers itself into a known pool, or the count is a field on the host page.
4. **Ephemeral systems hide the runner.** ARC, the terraform module and RunsOn expose a
   capacity (min/max, size) and no runner object. crsp's Linux model (a fresh container per
   job, D87, D89) is the same; showing a "runner" for Linux would be a false object.

Information architecture practice (general sources, same caveat on URLs):

- Object-oriented UX (Sophia Prater, OOUX): model the nouns and their nesting first; a child
  object is created in the context of its parent. A runner is a child of a machine.
- Progressive disclosure (Nielsen Norman Group, "Progressive Disclosure"): show the common
  path first, the rare options one step deeper. The common path is "machine joins, gets the
  right runners"; size changes and single-runner fixes are the deeper step.
- List-detail patterns (Carbon, Atlassian design systems): a list is needed when people
  compare, scan or search many objects; the detail owns edits. One home per object; other
  places link to it rather than copy its actions.
- Duplicate entry points to create the same object cause the exact bug the owner found:
  two flows that drift (one knows the machine, one asks again; one knows Linux needs no
  runner, one offers it and then refuses).

## 3. Options: pros and cons

### (a) Runners only inside the machine page

The machine page's Runners tab is the only place runners appear. No Setup > Runners tab.

Pros
- One home, one way to add (CORE-7 Consistent, one component per concept).
- No machine pick ever; the bug cannot come back.
- Matches the model: capacity is a machine fact.

Cons
- No way to see every busy or failed runner at once; the owner must open each machine.
- Search by label or runner name across machines is gone.
- Doctor, Jobs and Repositories links that point at "a runner" must find its machine first.
- Breaks "status at a glance" that every compared product keeps.

### (b) Separate Runners tab plus Add runners wizard (today, and CRSP820 as specified)

Setup > Runners lists all runners and owns the Add runners wizard (System, Machine, Number,
Size). The machine page's Runners tab reuses the list and opens the same wizard with the
machine preselected (R5.101, R5.206).

Pros
- Already built (the list) and already specified (CRSP820).
- One cross-host list for status and bulk Pause, Resume, Remove (R5.200).
- One wizard to maintain.

Cons
- Two entry points to create the same object; the stand-alone one must ask for the machine.
- The wizard must then explain machines it cannot use (Linux only, AWS macOS) with greyed
  rows: words spent on a choice that should not exist (CORE-1, CORE-5).
- After Add a machine, the person leaves the machine context to finish its setup.
- System first, then machine, is backwards for the person: they already know the machine.
- Linux is a dead end inside a "runners" flow for a machine that needs none.

### (c) Hybrid (recommended)

Create, change and remove runners only from the machine (its Runners tab, inline, no machine
pick). Setup > Runners becomes a read-only fleet list with filters; every row links to its
machine (and the runner page). No stand-alone Add runners.

Pros
- One home for edits, one list for finding: the list-detail norm.
- Keeps status at a glance, search and label filters across machines.
- The machine pick disappears, and with it the greyed Linux and AWS explanations.
- Small change from CRSP820: the list part and the runner page stay; the wizard shrinks to an
  inline form (the old LOOK185 inline form already existed, Q-S1).

Cons
- Bulk Remove across machines needs a decision: keep it on the list (an action, not setup) or
  only per machine (owner question Q4).
- "Add runners" links from elsewhere (Repositories needs `needs.tsx`, `check.tsx`,
  Turn on the pool proposals R5.204, Doctor fixes) must point to a machine. Most already name
  one; those that do not must pick the machine for the person (the controller's runner-fit
  recommendation) or open Machines filtered to the system.
- An empty pool shows an empty list with no Add button; the empty state must point to
  Add a machine.

### (d) Runners folded into Add a machine (Review, Get ready, Done)

Add a machine's Review step asks, per system the machine serves: Linux (D711: fresh
containers, or keep a Linux runner), Windows or macOS (how many kept runners, size, with the
runner-fit recommendation prefilled). Joining and Get ready make them; Done lists them.

Pros
- The new machine is ready at Done; no second flow; fixes the trigger at the root.
- One Review for one machine: what will be installed, what will run (CORE-3 Clear).
- Matches D711, which already moved the Linux question there.

Cons
- Runner-fit needs measured CPU and memory; before the join the count is an estimate. Review
  must say "about" and Done must show the real count (or Review comes after Joining).
- Does not cover later changes; it still needs (a) or (c) for day two.
- Adds weight to an already long wizard (8 steps in RES25).

Best used together with (c), not alone.

### (e) Capacity only: no "runner" object shown for any system

The machine page has, per system, "Jobs at once" and a size. crsp creates and recycles the
kept runners to match (as it already does for Keep caches, R5.221, and recycle, R5.223).
Runners show only as rows in the fleet list and the machine's Runners tab, for status.

Pros
- Same words for Linux and Windows/macOS: "Linux jobs: up to 4 at once", "Windows jobs: 2 at
  once" (the system lines of machines R5.97 already say this).
- Nothing to add or remove by hand; fewer states to explain.
- When the VM backends land (runners R5.28, R5.29) Windows and macOS become ephemeral and the
  UI does not change.

Cons
- A bigger change than CRSP820; it changes the runners API (plan by count per system, not by
  runner).
- Per-runner actions (Clean up now, Register again) still need a runner row; the object does
  not fully disappear.
- Labels per runner (if the owner still wants them) have no home.

## 4. Proposals for crsp

All four keep: the runner page (`/pool/runners/{id}`), the Issues lists, Remove machine's
question card that names every runner (machines R5.40), and Linux as fresh containers with
no runner (runners R5.220). "Kept Linux runners" means only the Keep caches runners that
crsp places itself (R5.221).

### P1. Hybrid (option c) on top of CRSP820 — recommended first step

Screens
- Setup tabs: Pool, Repositories, Machines, Runners, Shared services (unchanged names).
- Setup > Runners: the fleet list (filters: State, System, Machine, Size, search by name or
  label), tick and Pause, Resume; each row's Machine cell links to the machine's Runners tab.
  No *Add runners* button. Empty: "No runners yet. Windows and macOS machines get runners from
  their machine page. Linux jobs need none." with *Open Machines*.
- Machine page, Runners tab: the same list part filtered to the machine, plus an inline
  *Add runners* form in the tab (Number with the runner-fit room line, Size), Review lines in
  place, *Add*. Each row: Change size, Pause or Resume, Remove (asks in the row).
- Linux-only machine: the Runners tab shows the system line and no Add form.

Click paths
- Add a Windows machine with 2 runners: Setup > Machines > *Add a machine* > ... > Done >
  *Open {machine}* (lands on the Runners tab) > Number 2, Size Medium > *Add* > rows show
  Adding, then Idle. (5 presses after Done.)
- Change a runner's size: Setup > Machines > {machine} > Runners > row *Change size* >
  pick > *Save* (crsp drains, recycles at the new size; a running job finishes first).
  Also reachable from Setup > Runners > row's machine link.
- See every busy runner: Setup > Runners > State chip *busy*.
- Remove a machine with runners: Setup > Machines > {machine} > Actions > *Remove from the
  pool* > the card lists each runner > *Remove*. Unchanged.
- Linux: no runner anywhere; the machine Overview and Runners tab say "Linux jobs run in a
  fresh container each time, up to N at once."

What moves or goes
- Goes: the stand-alone wizard `/pool/runners/add` and its System and Machine steps; the
  *Add runners* primary of Setup > Runners and of Jobs (spec line on Live and Run elsewhere).
- Moves: Add runners becomes an inline form part on the machine Runners tab (one component).
- Links that opened the wizard (`needs.tsx`, `check.tsx`, Repositories empty state, Doctor
  *Add this runner*) open `/pool/machines/{id}?tab=runners&add=1&count=&size=` for the
  machine the controller recommends.

Risks
- A link with no machine (a need for macOS when no macOS machine exists) must say *Add a
  machine for macOS jobs* instead (R5.204 already has this words).
- CRSP820 P9 (Add runners for kept runners only) is specified, not built; change it before it
  is built, or the work is done twice.

### P2. Hybrid plus runners in Add a machine — recommended target

Everything in P1, plus:

Screens
- Add a machine, Review: one block per system the machine serves.
  - Linux (D711): *Run Linux jobs in fresh containers* (recommended) or *Keep a Linux runner*.
  - Windows or macOS: *Kept runners: {n}* (prefilled from runner-fit, "about" until measured),
    Size. *None for now* is allowed.
- Get ready installs what those need (RES25 step 6). Check runs the self test.
- Done: the system lines and the runner rows that were made; *Open {machine}*.

Click paths
- Add a Windows machine with 2 runners: *Add a machine* > Where > pick > Sign in > Review
  (Windows: 2, Medium) > Joining > Get ready > Check > Done shows 2 runners Idle. No step after.
- Change size, see busy runners, remove a machine: as P1.
- Linux: Review asks only the D711 question; Done says "Linux jobs run here in a fresh
  container each time, up to N at once."

What moves or goes
- As P1. The Done link *Set up runners* goes; Done has *Open {machine}* and *Turn on the pool*.

Risks
- The count before the join is an estimate (no measured CPU and memory yet). Mitigation:
  Review shows the estimate; the Joining step re-plans to the real fit and Done shows the
  real count and why it differs ("2 asked, 1 fits: this machine has 4 CPUs free").
- RES25 is not specified yet; P2 should be written into that spec, not added later.

### P3. Machine-only (option a)

Screens
- Setup tabs: Pool, Repositories, Machines, Shared services. No Runners tab.
- Machines list gains a *Runners* column (busy / idle / failed counts) and a filter *Has
  busy runners*. Machine Runners tab as in P1.

Click paths
- Add a Windows machine with 2 runners: as P1 (or P2).
- Change size: machine > Runners > Change size.
- See every busy runner: Setup > Machines > filter *Has busy runners* > open each machine,
  or Pool > Jobs (running jobs show their runner and machine).
- Remove a machine: unchanged.
- Linux: as P1.

What moves or goes: Setup > Runners and `/pool/runners` list; runner Issues move into
machine Issues.

Risks: loses fleet search and label filters; Doctor and Jobs links to a runner must route
through its machine; Pool > Jobs becomes the only "who is busy" view. Not recommended.

### P4. Capacity only (option e), later

Screens
- Machine page, Settings tab, section *Where jobs run*: per system one row, *Jobs at once*
  and *Size* (Windows: 2, Medium). Saved by the Settings Save bar.
- Runners tab and Setup > Runners stay read-only status lists (as P1, no Add form).

Click paths
- Add a Windows machine with 2 runners: Add a machine Review sets *Windows jobs at once: 2*
  (as P2), or later machine > Settings > Windows jobs at once 2 > *Save*.
- Change a runner's size: machine > Settings > Windows size > *Save* (all kept runners of
  that system recycle to it).
- See every busy runner, remove a machine: as P1.
- Linux: the same row shape, *Linux jobs at once* is the job slots; no runner word at all.

What moves or goes: the Add runners form and per-runner size; runner count is a setting.

Risks: a runners API change (plan by count per system); per-runner sizes on one machine are
no longer possible (rare need); a larger task than P1. Natural once the VM backends make
Windows and macOS ephemeral.

## 5. Owner questions

| # | Question | Options | Recommended |
|---|---|---|---|
| Q1 | Where are runners created? | (a) machine page only; (b) machine page and a stand-alone wizard (today, CRSP820); (c) Add a machine Review plus machine page | **(c)**: P2 |
| Q2 | What is Setup > Runners? | (a) removed (P3); (b) read-only fleet list with filters, links to machines (P1); (c) as today with Add runners | **(b)** |
| Q3 | Ask the Windows or macOS runner count in Add a machine's Review, next to the D711 Linux question? | (a) yes, prefilled from runner-fit, "about" until measured; (b) no, Done links to the machine's Runners tab; (c) yes, but after Joining so the count is measured | **(a)**, with the real count re-checked at Joining |
| Q4 | Which actions stay on the fleet list? | (a) none (read only); (b) Pause and Resume only; (c) Pause, Resume and Remove (R5.200 as today) | **(b)**: removing is setup and belongs to the machine; pausing is an operation |
| Q5 | Change a runner's size: where? | (a) row action on the machine's Runners tab; (b) the runner page; (c) a machine setting per system (P4) | **(a)** now, **(c)** when P4 lands |
| Q6 | Links that open Add runners today (repository needs, Doctor fixes, Turn on the pool proposals): what do they open? | (a) the machine's Runners tab with the form open for the machine the controller picks; (b) Setup > Machines filtered to the system; (c) keep a small wizard just for these | **(a)**; when no machine of the system exists, *Add a machine for {system} jobs* |
| Q7 | Do Keep caches Linux runners (R5.221) show on the machine's Runners tab? | (a) yes, read-only rows tagged *For Keep caches*, no Add or Remove; (b) hidden, only a line in Overview | **(a)**: the owner sees what runs, but crsp owns them |
| Q8 | Move to capacity only (P4: "jobs at once" per system, no Add runners at all)? | (a) now, instead of P1; (b) later, when Windows and macOS VMs land; (c) never | **(b)** |
| Q9 | When to change the spec? | (a) amend CRSP820's not-built web-console R5.206 and machines R5.101 now, before P9 is built; (b) build CRSP820 as is, change later | **(a)**: avoids building the wizard twice |

## Sources

Product docs (titles as published; URLs not re-opened in this run because the network
policy blocked them):

- GitHub Docs, "Managing self-hosted runners" and "Actions Runner Controller":
  https://docs.github.com/en/actions/hosting-your-own-runners
- GitLab Docs, "Runners" and "Registering runners": https://docs.gitlab.com/ci/runners/ ,
  https://docs.gitlab.com/runner/register/
- Buildkite Docs, "Clusters overview": https://buildkite.com/docs/pipelines/clusters
- CircleCI Docs, "Self-hosted runner overview": https://circleci.com/docs/runner-overview/
- Jenkins User Handbook, "Managing Nodes": https://www.jenkins.io/doc/book/managing/nodes/
- Microsoft Learn, "Create and manage agent pools":
  https://learn.microsoft.com/en-us/azure/devops/pipelines/agents/pools-queues
- JetBrains TeamCity docs, "Build Agent": https://www.jetbrains.com/help/teamcity/build-agent.html
- Harness Developer Hub, "Delegate overview"; Drone docs, "Runners overview":
  https://docs.drone.io/runner/overview/
- philips-labs/terraform-aws-github-runner (README): https://github.com/philips-labs/terraform-aws-github-runner
- RunsOn docs: https://runs-on.com/docs/
- Nielsen Norman Group, "Progressive Disclosure": https://www.nngroup.com/articles/progressive-disclosure/
- Sophia Prater, Object-Oriented UX (OOUX): https://www.ooux.com/
- Carbon Design System and Atlassian Design System, list-detail and navigation guidance
  (general; no single page cited).

crsp sources: machines spec R5.40, R5.97 to R5.102; web-console spec R5.200, R5.201, R5.204,
R5.206 and the Setup tabs line (CRSP820, specified, not built); runners spec R5.219 to
R5.223; RES24 plan section 2; RES25 report section 6.1; owner decision D711 (15 Dec).
