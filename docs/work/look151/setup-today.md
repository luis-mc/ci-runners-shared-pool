# LOOK151 Setup today: prototype and console

## 1. Prototype (`apps/ci-run-prototype`, branch LOOK145-prototype-review)

Routes (`main.tsx`), Setup part:

| Route | Screen | What is on it, in order |
|---|---|---|
| /setup | `SetupScreen` (setup6) | lead "N repositories use the pool, N need you"; live line; pane **Runners to fix** (only with trouble); two panes side by side: **Repositories** (problem rows, then "N on the pool" as a run of links) and **Machines** (a list: state, name, OS, runners, slots busy); `PoolSummary`; pane **More setup** (Runners, Images and caches, Cloud overflow, Size and backends); bar: primary **Add a repository**, secondary **Add a machine** |
| /setup/repos/add | `AddRepoScreen` | wizard: 1. Repository, 2. runs-on |
| /setup/repos/:owner/:name | `RepoSetupScreen` | Where its jobs go; runs-on: who changes it; Checked live by crsp; rules (`RepoRulesPane`); rollout and sizes; stuck jobs; turn off; Its last jobs |
| /setup/machines/add | `AddMachineScreen` | wizard: 1. System and name, 2. How to add it, 3. The machine joins |
| /setup/machines/:id | `MachineSetupScreen` | **Runners to fix**; problems (`MachineProblems`); **Runners** (rows, Add runners); machine actions; limits |
| /setup/runners | `RunnersScreen` | **Needs a fix**; **By machine** (one row per machine, "Manage runners" to the machine page) |
| /setup/images | `ImagesScreen` | image problems; Images; Caches |
| /setup/sizes | `SizesScreen` | Sizes table; Backends allowed; demand |
| /setup/cloud | `CloudScreen` | cloud overflow |
| /pool/machines | `MachinesScreen` (machines8) | **Machines / All machines** live table: Machine, Status, Runners busy, CPU, Memory, Disk used, Last seen, Version |
| /pool/machines/:id | `MachineScreen` | live machine: problems (`ProblemsPane`), disks, facts, stats, jobs over time |
| /doctor | `DoctorScreen` (doctor6) | Needs you (problems with fix), checks grouped Pool / GitHub and webhook / Repositories / Machines / Runners / Images and caches |

Redirects still in the prototype: `/settings/cloud`, `/pool/visual`, `/pool/runs/:id`, `/pool/jobs/:id`, and the
catch-all `*` -> Now. These break the owner rule "old addresses answer Not found" (see proposal, Routes).

Where a person meets each element:

| Element | Places (prototype) |
|---|---|
| Repository | /setup Repositories pane (as a problem row, or a name in a run of links); /setup/repos/:owner/:name; Doctor "Repositories" checks (no link to the repository) |
| Machine | /setup Machines pane; /setup/machines/:id (config); /pool/machines and /pool/machines/:id (live, with its own **Problems** pane); Doctor problems |
| Runner | /setup "Runners to fix"; /setup/runners (by machine, no runner rows); rows inside /setup/machines/:id; Doctor problems. **No page for one runner.** |

## 2. Console (`apps/controller-console`)

Setup layout with tabs (`SetupLayout.tsx`): **Summary, Machines, Runners, Images and caches, Size and backends,
Pool setup** (D63 put Repositories in "Pool setup").

| Route | Screen | What is on it |
|---|---|---|
| /setup/summary | `SetupSummary` | cards Machines / Runners / Repositories; Setup steps; Pool name (Rename) |
| /setup/machines | `MachinesList` | pane "Machines {n}": search "Search machines", chips **Online / Finishing jobs / Not taking jobs**, count "N machines", table **Machine, System, Pool, Load budget, State** (an **Action** column exists only in the row-actions layout); one "pool size" card per machine below; primary **Add a machine** |
| /setup/machines/:id | `MachineDetail` | header button Stop new jobs / Resume; Facts; Uptime; Recovery; Service (Restart); When it works; Docker disk; form Backends, Budget and slots, Disk, pool size; Leave pool; Save bar |
| /setup/machines/:id/ready, /restart | wizards | dependency setup; restart |
| /setup/runners | `RunnersList` | one pane per machine, table Name, Type, Size, System, State, Current job, Managed, Action; search and Filters; select and Delete N; primary **Add runners** |
| /setup/runners/:id | `RunnerPage` | jobs; needs-you messages (Register again, Start); Runner facts; Listener; Dependencies; Save |
| /setup/runners/add | `AddRunnersPage` | wizard Runners, Review, Registering, Done |
| /setup/images, /setup/images/... | images, registry | images and caches, registry budgets, mirror |
| /setup/size | `SizePage` | sizes and backends |
| /setup/pool | `RepositoriesList` | pool health tiles; **Needs you**; **Using the pool**; **Not using the pool**; bar Turn on N / Repair N, Add a repository; then GitHub App, Pool per organization, Switch to crsp runners |
| /setup/pool/:owner/:name | `RepositoryDetail` | Use pool / Stop using pool; problem message; **What this repository needs**; State; Policy; Hosted fallback; Extra packages |
| /setup/pool/turn-on, /rename, /change | wizards | turn on the pool for repositories; rename pool |
| /doctor | `DoctorScreen` | Needs you table (What is wrong, Area, Open); area cards; one "Fix: {Area}" table per area; primary Run checks again |

No Setup page in the console shows a Doctor finding. Doctor's Open goes to `fix.link` when there is one, else to
the area's list (`/setup/machines`, `/setup/runners`, `/setup/pool`, `/setup/size`, `/settings`). A repository
finding's `/repositories/{id}` is rewritten to `/setup/pool/{id}`, which matches no route.

## 3. What is hard to follow, and why

1. **The two things a person sets up are not the shape of the page.** A person adds repositories and adds
   machines (with runners on them). Prototype /setup puts these next to "Runners to fix", a pool summary and a
   "More setup" box of four links; the console splits them over six tabs where Repositories is called "Pool
   setup" and Runners is a sibling of Machines though every runner lives on one machine. CORE-3 (one headline
   says where you are), CORE-4 (nothing to decode: "Pool setup" means repositories).
2. **Runners are in three places and own none.** Prototype: landing "Runners to fix", /setup/runners (only a
   list of machines with "Manage runners"), and the machine page. No runner page, so a runner problem has no
   home. Console: a runner page exists but Doctor never links to it. CORE-1 (same thing behaves the same),
   CORE-6 (no dead ends).
3. **A machine has two pages.** Prototype: /setup/machines/:id (config) and /pool/machines/:id (live, with its
   own Problems pane); problems show on the live one, the fix sits on the config one. D64 keeps both views, but
   the problems should be on the one you fix from. CORE-1, CORE-4.
4. **Problems live only on Doctor (console) or are scattered (prototype).** Console Setup pages show no
   finding; Doctor's Open drops you on a list. Prototype shows trouble on the landing, on the machine page and
   on Doctor, each with different words ("Runners to fix", "Needs a fix", "Needs you"). CORE-1, CORE-5 (say what
   comes next).
5. **The machines list differs.** The owner likes the console's Setup > Machines table (search, three chips,
   Machine/System/Pool/Load budget/State). The prototype landing uses a bullet list and /pool/machines a
   different live table. CORE-1, CORE-2 (reused parts). LOOK150 is porting the console table now.
6. **Pool-wide settings hide behind "More setup".** Sizes, images and caches, cloud overflow sit in one fold-like
   box under the repositories and machines; the GitHub App is on the repositories tab in the console and on
   Doctor only in the prototype. CORE-3, CORE-7 (boxes next to each other differ in kind and size).
7. **Two primary actions compete.** Prototype /setup: Add a repository (primary) and Add a machine (secondary)
   are right, but each pane also carries its own buttons; the console Repositories tab has Turn on N as primary
   and Add a repository as secondary. One primary per screen holds (CORE-5); the issue is which one, per screen.
8. **Redirects in the prototype** contradict "old addresses answer Not found".
