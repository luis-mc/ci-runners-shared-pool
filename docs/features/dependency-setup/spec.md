---
id: dependency-setup
title: Dependency setup
apps: [controller, agent, web-console, cli]
topics: [machines, runners, isolation, install, operations, ui]
status: building
version: 0.0.0
owner: owner
type: reference
code: ["apps/controller/internal/agent/backends.go", "apps/controller/internal/agent/engine.go", "apps/controller/internal/doctor/checks/engine.go", "apps/controller/internal/backend/container/**", "apps/controller/internal/machines/**", "apps/controller-console/src/screens/runners/**", "apps/controller-console/src/screens/setup/**", "apps/controller-console/src/screens/dependencies/**", "apps/controller/internal/depstore/**", "apps/controller/internal/depsetup/**"]
design_system: [CORE-1, CORE-3, CORE-4, CORE-5, CORE-6, UX-5, UX-6, UX-9, UX-13, UX-26, UX-29, UX-30, UX-38, UX-42, UX-54, UX-62, "components 4, 16, 18, 19, 26, 39, 48"]
last_verified: 2026-12-22
artifact:
generator: luismc-docs 2.6.1
---
# Dependency setup

Study CRSP243; milestone M1 built in CRSP248 (see section 11). M2 and M3 are not built. The top half (sections 1 to 4) is for every reader; the bottom half (5 to 12) is for engineers.

## 1. In one paragraph

Owner question: if Docker is uninstalled, will crsp install it and make the images and containers (`crsp-pool:*`, `crsp-persistent-pool`) so everything works, simply and guided? **Today: no.** crsp detects a missing engine and says so, but it installs nothing. Once an engine answers, crsp does make the images and the pool container by itself. This page proposes the missing half: a guided, consented, verified **dependency setup** in the web app, used by Setup, Add machine and Add runners, for each system, runner type and target machine, with no terminal.

## 2. Why

**Problem.** A fresh Windows PC with no Docker gets: Persistent greyed with "the container backend is not allowed", a doctor warning whose fix is "install Docker in WSL2 (preferred) or Docker Desktop", and no way forward inside the app. The user must leave crsp, pick an installer, reboot, return. That breaks CORE-6 (guided) and the owner rule that the web app does everything.

**Users.** The owner and admins adding a machine or a runner. Viewers see state only.

**Goals.**

- Name what is missing, why it matters, what will be installed, how long, and how to undo it, before anything changes.
- Install with consent, verify, and recover from failure, from the web app.
- The same flow for Setup, Add machine and Add runners.
- Idempotent: running it again on a good machine changes nothing.

**Non-goals.**

- Buying or accepting a licence for the user (D-DEP-4).
- Changing a Docker Desktop setting that crsp does not own (the doctor already says crsp never does).
- Managing Kubernetes; crsp does not use it.

## 3. How it works

### 3.1 What crsp does today (read from the code, 25 Nov 2026)

| Thing | Detected | Installed | What happens when missing |
|---|---|---|---|
| crsp itself | yes | **yes**: MSI, `install.sh`, SSH join (the Windows path downloads the installer and checks its SHA-256, `apps/controller/internal/machines/sshwin.go`) | n/a |
| Docker command and engine | yes: `docker version` (`apps/controller/internal/agent/backends.go` `detectDocker`); reasons `docker is not installed`, `docker is installed but the engine does not answer; start Docker` | **no** | backend `Present=false`/`Usable=false`; container runners cannot start |
| Engine kind | yes: Docker Desktop, Docker in WSL2 via Windows CLI, via `wsl docker`, native (`apps/controller/internal/agent/engine.go` `DetectEngine`); Linux or Windows containers (`ContainerOS`) | no | `EngineNone` with a reason |
| WSL2 | yes: `wsl --status`, `wsl --version`; reasons `wsl.exe is not installed`, `WSL is installed but not ready; run wsl --install` | **no** | reason text only |
| Podman, nerdctl, Hyper-V, KVM, Tart, Firecracker | yes (`backends.go`) | no | reason text only |
| Doctor check `machine.engine` | yes | no; "never starts or changes an engine" | Warning with a **text** fix (`engineFix`: start Docker Desktop, `sudo service docker start`, or "install Docker"); a link to the machine page |
| Add runners page | gone: the old address redirects (`AddRunnersRedirect.tsx`) | no | Persistent greyed with the reason; note "The container backend must be allowed on the machine" |
| Image `crsp-pool:<key>` | yes (local engine) | **yes, once an engine answers**: ensure-image order is local, then registry by digest, then a local build from the embedded `images/` Dockerfiles (registry R5.13; `apps/controller/internal/backend/container/ensure.go`) | job waits for the controller; build is local |
| Container `crsp-persistent-pool` and its two volumes | yes | **yes, once an engine answers**: `StartPersistent` makes the pool container run, with `docker run` and checked arguments (runners R5.93, `persistent.go`) | start fails with a crsp error |
| `pool-refresh` | not a crsp command; it is the dev-standards script. Open task OPS95 records that it built the image but did not make a missing container | n/a | lesson: crsp's own path must create a missing container, never assume it exists |

**Answer to the owner.** Docker uninstalled: crsp reports it and stops. Docker installed and running: images and containers are made without a step from the user. The gap is only the engine (and, on Windows, WSL2 under it).

### 3.2 Proposed flow

```mermaid
flowchart TD
  start[Setup, Add machine or Add runners picks system, type, machine] --> detect[Detect: what the plan needs vs what the machine reports]
  detect --> ok{All present and answering?}
  ok -- yes --> go[Continue the original wizard]
  ok -- no --> explain[Explain: what is missing and why, in plain words]
  explain --> offer[Offer: choices with size, time, admin and reboot, licence note, how to undo]
  offer --> pick{User picks}
  pick -- Install for me --> consent[Review step: Nothing has changed yet. Ask yes]
  pick -- I will do it myself --> manual[Show the exact steps, then Check again]
  pick -- Use another machine --> back[Back to the machine choice]
  consent --> install[Installing: live progress, Stop where safe]
  install --> reboot{Reboot needed?}
  reboot -- yes --> hold[Pause with a saved plan, Restart now or Later]
  hold --> resume[Agent returns; crsp resumes at Verify]
  reboot -- no --> verify
  resume --> verify[Verify: engine answers, kind and container OS right, test container runs]
  manual --> detect
  verify -- pass --> prepare[Prepare: image crsp-pool, pool container, volumes]
  prepare --> done[Done: what really changed, how to undo]
  done --> go
  verify -- fail --> recover[Recover: reason, retry, roll back what crsp added, or manual steps]
  recover --> offer
```

Every box that changes something is a step of one wizard (UX-5, UX-30, UX-54), drawn by the shared wizard part. The page passes data only.

### 3.3 What the plan needs

The need comes from the choice, never from a global rule:

| Choice | Needs |
|---|---|
| Linux runner, ephemeral or persistent, on a Linux machine | container engine (Docker Engine, or Podman as an allowed backend) |
| Linux runner on a Windows machine (container runner, R5.93, R5.139) | WSL2, then an engine that runs Linux containers (Docker in WSL2 preferred; Docker Desktop allowed) |
| Linux runner on a macOS machine | a Linux VM engine (Docker Desktop, or another allowed engine); see D-DEP-9 |
| Windows runner on a Windows machine, macOS runner on a macOS machine (persistent, on the machine itself) | nothing beyond crsp |
| KVM, Hyper-V, Tart microVM runner | their own backend (out of scope here; same flow, other rows in 7.1) |

## 4. Screens and states

One wizard, "Get this machine ready", opened from the place that found the gap. Steps: Look, Choose, Review, Installing, Verify, Done ("Check" is a retired word in the design system, so the first step is "Look" and the retry button is "Try again"). Later steps are greyed (UX-5). Buttons that start work say so and are not pressable while they run (UX-13).

| State | What the user sees | Rules |
|---|---|---|
| Nothing missing | No wizard. The original wizard goes on. | CORE-4 |
| First run, engine missing (Windows) | Headline "This PC cannot run Linux containers yet". Facts: WSL2 missing, Docker missing. One primary: "Install WSL2 and Docker (about 10 minutes, one restart)". Beside it: "Do it myself", "Use another machine". | CORE-3, CORE-5, UX-6 |
| Engine installed but stopped | "Docker is installed but not running." Primary "Start Docker". No install. | UX-6, UX-38 |
| Review | List of exact items, sizes, admin and reboot, licence note, "Nothing has changed yet." Primary "Get {machine} ready" (guide: "Nothing is installed until you press the button."). "Not now" left. | UX-30, UX-38 |
| Running | Step name in "-ing" form, progress bar with bytes and time left, live log folded, Stop where it is safe. Primary says "Installing…" and is disabled. | UX-13, UX-29, components 16, 26 |
| Paused for restart | "Restart needed to finish." Primary "Restart this PC now" (asks first, UX-9). Other: "Later". Progress kept; crsp resumes when the agent is back. | UX-9, UX-6 |
| Stopped | What was done and what is left. Primary "Continue". Other: "Undo what was installed". | UX-30, UX-62 |
| Failed | What, why, what next, in words (Message, Problem tone). Primary "Try again". Others: "Show the steps for myself", "Undo". | UX-6, UX-26, component 18 |
| Done | What really changed (list), what to remove to undo, a Verify result with the engine version. Primary: back to the original task. | UX-30 |
| Done after reload | Same Done, read from the audit record. | UX-30, UX-54 |
| Machine offline | "crsp cannot reach <machine>." No install is offered. Primary "Try again". | UX-6 |
| Downloads (Setup, Images and caches, tab Downloads) | One card per dependency under Installers, Runner packages and Agent packages. Each card says its state in words: "Ready on the controller", "Ready, imported by you", "Not downloaded yet", "Not kept" (with the reason) or "Cannot be checked in this release". An admin has "Download now" (locks and says "Downloading") and "Import a file" (a file field and "Import", locked until a file is chosen). A viewer sees the facts and no button. The controller keeps a file only when its SHA-256 matches. | UX-13, UX-38, UX-58, components 14, 15, 18 |

The Setup page hands the layout two extras that only some layouts draw (CRSP511): its section tabs are marked as the section row, and each section names its `crsp` command (Machines `crsp machine list`, Runners `crsp runner list`, Pool setup `crsp repo list`), which a layout that shows command lines, such as Bulletin, draws under the title. Other layouts show the Setup page as before.

Words go into `content` before build (words such as "Get this machine ready", "Get {machine} ready", "Restart needed to finish").

## 5. Functional requirements

IDs `DEP1` and up. Milestone is a proposal.

**DEP1** (M1) — **Detect by need.** Before Add runners, Add machine and Setup continue, the controller asks the agent whether the plan's needs (3.3) are met. The result names each item: missing, installed but stopped, installed but wrong kind (for example Windows containers when Linux is needed), or ok. It reuses `DetectEngine`, `detectDocker`, `detectWSL2`; nothing new is guessed.

**DEP2** (M1) — **Explain before offering.** Each missing item has one sentence of why ("Linux runners on Windows run in a container, and containers need Docker"). No raw path or code is the main text (CORE-3).

**DEP3** (M1) — **Offer choices with facts.** For each item the offer shows: what will be installed (name, version, source), download size, disk use, typical time, whether admin rights are needed, whether a restart is likely, licence note where one applies (D-DEP-4), and how to undo. A recommended choice is marked; the others stay visible (CORE-4).

**DEP4** (M2) — **Install only with consent.** Nothing is installed until the Review step is confirmed. The consent is recorded (actor, machine, item, version, source, time) in the audit log. No install runs from a read-only role.

**DEP5** (M2) — **Install by the system's own safe method, from a pinned list.** crsp keeps a list of allowed installers per OS (name, source URL, SHA-256 or signature, minimum version). The agent downloads, checks the hash before running, and refuses a mismatch (as `sshwin.go` already does for crsp). No `curl | sh`. See 7.1.

**DEP6** (M2) — **Live feedback.** A running step shows three things from the `ProgressEvent` stream, all drawn by the shared wizard (component 4): (1) the **Terminal** (component 82, UX-88): each command, its output as it arrives, and per block the machine name, its role (controller or agent) and its system; it opens with the step and stays after it ends, and the copyable log of the manual steps stays component 39; (2) the **Download progress** line (component 83, UX-90): bytes done of the total, the measured speed and the time left worked out from it, "Measuring speed" until a rate exists; (3) the **honest bar** (component 16, UX-88/UX-89): the real percent of the whole job from weighted phases, and for a phase with no percent an indeterminate bar that names the phase, says why no percent is reported and shows the time elapsed, so the bar never sits stuck. The page passes events only. A silent wait over 10 seconds names what it waits for (UX-29). Design-system rules: UX-88, UX-89, UX-90, CORE-1, CORE-3, CORE-5, CORE-6.

**DEP7** (M2) — **Reboot is a step, not an accident.** If an install needs a restart, crsp stops, saves the plan (item list and next step) in the controller, tells the user, and offers Restart now or Later. It never restarts a machine with a running job without an explicit yes, and drains first (scheduling hold). After the agent reconnects, crsp resumes at Verify.

**DEP8** (M2) — **Verify.** Done is only after: the engine answers, `ContainerOS` is what the plan needs, and a small test container runs and is removed (`docker run --rm` of a tiny image the controller already holds or pulls through the registry mirror). A verify failure is a failed step, not a Done.

**DEP9** (M1) — **Prepare images and containers.** After verify, crsp prepares what the plan needs: `crsp-pool:<key>` through ensure-image (registry R5.13), the persistent pool container `crsp-persistent-pool` and its two volumes (R5.93). If the container is absent crsp creates it (the OPS95 lesson); an image that exists is not rebuilt. This already exists; the wizard shows its progress instead of hiding it in the runner start.

**DEP10** (M2) — **Recover.** Every failure ends with the reason, a retry, the manual steps (copyable), and an undo of only what crsp added in this run. Undo uses the recorded list; it never removes software that was there before (UX-62 asks first and names each item).

**DEP11** (M2) — **Idempotent.** Re-running on a machine that already meets the need detects it and changes nothing, like a declarative package check (research R4). A half-done earlier run is resumed from its record.

**DEP12** (M2) — **Per target machine.** The agent on the target does the install. For the controller's own machine it runs there. For a remote machine with a connected agent it is a command over the agent link. For a machine joined over SSH, before an agent runs, the install is offered after join, not during. An offline machine is not offered an install (4).

**DEP13** (M2) — **One flow, three doors.** Setup (first machine), Add machine (after join) and Add runners (at the machine or type choice) open the same wizard; coming back continues the original step with the choices kept. The machine's own page (`/setup/pool/machines/:id`) is a fourth door (CRSP711): when a backend its runners need, or any backend that runs Linux, is missing, not running or not usable, a Needs you note names what and its button "Get this machine ready" opens the wizard with the system and kind of the runner that needs it (Linux, ephemeral when no runner does) and `return` to the machine page; nothing is shown when all is usable or the machine is offline. "Fix the engine" on a runner row carries the runner's own system and kind the same way.

**DEP14** (M1) — **Doctor links to it.** `machine.engine` keeps its text fix and adds a link "Get this machine ready" to the wizard. The doctor still only reads (`machine.engine` today never changes an engine); the change is by the wizard.

**DEP15** (M3) — **Offline machines.** A machine with no internet installs from the controller first. The controller (which has internet) fetches each file it can pin, checks its SHA-256 against the pinned list of this release, keeps it in its data folder and serves it to its machines over the agent link (`/dep-files/<id>`, the pinned certificate applies). A machine asks the controller first and goes to the vendor only when the controller has no copy or the copy does not match the pinned SHA-256; the machine checks the SHA-256 again from its own pinned list, so the controller is a cache and never a source of trust. What the controller keeps: the pinned installers of the list (Docker Desktop on Windows), the GitHub runner packages (SHA-256 from the runner pins) and the agent packages (SHA256SUMS of the release). When the controller has no internet either, the console and the CLI import a file; it is kept only when its SHA-256 matches, and never otherwise. A dependency this release pins no SHA-256 for cannot be checked, so it is never kept: it shows "Cannot be checked in this release" and the wizard keeps "Do it myself". If a machine cannot reach the vendor and the controller has no copy, the job fails and says to open Downloads in the console (or run `crsp dependencies`).

**DEP16** (M1) — **No install without need.** crsp never installs a dependency that no runner choice asks for, never upgrades an engine the user installed, and never changes Docker Desktop's settings.

**DEP17** (CRSP498, built) — **A prefilled start.** The Add runners wizard takes its first values (os, machine, count, kind, labels) from the address, so the repository needs pane can open it ready. It starts nothing until the user presses Add.

**DEP18** (CRSP506, built) — **Back to where it started.** Opened with `return` (an address under `/setup/`), the Add runners wizard's Done button is *Back to Turn on the pool* and goes there, so the Needs step of Turn on the pool reads the needs again and shows the new runner. Without `return`, Done opens Runners as before.

## 6. Non-functional requirements

- **Safety.** Pinned sources, hash check before run, no shell string built from user input, no engine socket given to a job (R5.81 stays).
- **Time budget.** The offer shows a typical time; a run that exceeds 3 times its typical time says so and offers Stop.
- **Resumable.** Controller restart, agent restart or machine reboot never loses the plan.
- **Accessible and responsive.** UX-16, UX-17; checked at 360, 393 and 1300 px.
- **Privacy.** The install log redacts tokens and paths of the user's profile.

## 7. Design

### 7.1 Method per system (proposal; confirm each source at build)

| System | Missing | Recommended method | Admin | Restart | Notes |
|---|---|---|---|---|---|
| Windows 10 or 11 | WSL2 | `wsl --install --no-distribution` (Microsoft documents the command; a restart is usually needed) | yes | likely | Needs virtualization on in firmware: Verify reads it and says so when off (the user changes it in firmware; crsp cannot) |
| Windows | Docker in WSL2 | in the crsp WSL distro: Docker's apt repository install, then `systemctl`/service start; reached through `wsl docker` (an engine kind crsp already supports) | no more than WSL | no | Preferred: no Docker Desktop licence (D-DEP-4); matches `engineFix` text today |
| Windows | Docker Desktop (alternative) | Docker's installer, silent; WSL2 backend; the Docker MSI **reboots by default** unless told not to | yes (all users) or per-user | likely | Licence note; verify flag names against the current Docker page at build |
| macOS | engine | Docker Desktop through the Homebrew cask `docker-desktop` (Homebrew checks the file); crsp then opens the app and waits for the engine. The first start asks the user for a system permission that crsp cannot click. Without Homebrew: "Do it myself" | yes (the privileged helper prompt) | no | Needs a person at the screen once: the wizard says so and waits (D-DEP-9) |
| Linux (Debian, Ubuntu) | engine | Docker's signed apt repository, then the packages, then enable the service; remove conflicting unofficial packages first, with a yes | yes (sudo, no password prompt possible: see D-DEP-1) | no | The `get.docker.com` convenience script is for development and is not recommended for production; crsp uses the repository method |
| Linux (Fedora, Red Hat family) | engine | Docker's rpm repository: crsp fetches `docker-ce.repo` for `fedora`, `rhel` or `centos` (Rocky and Alma use `centos`) from download.docker.com over https, then `dnf -y install` the Docker packages and enables the service | yes | no | Conflicting unofficial packages are named, never removed without a yes (same rule as apt) |
| Linux (other families) | engine | "Do it myself" with exact steps | yes | no | Snap Docker is not supported by tools such as Coolify; crsp treats it as "installed, wrong kind" and says so |
| any | stopped engine | start the service or app; no install | per system | no | |

### 7.2 Per runner type and target machine

| Runner | Target | What the wizard installs | Then prepares |
|---|---|---|---|
| Ephemeral, Linux | Linux machine | engine | `crsp-pool:<key>`, job network |
| Ephemeral, Linux | Windows machine | WSL2, engine in WSL2 | the same |
| Persistent, Linux | Windows machine | WSL2, engine in WSL2 | `crsp-pool:<key>`, `crsp-persistent-pool`, volumes `-state`, `-deps` |
| Persistent, Linux | Linux machine | usually nothing (runs on the host); engine only if the user chose a container pool | per choice |
| Persistent, Windows | Windows machine | nothing | runner service |
| Persistent, macOS | macOS machine | nothing | runner service |
| Ephemeral, macOS | macOS machine | the Tart or Virtualization path; out of scope here | |

### 7.3 Parts

- Agent: an `InstallPlan` command on the agent link (items, pinned source, expected hash); progress and result events; the result is checked by Verify, never trusted.
- Controller: a plan record (state machine: checked, chosen, consented, installing, paused, verifying, done, failed, undone), audit rows, resume after reconnect.
- Web: one wizard on the shared wizard part (components 4, 16, 18, 19, 26, 39, 48). No page-level layout or colour.
- Pinned list: data in the repository, shipped with the release; updated by release, not fetched at run time from an unpinned place.

## 8. Failure modes

| Failure | Result |
|---|---|
| Virtualization off in firmware | Verify fails with the exact reason and a manual step; no retry loop |
| Download fails or hash mismatch | Nothing runs; "The file did not match; nothing was installed"; Retry |
| No admin rights | Stops at Review with "needs an administrator"; offers "Do it myself" |
| Restart needed, user says Later | Plan kept; the Add runners wizard offers Continue when verify passes |
| Machine goes offline mid-install | Plan kept as paused; on return crsp verifies and resumes or fails |
| Docker Desktop installed but licence prompt blocks | Verify times out with a message pointing to the licence note |
| Engine kind wrong (Windows containers) | Offer "Switch to Linux containers" only where the engine allows it by command; else manual |
| Disk too small | Review shows the need and the free space; blocked with the reason (UX-38) |
| Conflict with an unofficial Docker package | Named, asked, removed only with a yes |
| Another install already running on the machine | Waits and says so |

## 9. How it is proven

Tests of M1 (go and vitest, with fakes for Windows and WSL so CI on Linux runs them): `apps/controller/internal/agent/deps_test.go`, `apps/controller/internal/agent/install/install_test.go`, `apps/controller/internal/depsetup/*_test.go`, `apps/controller/internal/agentlink/deps_test.go`, `apps/controller/internal/store` jobs test, `apps/controller/internal/api/handlers_dependencies_test.go`, `apps/controller-console/src/screens/dependencies/GetReady.test.tsx` (every state, wizard harness). Plan for the rest:

| Req | Test |
|---|---|
| DEP1 | `apps/controller/internal/agent` table test: reports for no docker, stopped engine, wrong container OS, WSL missing, WSL not ready (fake `Sys`) |
| DEP3, DEP4 | web test of Review: lists items, size, time, admin, restart, licence; "Nothing has changed yet."; no call before yes |
| DEP5 | `apps/controller/internal/agent/install` test: hash mismatch runs nothing; unknown item refused |
| DEP7 | controller test: paused plan survives restart and resumes at Verify; no restart with a running job |
| DEP8 | agent test: Verify fails when the test container fails, though install exited 0 |
| DEP9 | `apps/controller/internal/backend/container` test: missing pool container is created; existing image is not rebuilt |
| DEP10, DEP11 | test: second run changes nothing; undo removes only the recorded items |
| DEP12 | machines test: offline machine is not offered an install |
| DEP15 | `apps/controller/internal/depstore` tests (fetch keeps only a match, import refuses a wrong file, tampered file dropped, not-pinned never stored, only stored files served); `apps/controller/internal/machines/depfiles_test.go` (served over the pinned TLS); `apps/controller/internal/agent/install/install_controller_test.go` (controller first, no copy falls back, wrong copy never run, offline names the console); API and CLI tests; `Downloads.test.tsx`; e2e layout of the tab |
| DEP18 | `apps/controller-console/src/screens/wizards.test.tsx` (Add runners opened from the Needs step goes back there at Done) |
| Screens | `e2e` wizard harness (UX-54) for every state of section 4 at 360, 393, 1300 px |
| Real PCs | `docs/guides/real-machine-test.md` gets a clean-Windows, clean-macOS and clean-Linux run |

## 10. Decisions

Open. Each has a recommended default; the owner answers.

| ID | Question | Recommended default |
|---|---|---|
| D-DEP-1 | Admin rights: how does crsp get them? Windows: the agent runs as LocalSystem (service) so it can install. Linux: non-interactive `sudo` is not possible without setup. macOS: needs a prompt. | Windows: the service does it. Linux: the service runs as root already if installed by `install.sh` with sudo; if not, show one copyable command run once ("Do it myself"). macOS: a person approves one prompt; the wizard waits |
| D-DEP-2 | Reboot: automatic or the user's choice? | The user's choice, always; drain first; resume after (DEP7) |
| D-DEP-3 | WSL: install it for the user? | Yes, with consent, `--no-distribution`, then a crsp-owned distro only if Docker in WSL2 is chosen; never touch the user's own distros |
| D-DEP-4 | Docker Desktop licence: paid for companies over 250 employees or over $10 million revenue (Docker's published terms). | Recommend **Docker in WSL2** on Windows, no Desktop; offer Desktop only with a licence note and a tick "I have the right to use it". crsp does not judge licences |
| D-DEP-5 | Which engine on Linux: Docker Engine or Podman? | Docker Engine (the code and registry path are tested for it); Podman stays detected and allowed, not installed |
| D-DEP-6 | Ask or auto-install on Add runners? | Ask. Never install without the Review step (DEP4) |
| D-DEP-7 | Undo: how far? | Undo only what this run added, from its record; leave images and volumes the user may have used |
| D-DEP-8 | Offline machines | The controller fetches and checks, the agent receives over the agent link (DEP15, M3, built in CRSP278 for the file downloads of the pinned list, the runner and the agent packages); the installs by package manager still need the machine's own network ("Do it myself") |
| D-DEP-9 | macOS | Offer Docker Desktop with the human prompt; no unattended path promised. Revisit if Linux-in-macOS runners are used by the owner |
| D-DEP-10 | Pinned list or latest | Pinned per release; a newer one only by a crsp update |
| D-DEP-11 | Setup first-run: install during the very first setup? | Yes, as a step after the machine is chosen, only if a runner type that needs it is picked |

## 11. Built and not built

**Built in CRSP248 (M1).** Owner decisions D-DEP-1..11 are at their recommended defaults.

- DEP1 detect by need: `apps/controller/internal/agent/deps.go` (`DetectDeps`, reuses `DetectEngine`, `detectDocker`, `detectWSL2`), answered to `DepsCheck` over the agent link.
- DEP2, DEP3 explain and offer with facts: `apps/controller/internal/depsetup/offer.go`, facts from the pinned list `apps/controller/internal/depsetup/pinned.json` (shipped with the release). One recommended choice; Docker Desktop only with the licence note and tick.
- DEP4 consent (built early with M1): the Review step is the consent; `POST .../dependencies/jobs` does nothing without `confirmed`; audit row `dependency.consent`. DEP5 pinned installers with hash check before run, unknown item refused (`apps/controller/internal/agent/install`). DEP6 live events with real command lines and bytes. DEP7 reboot is the user's choice (`restart-host`, asks first, refused while a job runs); the job is stored (migration 00044) and resumes after the agent returns. DEP8 verify including a test container. DEP9 prepare (see below). DEP10 undo of only the recorded items; DEP11 idempotent; DEP14 doctor text names the wizard and links `?setup=deps`; DEP16 no install without need.
- Web: wizard "Get this machine ready" (`apps/controller-console/src/screens/dependencies/`), doors in Add runners, Add machine and Setup.
- Events: `DepsEvent` on the agent link has the shape of the CRSP247 progress contract; the API sends it snake_case (`DependencyEvent`) and the page maps it with `toProgressEvent`.

**Built in CRSP265 (step one, all systems).** On top of CRSP248, for Windows, Linux and macOS.

- DEP9 prepare is real: after Verify, `container.Backend.PreparePool` makes the base image `crsp-pool:<key>` through the existing local, registry, build path and, for a persistent Linux runner on a Windows or macOS machine, the persistent pool container `crsp-persistent-pool` with its two volumes. It registers no runner, builds nothing that is there and never re-creates a pool container. A machine without the container backend says the image is made at the first runner, as before. The container backend can also clean one persistent runner inside the pool container (`CleanRunner`, the runner's `clean.sh`), and refuses while a job runs on it (`ErrRunnerBusy`); Clean up now and the automatic clean-up of a not-clean runner use it (runners R5.91, OPS123); when the pool container is stopped or gone, Clean up now starts it again, made from its image with the two volumes when it is gone (`StartPersistentPool`, OPS126). A runner whose state folder in the pool container is gone no longer fails its removal: `Deregister` says so and ends clean, and the controller deletes the registration on GitHub itself (OPS126). Wired by `Config.PreparePool` (agent) and `agentPreparePool` (`apps/controller/cmd/crsp`).
- DEP1, DEP2, DEP3 on Linux: Fedora and the Red Hat family are installed through Docker's rpm repository (undo kinds `rpm-repo-file`, `rpm-package`); the offer for every Linux family shows the same facts and, for families crsp does not install, the manual steps.
- DEP1, DEP2, DEP3 on macOS: Docker Desktop through the Homebrew cask, with the licence tick; a stopped Docker Desktop is opened (no install, no tick); Verify waits up to 4 minutes for the engine and then says the person may need to approve one system prompt (undo kind `brew-cask`). A stopped Docker in the crsp WSL distro on Windows is started the same way (no install).
- DEP14 on every system: the doctor text of `machine.engine` names Docker Desktop on a Mac (it showed a Linux `systemctl` line before) and links `?setup=deps` for all three systems.
- DEP17 (CRSP665): the check always ends in words. The agent's docker probe stops a hung program and the pipes it holds (2 s after its 10 s limit); the agent reads the machine for at most 30 s, then reports the engine as stopped with the detail "The container engine does not answer." (the offer is Start Docker); the controller waits 45 s for the agent; the page stops waiting after 60 s and says the engine does not answer, with the way to restart it and Try again. Step 1 is never empty.
- DEP16: tests that a machine that meets the need, an unknown item, a stopped engine and a missing licence tick install nothing.

**Verified where.** Windows and Linux paths: unit tests with fakes on Linux; CI runs the suites on Windows, Linux and macOS (macos-latest). **macOS was built and CI-tested only; it was not run on a real Mac.** The Windows paths were not run on a real Windows machine in this task. The Homebrew cask name `docker-desktop` and the `docker-ce.repo` paths were not fetched at build; confirm them on a real Mac and a real Fedora before relying on them.

**Known gaps of M1.**

- Docker Desktop on Windows: installer URL and SHA-256 are not pinned (the vendor host was not readable at build). The agent refuses it with "not pinned in this release"; the wizard offers "Do it myself". Installable paths: Docker in WSL2 (Windows), Docker Engine (Ubuntu, Debian, Fedora and the Red Hat family), Docker Desktop through Homebrew (macOS). Other Linux families, and a Mac without Homebrew, give "Do it myself" steps.
- DEP9 (closed in CRSP265): the prepare step uses the base image of the machine. Layer images of a runner with extra layers are still made at its first start.
- Removing conflicting unofficial Docker packages needs a yes that the protocol does not yet carry; the install is refused and names them.
- The engine inside the crsp-owned WSL distro `crsp-docker` is found by the setup code; the container backend elsewhere still looks only at `wsl docker`.
- Resume after a restart is sent when a capable agent reports again, not only after "Restart now".
- Unknown progress arrives as 0 in the API with a `reason` (generated type); `toProgressEvent` maps it to `pct: null`. Since CRSP247 the wizard draws the Terminal, the Download progress line and the weighted bar from the events (DEP6); the folded log is gone from this page.
- Not run on real Windows, macOS or Linux machines: the silent flags and `wsl --install -d ... --name crsp-docker` were tested against fakes only.

**Built in CRSP270 (step two).** DEP13: the Setup summary shows the "Get this machine ready" door for every online machine of the pool that has no container engine, not only this PC; an offline machine gets none (DEP12). The door keeps the way back (`return=/setup/summary`). DEP4 to DEP8, DEP10 and DEP11 were already built in CRSP248 and CRSP265 (above); CRSP270 changed nothing there.

**Built in CRSP278 (M3, DEP15).** The controller's dependency store and the offline path.

- Store: `apps/controller/internal/depstore` (fetch to a `.part` file, SHA-256 check, keep only a match; a stored file is checked again once per process and a tampered one is dropped; import with the same check and a 2 GiB limit; `Service` adds the agent packages of `agentinstallers`). Wiring and the catalog (pinned downloads, `runners.AllPins`): `apps/controller/cmd/crsp/depstore_wiring.go`. Files live in the data folder `dependencies/`.
- Serving: `machines.Service.SetDepFilesHandler` mounts `/dep-files/<id>` on the :8461 agent link (TLS 1.3 and the pinned certificate; HTTP/2).
- Agent: `install.Config.FromController` asks the controller first for a pinned download (`<item id>-<os>`), checks the pinned SHA-256, throws a wrong copy away and then goes to the vendor; with no copy and no internet the job fails and names Downloads. The pinned list, the hash check and the host allow-list are unchanged (DEP5).
- API: `GET /api/v1/dependencies/store`, `POST .../{dependencyId}/fetch`, `PUT .../{dependencyId}/file` (admin to change; audit rows `dependency.store.fetch` and `dependency.store.import`). CLI: `crsp dependencies`, `crsp dependencies fetch ID`, `crsp dependencies import ID FILE`.
- Web: the tab Downloads of Images and caches (`apps/controller-console/src/screens/dependencies/Downloads.tsx`).

**Not built (M2, M3).** DEP12 for a machine joined over SSH (offer after join: the Add machine door shows once the agent is online, no separate SSH-only path), DEP15 for the installs that use a package manager (Docker Engine by apt or dnf, Docker in WSL2, WSL2 itself: they need the machine's own network or a mirror), the runner package install path on a machine (the machine still downloads the runner package itself; the controller keeps the file, but the agent does not ask the controller for it yet), toolchains (this spec lists none), a signature check beyond the SHA-256, the Docker Desktop SHA-256 and address in the pinned list (empty until the release pins them, so Docker Desktop shows "Cannot be checked in this release"), time budget "3 times typical", resume only after "Restart now", the yes for removing conflicting Docker packages.

## 12. Research and code map

**What others do** (searched 25 Nov 2026; check each source before relying on a detail):

- R1. **Docker Desktop for Windows**: WSL 2 backend is the default; per-user install needs no admin, all-users does; installer flags and the MSI exist for silent installs; the MSI **reboots by default**, and `/norestart` stops that. Sources: [Install Docker Desktop on Windows](https://docs.docker.com/desktop/setup/install/windows-install.md), [MSI install](https://docs.docker.com/desktop/setup/install/enterprise-deployment/msi-install-and-configure), [Enterprise FAQ](https://docs.docker.com/desktop/enterprise/enterprise-deployment/faq/).
- R2. **Licence**: paid subscription above 250 employees or $10 million revenue. Sources: [Docker FAQ](https://docker.io/pricing/faq/), [Docker updates subscriptions](https://www.docker.com/press-release/docker-updates-product-subscriptions/).
- R3. **WSL**: `wsl --install` enables the components; a restart may be needed; `--no-distribution` is listed in the commands. Sources: [WSL basic commands](https://learn.microsoft.com/en-us/windows/wsl/basic-commands), [WSL install](https://learn.microsoft.com/en-us/windows/wsl/install), [WSL troubleshooting](https://learn.microsoft.com/en-us/windows/wsl/troubleshooting).
- R4. **Idempotent checks**: Ansible package modules and check mode (dry run); a dry run can mislead later steps that depend on an install, so crsp's detect step reads real state and never fakes it. Sources: [Ansible check mode](https://docs.ansible.com/projects/ansible-core/2.15/playbook_guide/playbooks_checkmode.html), [ansible.builtin.package](https://docs.ansible.com/projects/ansible/latest/collections/ansible/builtin/package_module.html).
- R5. **Docker on Linux**: the signed apt repository is the standard; the convenience script is for development, can cause major-version drift and is not designed to upgrade. Remove conflicting unofficial packages first. Source: [Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/).
- R6. **Coolify**: its install script installs Docker when it is missing, needs a minimum Docker 24.0, does not support snap Docker, and says some distros need Docker installed first. A good model for "detect, auto-install on the common path, fall back to manual steps with a link". Sources: [Coolify installation](https://coolify.io/docs/get-started/installation), [Docker install failed](https://coolify.io/docs/troubleshoot/installation/docker-install-failed).
- R7. **Rancher Desktop**: a first-run dialog lets the user pick the engine (dockerd or containerd) and whether to allow admin access; admin is optional and explained. Models the "choose, explain, optional elevation" screen. Sources: [Container engine preferences](https://docs.rancherdesktop.io/1.8/ui/preferences/container-engine/), [FAQ](https://docs.rancherdesktop.io/faq/). Defaults differ by version; check the installed version.
- R8. **GitHub Actions runner**: `bin/installdependencies.sh` must be run with sudo before `config.sh`, which refuses to run as root; the missing-dependency error is clear but leaves the fix to the user. A model of what not to leave to the user. Source: [Self-hosted runner requirements](https://docs.github.com/en/enterprise-server@3.15/actions/reference/runners/self-hosted-runners) (partly read; the script's package list came from a third-party guide, not used here).
- R9. **actions-runner-controller**: the older mode needed cert-manager installed first; scale-set mode dropped it. Lesson: remove prerequisites where you can; where you cannot, check them first. Source: [ARC quickstart](https://docs.github.com/en/enterprise-server@3.15/actions/tutorials/use-actions-runner-controller/quickstart), [installing ARC](https://github.com/actions/actions-runner-controller/blob/master/docs/installing-arc.md).
- Not verified in this study: Portainer's setup wizard; the exact `winget` and Homebrew cask behaviour for Docker; Docker Desktop silent flag names today. Verify at build time.

**Code map**: `apps/controller/internal/agent/backends.go` (detection), `apps/controller/internal/agent/engine.go` (engine kind), `apps/controller/internal/doctor/checks/engine.go` (doctor text fix), `apps/controller/internal/backend/container/ensure.go` (image ensure), `apps/controller/internal/backend/container/persistent.go` (pool container), `images/persistent/compose.yaml` (readable form), `apps/controller/internal/machines/sshjoin.go` and `sshwin.go` (installs crsp, not Docker), `apps/controller-console/src/screens/runners/AddRunners.tsx` and `kinds.ts` (greying), `docs/features/runners/spec.md` R5.47, R5.93, R5.139.

## Design-system proof

Checked: CORE-1, CORE-3, CORE-4, CORE-5, CORE-6, CORE-7 (one card shape for the offer facts). Design system v4. Sections used: `ux-rules`, `components`, `content`. Nothing is built, so the proof is the existing general guards for each rule; the tests of section 9 (the wizard harness for every state of section 4) are planned and will be added to these lines when written. New words go to `content` before build.

Proof: CORE-1, CORE-3, CORE-4, CORE-5, CORE-6, CORE-7, UX-5, UX-6, UX-26, UX-29, UX-30, UX-38, UX-42, UX-62 `scripts/design/design-system-follow.test.ts`
Proof: UX-16, UX-17 `e2e/tests/web-console/ux-routes.spec.ts`
Proof: UX-9 `e2e/tests/web-console/ux-static.spec.ts`
Proof: UX-13, UX-54 `scripts/design/wizard-behaviour.test.ts`
Proof: UX-88, UX-89, UX-90 `packages/ui/src/components/LiveProgress.test.tsx`
Proof: UX-58 `apps/controller-console/src/screens/dependencies/Downloads.test.tsx`
