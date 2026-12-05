# LOOK151 Doctor map: which element each check belongs to

Sources: `apps/controller/internal/doctor/checks/*.go` (every `doctor.NewCheck`, plus the workflow ids from
`insights/workflows/checks.go` `AllChecks`), `apps/ci-run-prototype/src/checks.ts` and `doctor6.tsx`.
There is no `internal/doctor/fixes/` folder: a fix is a `Fix` (text, command, link) on each finding, and three
checks also offer one button (`Action`: `remove_runner_leftovers`, `remove_github_runner`, `remove_runner_record`,
run by `POST /api/v1/doctor/registration-fixes` and the leftovers call).

Element = where a person would look for it: **Repository**, **Machine**, **Runner**, **Pool** (GitHub App,
controller, update, settings that act on the whole pool), **None** (not a setup problem).
The rule used: a finding goes to the element its subject names (`Subject.Kind`), and a check whose subject is the
controller only in its "could not read" skip line is placed by what it checks.

## 1. Controller checks (94)

### Repository (20)

| Check id | What it says | Today's link |
|---|---|---|
| `repo.vars` | the repository variables crsp needs are missing or wrong | /repositories |
| `repo.vars.runner` | a runs-on variable names no runner | /repositories |
| `repo.waiting` | jobs wait: no machine up for an OS it uses, fallback off (info) | /repositories/{id} |
| `repo.fallback` | jobs run on GitHub-hosted runners because of the fallback | /repositories |
| `repo.ephemeral_capacity` | it uses ephemeral runners only, no machine can make one | Add runners |
| `repo.coverage` | a job needs something the pool does not offer yet | /repositories |
| `repo.runson_always` | runs-on still points at the pool while the pool is off for it | /repositories |
| `demand.quiet` | jobs are queued on GitHub but crsp saw no demand | /doctor |
| `assign.unserved` | a queued job no machine can ever serve | /jobs |
| `assign.waiting` | a queued job waits longer than allowed | /jobs |
| `workflow.labels` | a runs-on line has no runner with those labels | needs link |
| `workflow.generic` | a job uses a generic label (self-hosted only) | needs link |
| `workflow.perjob` | runs-on still reads the OS variable, not the per-job one (info, offers a PR) | needs link |
| `workflow.unresolved` | a runs-on expression crsp cannot read | needs link |
| `workflow.timeout` | a job has no timeout-minutes | needs link |
| `workflow.retry` | a step retries in a loop | needs link |
| `workflow.matrix_axis` | a matrix axis crsp cannot route | needs link |
| `workflow.step_order` | slow steps before fast checks | needs link |
| `workflow.cache` | a cache step is missing or wrong | needs link |
| `workflow.slow_tests_on_pr` | slow tests run on every pull request | needs link |

(The six ids after `workflow.unresolved` are the workflow file checks, `AllChecks` in
`insights/workflows/checks.go`, ids from `insights/insights.go`.)

### Machine (48)

| Check ids | What they cover |
|---|---|
| `machine.online`, `machine.load.fresh`, `machine.load.measured`, `machine.load.budget` | reachable, load numbers fresh and within its budget |
| `machine.engine`, `machine.disk`, `machine.guard.disk`, `machine.floor.disk`, `machine.docker.compact`, `machine.pool.memory` | container engine, disk floors and guard, Docker disk compact, pool memory |
| `machine.runner_leftovers` (button Remove) | runner services an older install left on it |
| `machine.reset` | settings or runners look reset after it joined again |
| `cache.cap`, `cache.disk` | runner caches on it over their cap, cache drive low |
| `runner.registrations` | the machine holds too many GitHub registrations |
| `runner.slots` | more runners for one repository than slots; slot wait over the cap |
| `runner.packages` | an extra package set failed to install on it |
| `security.reach` | info per served repository plus a warning per machine; placed on the machine |
| `machine.health.disk`, `.restart`, `.sleep`, `.battery`, `.clock`, `.versions`, `.heartbeat`, `.oom`, `.throttle` (9) | the machine's health signals |
| `backend.baseimage` | the runner base image is missing on it (it takes no job) |
| `container.engine`, `.image.current`, `.layer.tools`, `.toolcache`, `.warm`, `.records`, `.memory-cap`, `.browsers` (8) | its container pool |
| `kvm.wslconfig`, `kvm.module`, `kvm.host`, `kvm.container`, `kvm.label` (5) | VM acceleration on it |
| `vm.accel`, `vm.tools`, `vm.seedtool`, `vm.basedisk`, `vm.disk`, `vm.network`, `vm.packages` (7) | its VM backend |

Count: 4 + 6 + 1 + 1 + 2 + 1 + 1 + 1 + 1 + 9 + 1 + 8 + 5 + 7 = 48.

### Runner (16)

| Check ids | What they cover |
|---|---|
| `runner.detected`, `runner.service`, `runner.logon` (button Start) | the runner exists, its service runs and can sign in |
| `runner.registered` (button Remove record), `runner.orphan` (button Remove from GitHub) | crsp's record and GitHub's list agree |
| `runner.listener`, `runner.hooks`, `runner.hookrun` | it listens for jobs, its job hooks are in place and ran |
| `runner.toolcache`, `runner.cachewrite`, `runner.symlink` | its tool cache and cache folder work |
| `runner.labels.generic` | it carries only generic labels |
| `runner.tools.plan`, `runner.tools.same` | its tools match its plan and its twins |
| `runner.unclean` | clean-up after a job failed; it takes no job until clean |
| `runner.light_leftover` | a light runner an older version made could not be removed |

### Pool as a whole (10)

| Check id | Why pool |
|---|---|
| `github.app.installation`, `github.app.permissions`, `github.webhook` | the one GitHub App |
| `install.agent_packages` | the agent installers in this release |
| `runner.pin_age` | the pinned runner version (an update) |
| `timers.mode`, `listener.gate` | pool settings that only report (info) |
| `runner.postgres_logins` | database logins no runner uses (one server for the pool) |
| `controller.crash_files`, `controller.log_store` | the controller itself |

### None: 0

Every controller check is about setup or health. Job failures and slow tests are Analytics (D75), not Doctor.

### Controller totals

| Element | Checks | Share |
|---|---|---|
| Machine | 48 | 51% |
| Runner | 16 | 17% |
| Repository | 20 | 21% |
| **Repo + machine + runner** | **84** | **89%** |
| Pool as a whole | 10 | 11% |
| None | 0 | 0% |
| Total | 94 | 100% |

Today's links (from `Link:` in the checks): 23 go to `/runners` (the list, not the runner), 14 + 4 + 3 to
one machine, 5 to `/repositories` (the list), 1 to one repository, the rest to `/settings`, `/jobs`, `/doctor`.
The console rewrites them (`serverLinks.ts`); `/repositories/{id}` becomes `/setup/pool/{id}`, which no route
answers (the route needs owner and name). So a person who presses Open on a repository finding lands on a list
or on Not found, and on a runner finding always lands on the Runners list.

## 2. Prototype Doctor (44 check kinds, 11 problem kinds)

The prototype shows two things: **problems** (each with a fix, `problemsAt` in `doctor6.tsx`) and **checks**
(`allChecks`: 14 live "Pool" checks, 2 registration checks, then `serverChecks()` in `checks.ts`). Per-repository
and per-machine checks repeat for each repository and machine; counted once per kind here.

### Problems (what "Needs you" lists)

| Problem id | Title (demo) | Element |
|---|---|---|
| `drain-{m}` | {machine} is draining for a restart | Machine |
| `m-{m}` | {machine} is offline since ... | Machine |
| `docker` | Docker is not running on GameRoomPC | Machine |
| `disk` | Linux server disk is 94% full | Machine |
| `leftovers` | N runner services left by an older install | Machine |
| `service` | The runner service did not start on Windows build box | Runner |
| `gh-only` | A runner is on GitHub but crsp has no record of it | Runner |
| `crsp-only` | crsp has a record of a runner that GitHub does not know | Runner |
| `mac-queue` | macOS jobs wait for the one Mac | Pool (capacity) |
| `webhook` | GitHub does not answer the webhook | Pool (GitHub App) |
| `flaky` | personal-finances-management failed a time zone test | None (a test, belongs in Analytics/runs) |

Problems: machine 5, runner 3, pool 2, none 1. Repo + machine + runner = **8 of 11 (73%)**.

### Checks

| Group in the prototype | Check kinds | Element |
|---|---|---|
| GitHub and webhook (8) | webhook, app-perm, app-key, rate, public-addr, polling, real-hooks, signin-cb | Pool |
| Repositories (5) | vars-{r}, labels-{r}, fallback-{r}, webhook-{r} (last event seen), stuck-runs | Repository |
| Machines (7) | hb-{m}, ver-{m}, crash-{m}, clock-{m}, kvm-{m}, vm-{m} | Machine (6) |
|  | logon-{m} (runner service sign-in) | Runner (1) |
| Runners (4) | reg, listener | Runner |
|  | labels-ok (runner labels match the workflows) | Repository |
|  | version-gate (runner program version) | Pool (update) |
| Images and caches (4) | base-image, vm-disk | Machine |
|  | cache-hit, registry | Pool |
| Registration (2) | orphan-gh, orphan-crsp | Runner |
| Pool, live (14) | machines, docker, disk, failures, leftover, clock | Machine (6) |
|  | runners | Runner (1) |
|  | labels, demand | Repository (2) |
|  | capacity, app, cache, images, install | Pool (5) |

| Element | Check kinds | Share |
|---|---|---|
| Machine | 14 | 32% |
| Runner | 6 | 14% |
| Repository | 8 | 18% |
| **Repo + machine + runner** | **28** | **64%** |
| Pool as a whole | 16 | 36% |
| Total | 44 | 100% |

The prototype's "Pool" live group mixes machine, runner, repository and pool checks under one name, and its
GitHub group has 8 pool checks the controller folds into 3. Mapped by subject, the prototype is lower than the
controller only because of those extra GitHub rows.

## 3. Answer

**Yes. Doctor is mostly about repositories and machines/runners.** 84 of the controller's 94 checks (89%) and
8 of the prototype's 11 problem kinds (73%) belong to one repository, one machine or one runner. Only the
GitHub App, the update/pin, two report-only settings and the controller's own files are pool-wide (10 checks).
Machines alone carry half of all checks.

Consequence for the proposal: each finding already carries its subject (`Subject.Kind` and `ID`), so it can be
shown on that element's row and page with the same fix, and Doctor stays the one list of everything. What has to
change is where the links point: a runner finding should open that runner, a repository finding that
repository (today: the list, or a dead address).
