# LOOK151 Proposal: Setup = Repositories + Machines, problems on their element

Basis: `doctor-map.md` (89% of the controller's 94 checks and 8 of 11 prototype problems belong to one
repository, machine or runner) and `setup-today.md` (what is hard to follow). For the prototype first; the
console follows after the owner reviews the prototype.

## 1. The idea in three lines

- Setup has two elements: **Repositories** (what sends jobs) and **Machines** (what runs them; runners live
  inside a machine). Everything else is a pool setting, placed under **Pool settings** on the Setup page.
- Every Doctor finding is shown on its element: a row with "Needs you" in the list, and the problem with its
  Fix on the element's page. Same title, same fix text, same button as on Doctor.
- Doctor stays the one list of all problems (Needs you first, D65); each row opens its element's page at the
  problem.

## 2. Routes

| Route | Page | Status |
|---|---|---|
| /setup | Setup (hub: two element boxes + pool settings) | changes |
| /setup/repositories | Repositories list | new (replaces the landing pane and console /setup/pool) |
| /setup/repositories/add | Add a repository (wizard) | moves from /setup/repos/add |
| /setup/repositories/:owner/:name | One repository | moves from /setup/repos/:owner/:name |
| /setup/machines | Machines list (the console table) | new in the prototype (LOOK150 builds the table) |
| /setup/machines/add | Add a machine (wizard) | stays |
| /setup/machines/:id | One machine (runners, Add runners, problems, settings) | changes |
| /setup/machines/:id/runners/:runner | One runner | new |
| /setup/sizes | Sizes and backends | stays |
| /setup/images | Images and caches | stays |
| /setup/cloud | Cloud overflow | stays |
| /setup/github | GitHub App | new (from Doctor checks and the console Pool setup tab) |
| /doctor | Doctor | changes (links only) |
| /pool/machines, /pool/machines/:id | live views (D64) | stay; their Problems pane is replaced by one line linking to the setup page |

Dropped, answering **Not found** (no redirects): /setup/runners, /setup/repos/add, /setup/repos/:owner/:name.
Also remove the prototype's existing redirects (`/settings/cloud`, `/pool/visual`, `/pool/runs/:id`,
`/pool/jobs/:id`, catch-all `*` -> Now) and let them answer Not found.

## 3. Wireframes

Legend: `[Button]` primary, `(Button)` secondary, `<chip>`, `>` a link to a page, `!` Needs you.

### 3.1 Setup (hub)

```
Setup
2 repositories and 1 machine need you. 4 of 5 machines take jobs.

+-- Repositories --------------------+  +-- Machines ------------------------+
| 5 use the pool                     |  | 5 machines, 11 runners, 14 slots   |
| ! 2 need you                       |  | ! 1 needs you                      |
|   personal-finances: runs-on       |  |   Linux server: disk 94% full      |
|   ci-runners: variables missing    |  |                                    |
| > Open repositories                |  | > Open machines                    |
+------------------------------------+  +------------------------------------+

Pool settings
  > GitHub App           installed on luis-mc, webhook answers
  > Sizes and backends   small to xl; Docker, Tart, host, native Windows
  > Images and caches    Linux and macOS images up to date, 14 GB of caches
  > Cloud overflow       Off: every job stays on your machines
  > Pool name            luis-mc pool  (Rename)

                                   (Add a machine)   [Add a repository]
```

No tabs (the hub replaces them). Two boxes of one size side by side (CORE-7); one column on a phone.
Primary: **Add a repository** (a pool without repositories does nothing); Add a machine is secondary. A pool
setting with a problem shows `!` and the finding's title on its line (e.g. "GitHub App ! webhook not answered").

### 3.2 Repositories

```
Setup > Repositories
5 repositories use the pool. 2 need you.

[Search repositories]  <All> <Needs you> <Using the pool> <Not using the pool>
5 repositories
| Repository              | State            | Runs on               | Jobs today | Action      |
| ! personal-finances     | Needs you        | 2 machines            | 14         | (Fix)       |
|   runs-on lines name no runner: 2 jobs                                                |
| ! ci-runners            | Needs you        | -                     | 0          | (Fix)       |
|   repository variables missing                                                        |
|   website               | Using the pool   | GameRoomPC, Linux srv | 31         |             |
|   old-scripts           | Not using        | GitHub-hosted         | 2          | (Turn on)   |

                                                            [Add a repository]
```

Rows with problems first, the finding's title under the name (same words as Doctor). Fix opens the repository
page at its problem; when the finding has a one-click fix with no choice, the row runs it (D27: fix buttons in
rows). Turn on / Repair for many at once stays as selection, as in the console.

### 3.3 One repository

```
Setup > Repositories > personal-finances
Uses the pool. 2 problems need you.

Needs you (2)
  ! Two runs-on lines name no runner            workflow.labels
    ci.yml job e2e: [self-hosted, linux, gpu]; no runner has gpu.
    Fix: add a runner with gpu on a Linux machine, or change the line.   (Add runners)  (Show the change)
  ! Jobs wait: no macOS machine is up             repo.waiting
    Fix: nothing to do while the Mac restarts; turn on hosted fallback to not wait.   (Turn on fallback)

State          Uses the pool since 12 Nov. Last job 2 min ago.
Runners it uses
  | Machine      | Runners               | Slots for it |
  | GameRoomPC   | win-1, win-2          | 2            |
  | Linux server | linux-pool-1..3       | 3            |
Rules          labels, runner type, max parallel jobs, priority, public forks   (Change)
Hosted fallback  Off
Extra packages   none
Its last jobs  (5 rows, > all in Pool)
                                                      [Stop using the pool]
```

"Runners it uses" links each machine and runner to its page. Primary is the one thing done to the whole
repository (Use the pool / Stop using the pool). The checks that pass are one folded line "18 checks pass".

### 3.4 Machines

```
Setup > Machines
5 machines. 1 needs you.

[Search machines]   <Online> <Finishing jobs> <Not taking jobs>          5 machines
| Machine          | System         | Pool          | Load budget        | State         | Action   |
| ! Linux server   | Linux x64      | 6 CPU / 9 GiB | 85% memory, 60% CPU| Needs you     | (Fix)    |
|   disk 94% full                                                                                  |
|   GameRoomPC     | Windows x64    | 8 CPU / 16 GiB| 85% memory, 60% CPU| Online        | (Stop new jobs) |
|   Mac mini       | macOS arm64    | 2 VMs         | 85% memory, 60% CPU| Finishing jobs|          |
                                                              [Add a machine]
```

The console's Setup > Machines table as the owner likes it (search, three chips, columns Machine, System, Pool,
Load budget, State, Action), plus: a machine with a problem goes first, State reads **Needs you** and the
finding's title sits under the name; Action is Fix for it. A runner problem counts on its machine ("1 runner
needs you"). The per-machine "pool size" cards under the table are dropped (the Pool column and the machine page
carry it).

### 3.5 One machine

```
Setup > Machines > Linux server
Linux x64. Takes jobs. 1 problem on the machine, 1 on a runner.

Needs you (2)
  ! Disk is 94% full                        machine.disk
    Fix: crsp can clear old images and caches (12 GB).          (Clear 12 GB)
  ! linux-pool-4: crsp has a record GitHub does not know   runner.registered
    Fix: remove the record; nothing runs on it.                 (Remove)

Runners (4 of 6)                                     Slots: 3 busy of 6
| Runner        | Type       | Size   | State       | Current job              |
| linux-pool-1  | persistent | medium | Running a job | website #812 build     |
| ! linux-pool-4| persistent | medium | Needs you   | -                        |
...
Add runners                         (an open pane, not a fold; LOOK150)
  Room for 2 more on Linux server.  How many: <1> <2>   Labels: [x] linux [x] x64 [ ] gpu
  New runners get the labels you tick; jobs whose runs-on lines ask for them come here.
                                                          (Create 2 runners)
Settings      Backends, Budget and slots, Disk, When it works, Docker disk   (folded, each its own Save)
Service       Restart the service
Live view     > Linux server in Pool (load, disks, jobs over time)
                                              [Stop new jobs]
```

Problems of the machine and of its runners come first, each with its fix. One primary: **Stop new jobs** /
**Resume** (the machine-wide action; D20 words). Create N runners is the pane's own button, secondary in kind
(D27: fix and pane buttons stay in place, the bar holds the one primary).

### 3.6 One runner

```
Setup > Machines > Linux server > linux-pool-4
Persistent, medium, Linux x64. Not taking jobs: it needs you.

Needs you (1)
  ! crsp has a record GitHub does not know      runner.registered
    Fix: remove the record, or register it again.          (Register again)

Now           Running website #812 build, 4 min. Live log:
              | 12:04:11 npm ci ... added 812 packages
              | 12:04:19 vitest run ...                      (live tail, last 20 lines)
Runner        Type, State, Labels, Created, Version
Listener      Reports only (pool setting)
Dependencies  Keep downloaded dependencies [x]   1.2 GB   (Clear now)
Its last jobs (5 rows)
                                                          [Remove runner]
```

The live job log tail is round 1 (owner decision): it shows when the runner runs a job. Primary: the one
runner-wide action (Remove runner; Start when it is stopped).

### 3.7 Doctor

```
Doctor
3 problems need you. Last run 12:03.

Needs you (3)
| What is wrong                                   | Where                          |        |
| Disk is 94% full                                 | Machine Linux server           | > Open |
| crsp has a record GitHub does not know           | Runner linux-pool-4 (Linux server) | > Open |
| Two runs-on lines name no runner                 | Repository personal-finances   | > Open |

Checks   <Repositories 2 of 20 need you> <Machines 1 of 48> <Runners 1 of 16> <Pool 0 of 10>
Fix: Repositories / Machines / Runners / Pool        (the per-area tables, as now)
                                                          [Run checks again]
```

"Area" becomes **Where**: the element's kind and name, so the Open link is predictable. Open goes to the
element page with the problem in view: `/setup/repositories/:owner/:name#problem-{check}`,
`/setup/machines/:id#problem-{check}`, `/setup/machines/:id/runners/:runner#problem-{check}`, a pool setting
page for Pool. The groups become the four elements (the 7 controller groups fold: machine + backend -> Machines,
runner -> Runners, repo + workflow -> Repositories, github + controller -> Pool).

## 4. What moves, what is dropped, what stays

| Item | From | To |
|---|---|---|
| Repositories pane on /setup | landing | its own list /setup/repositories; a summary box on the hub |
| Machines pane on /setup | bullet list | console table at /setup/machines; a summary box on the hub |
| Runners to fix (landing), Needs a fix (/setup/runners) | landing, runners page | the machine's and runner's "Needs you" |
| /setup/runners | page | **dropped** (Not found); runners are on their machine (D32 grouping by machine kept) |
| Runner detail | none in prototype | /setup/machines/:id/runners/:runner |
| Machine Problems pane | /pool/machines/:id | /setup/machines/:id; Pool view keeps one line "1 problem, > fix it in Setup" |
| More setup box | landing | **Pool settings** list on the hub |
| GitHub App | Doctor only (prototype), Pool setup tab (console) | /setup/github, a line in Pool settings |
| Pool name, Rename | console Summary tab | a line in Pool settings |
| Setup tabs (console) | 6 tabs | **dropped**, the hub replaces them |
| Pool size cards under the machines table | console list | dropped (Pool column + machine page) |
| PoolSummary pane | landing | dropped; its numbers go in the lead and the two boxes |
| Doctor | areas, Open to a list | Where = element, Open to the element at its problem |
| Add a repository / Add a machine wizards | as now | stay, under their element |
| /pool/machines live table | Pool | stays (D64) |

## 5. Words (plain English, new ones go to `content`)

Needs you; Fix; Open repositories; Open machines; Pool settings; Runners it uses; Slots for it; Where;
Room for N more on {machine}; Create N runners; Stop new jobs / Resume; Live log. "Slots" stays the word for
jobs at once (D56); "Runners" is the capacity you add (D29); "Runner type" persistent/ephemeral (D51).

## 6. Design system check (for the build task)

CORE-1 (one problem row looks the same on list, page and Doctor), CORE-3 (headline names the element), CORE-4
(Pool setup renamed Repositories), CORE-5 (one primary per screen, listed per wireframe), CORE-6 (every Doctor
Open lands on the problem: no dead ends), CORE-7 (two hub boxes one size). Shared parts: Table, Pane, Status,
Chips, SearchBar, ActionBar, Facts, CheckRow. A shared "ProblemRow" (title, check id, detail, Fix text, button)
used on Doctor and on every element page is the one new part; it goes to `next-version` first.

## 7. Decisions this touches

| Decision | Holds? |
|---|---|
| D63 "A Pool setup tab holds Repositories" | **Contradicted, flagged.** The owner's new words ask for Repositories as one of two elements and no tabs. Recommend: replace D63 with "Repositories is one of two Setup elements". |
| D64 Setup = config, Pool = live | Holds; problems move to the config page (where the fix is). |
| D65 Needs you first on Doctor | Holds. |
| D27 fix buttons stay in rows; one primary per screen | Holds; each wireframe names its one primary. |
| D32 runners grouped by machine | Holds, stronger: runners live only under their machine. |
| D29, D56, D51 words | Hold. |
| No redirects; slots; live log tail round 1; no Setup tabs if the hub replaces them | Hold (redirects in the prototype removed). |

## 8. Open questions (each with a recommendation)

1. **Runner address**: `/setup/machines/:id/runners/:runner` (nested) or `/setup/runners/:id` (flat, as the
   console has)? Recommend nested: the address says where the runner lives; the old flat one answers Not found.
2. **Repository address**: `/setup/repositories/:owner/:name` or keep `/setup/pool/:owner/:name`? Recommend
   `/setup/repositories/...`: matches the word on screen; also fixes Doctor's dead `/setup/pool/{id}` link.
3. **Hub primary**: Add a repository or Add a machine? Recommend Add a repository once a machine exists, Add a
   machine while there is none (the first-run steps already do this).
4. **Repository-wide problems caused by a machine** (e.g. `repo.waiting` because the Mac is off): show on both?
   Recommend: show on the repository (where the person feels it) with a link to the machine; Doctor lists it once.
5. **Pool-wide findings** (GitHub App, update, controller files): on the hub's Pool settings line and on Doctor
   only? Recommend yes; plus the header "Needs you" count, as now.
6. **Workflow file checks** (`workflow.timeout`, `retry`, ...) are advice, not breakage: Repositories or
   Analytics? Recommend: on the repository page in a folded "Workflow advice" pane, never as Needs you (D75 keeps
   suggestions off Doctor's Needs you).
7. **Live machine page Problems pane**: drop it, or keep a copy? Recommend one line linking to Setup, so one
   problem has one home (CORE-1).
8. **Doctor links in the controller**: findings carry list links (`/runners`, `/repositories`). Recommend the
   controller builds element links from `Subject` (one helper), a small backend task in the console round.
9. **The `flaky` demo problem** is a failing test, not setup. Recommend moving it from Doctor to Analytics >
   Failures in the prototype.
