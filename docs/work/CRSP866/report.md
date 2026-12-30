# CRSP866: study for OPS135, Windows job VMs on Hyper-V

Research only. No product code or setting changed. Line numbers are of `main` at 4a0d6be5 (RELEASE-190, 30 Dec 2026). `B/` means `apps/controller/internal/`; `RS` means `docs/features/runners/spec.md`.

Words used: **Read** = seen in the repository. **Docs** = Microsoft documentation, seen only through search summaries (this session could not open the pages). **Assumption** = not measured or checked. Nothing here was run on Windows or Hyper-V.

## Findings

### 0. Summary

1. **No Windows job VM can run today.** Hyper-V is detected, named and offered in the backend list, but no Hyper-V backend is in the binary. A full written design exists (RS 5.16, CRSP275), still marked for owner review.
2. **The OPS133 design and the text of D270-D277 are not in this repository.** Only one line of D276 can be recovered. The owner or orchestrator must supply them before a build starts (question 1).
3. **A warm pool conflicts with an owner decision.** D734 (16 Dec) says "Drop warm runners". Question 5 asks whether a clean waiting VM is an exception.
4. **Two problems exist today, apart from OPS135.** crsp suggests Windows VM runners on Linux machines with KVM, with no backend behind them. The job budget passed to a runner start is the whole pool, not the job's own size. See 1.3.
5. **Recommended order:** first one real VM job (release A), then the per-repository cache disk and daily-use safety (release B), then faster starts (release C). Estimate: about 168 hours.

### 1. What is built, and what is missing

#### 1.1 Built today (Read)

| Piece | State | Evidence |
|---|---|---|
| Name and order | `hyperv` is a backend name, and first in the order for Windows | `B/backend/backend.go:38`, `B/backend/choose.go:20` |
| Detection | Only asks whether the Windows feature is `Enabled`. Does not check that the hypervisor runs, a restart is pending, or the PowerShell module works | `B/agent/backends.go:170-188` |
| Backend in the binary | **None.** Windows registers only the persistent and container backends | `B/backend/registry/registry_windows.go:20-23` |
| Start of a one-job runner | A JIT config always goes to the **container** backend, on every OS | `B/runners/localagent.go:58-71` |
| Windows persistent backend | Refuses a start without a registration token, so it cannot take a JIT job | `B/backend/windows/windows.go:312-314` |
| Live demand loop | Only takes jobs labelled `linux`, and its runners are recorded as `linux` | `B/demand/demand.go:746`, `:908` |
| Isolation and start allowance | Windows one-job runner is recorded as `persistent`, with 30 s to start | `B/runners/jit.go:206-226` |
| Clone-per-job runner | Built and tested with fakes: clone, boot, run, stop, delete, and orphan sweep. No production caller. File suffix is `.qcow2` | `B/backend/vmclone/vmclone.go:23,151,196` |
| Read-only tools for a VM | Hook only. Kinds are squashfs disk and virtiofs; neither fits a Windows guest on Hyper-V | `B/backend/ext.go:57-58,79-84` |
| `crsp vm` | Boots Linux cloud images with QEMU and KVM for tests; no Windows image | `RS` 5.16 "What exists today" |
| Hyper-V isolated Windows containers | Built, off by default. This is a container option, not a VM per job | `RS:295`, `B/backend/container/isolation.go:20-75` |
| Doctor | Reports whether Hyper-V is on and gives the command as text | `B/doctor/checks/vm.go:85-86` |
| Console | Shows a Hyper-V component row and "crsp turns it on when Windows VM jobs start (one restart)" | `apps/controller-console/src/screens/crsp/setup/machines/MachineComponents.tsx:191`, `.../runnermodel/words.ts:587` |
| Public site | Correctly says VM per job is not built | `apps/web/src/site/features.ts:351`, `apps/web/src/site/pages.ts:856` |

#### 1.2 End to end: what is missing

| Step | Today | Missing |
|---|---|---|
| Turn on Hyper-V | Text command only | Consented set-up, restart when idle, resume after restart (R5.158, `RS:584`) |
| Image build | Nothing for Windows | ISO intake with SHA-256, unattended answer file, install, runner, guest service, sysprep (R5.159, `RS:591-594`) |
| Golden VHDX | Nothing | Key, read-only parent, build log, keep newest few, never delete a parent in use |
| Differencing disk per job | Interface and fakes | Hyper-V implementation, `.vhdx` names, disk floor check at start |
| Boot | `Booter` interface only | Generation 2 VM, CPU and memory, network, stop, list |
| Guest channel | Nothing | `crsp guest` service over Hyper-V sockets for JIT config, logs and result (R5.160, `RS:596`) |
| GitHub registration | Generic JIT call works and removes a failed registration (`B/runners/jit.go:110-145`) | Route Windows JIT to the VM backend; Windows support in the live demand loop |
| Per-repository cache disk | Folder lanes with locks for containers (`B/runnercache/lane.go:45-161`) | A VHDX lane, attach and detach, quota, wipe, trust rule. **RS 5.16 has no requirement for this disk** |
| Cleanup | Sweep logic, not wired | Delete VM, disk and lease; sweep at agent start; keep going after an agent crash |
| Budget | A guest memory input exists (`B/poolsize/budget.go:50-52,179`), but only a test sets it | Real guest memory, per-job size in the start message, disk growth, count of ready VMs |
| Console and usage | Labels only | Set up VMs wizard, image state, on/off line for Windows machines, CPU, memory and disk per job |

#### 1.3 Problems found on the way (not fixed, research only)

- **Windows VM suggestion with no backend.** On x64 Linux with KVM, the runner proposal marks `windows-vm` available and suggests a base of 2 (`B/runners/proposal.go:276-290`). The Linux VM part was removed by D689 (`RS:187`), and no VM backend exists. A Windows machine gets no `windows-vm` line at all (`:236-258`). What the *Make* action does then was not run.
- **"Can run one-job runners" is too broad.** Any present, usable and allowed backend other than persistent sets `Ephemeral = true` (`apps/controller/cmd/crsp/needs_pool.go:80-89`). Allowing Hyper-V would therefore claim a capability that is not built.
- **A VM would get the whole pool.** `StartJobRunner` copies the machine's pool CPU and memory into the spec (`B/runners/jit.go:150-168`), and `LimitsFor` returns those values (`B/runners/joblimits.go:31-40`). R5.160 tells the VM to use `LimitsFor`. Two VMs would each be pool-sized. The VM needs the admitted job size.
- **Duplicate requirement IDs.** R5.156 and R5.157 are each used twice in the runners spec: `RS:507,509` (Windows service fixes) and `RS:572,574` (VM design). Renumber the unbuilt VM ones before coding.
- **Warm words are stale.** The console says "Hyper-V: a Windows VM, one ready" (`words.ts:493`), and R5.161 and Z6 rely on the warm runner of R5.131, which D734 removed (`RS:473,598`).

### 2. What OPS133 and D270-D277 decide

**Where I looked:** all 19 branches on `origin`, all decision files, change notes, commit messages in the 476 commits available here, and pull request titles and search. The checkout is shallow, so older history was not searched.

- The decision files on `main` end at D163 (operations), D83 (research), D80 (look), D27 (CI insights) and D23 (tray). None holds D270-D277. The newest decision in them is of 2 Dec, before OPS133 (16 Dec).
- `progress:full-progress.html` holds only task rows. OPS133: "Study: Windows VM backend for crsp jobs", study only, 16 Dec, "from OPS130 isolation answer". OPS135: "OPS133 design, D270-D277; 3 releases after RELEASE-172".
- I read that last phrase as "three releases, some time after RELEASE-172", which matches this brief. It is not a target release number.

| Decision | What can be shown |
|---|---|
| D276 | A comment on branch `review-1207` cites it: "Hyper-V off says crsp turns it on by itself when Windows VM jobs start (one restart; operations D276)" (`apps/ci-run-prototype/src/themes-css/snap/console/screens/crsp/setup/machines/MachineFound.tsx:2-3`). This is a second-hand summary, not the owner's words |
| D270-D275, D277 | **Not found. I do not guess them.** From the OPS135 title, the set presumably covers a fresh VM per job and a cache disk per repository |

What *is* decided or designed elsewhere, and how it bears on OPS135:

| Source | Says | Effect |
|---|---|---|
| D141, 21 Nov (operations decisions.json) | Persistent runners only on the machine itself; VMs use ephemeral runners | One JIT runner per VM |
| D129, 21 Nov | Owner words include "throwaway VMs for untrusted jobs" | Supports the purpose |
| D689 (cited `RS:187`) | Linux `kvm` backend removed; Hyper-V on Windows stays | Build Hyper-V only |
| D734, 16 Dec (cited `docs/features/scheduling/spec.md:293`) | "Drop warm runners"; no spare runner is kept | Conflicts with a warm VM |
| R5.220 (`RS:756`) | Windows jobs use a kept runner until the VM backend lands; public repositories never use a kept runner | VM jobs could open Windows to public repositories; that is OPS132's choice |
| Decision 0006 | Hyper-V on Windows, one VM core, clone per job, no JIT config on a disk | **Status: proposed**, not accepted |
| RS 5.16, Z1-Z10 (`RS:606-619`) | Ten questions, each with a recommendation | No recorded answer found. Z2, Z4, Z5, Z6, Z7 and Z10 matter here; Z1, Z8 and Z9 fell away with D689; Z3 (Linux guests) is outside OPS135 |

### 3. Security, licence and start time

#### 3.1 What a job can reach

`SECURITY.md:30-38` describes container jobs only. R5.163 (`RS:602`) promises that a VM job reaches no host folder read-write, no Docker socket and no host port. The following needs explicit work:

| Path | Risk | Needed |
|---|---|---|
| Home or office network | NAT alone still lets a guest open connections to other LAN devices. R5.163 says "internet and the addresses the pool lists", but names only a host-interface firewall rule | Deny private ranges except the listed controller and mirrors. Test from inside a guest. **Largest design gap** |
| Host ports | The internal switch gives the host an address the guest can see | Deny inbound on that interface except the listed ports |
| Other job VMs | Guests on one internal switch can normally see each other | Port isolation or a rule per VM; prove on client Windows |
| JIT config and tokens | Would leak if stored on a disk or in a checkpoint | Send only after boot over the guest channel; never checkpoint after that. A job can always read its own job token |
| Guest channel | Docs: a socket service must be registered in the host registry, by an administrator, and Microsoft Q&A threads say it has no documented access list per service | Check the VM ID and a one-time nonce in crsp; accept one connection per VM |
| Cache disk | Outlives the job. A bad pull request could plant files used by a trusted build. The host mounting a guest-written file system adds host attack surface | Trust rule in question 6; never mount the disk on the host |
| Nested virtualization | More attack surface and memory | Off; a separate request (Docker inside Windows jobs stays out of scope) |
| Hypervisor | A hypervisor flaw could reach the host | Keep host and image patched; state the limit in `SECURITY.md` |

**NAT conflict to test first.** Docs say Windows supports one NAT network per host. The recommended `crsp-nat` (Z10) may clash with networks made by Docker, WSL or another tool. Set-up must read `Get-NetNat` first and must never remove a NAT it did not make.

#### 3.2 Licence

Not settled here, and not stated as fact: **this is an owner question (question 2)**. What the documents suggest is that rights depend on the edition, how the licence was bought, and the use; that evaluation copies are time limited (90 days for Windows 11 Enterprise); and that their terms may not suit CI. crsp should never ship, download by default, or activate Windows on its own. It should store the owner's choice and warn before an evaluation image expires.

#### 3.3 Start time

There is no measurement for a Windows VM on GameRoomPC. The figures available are targets or estimates:

| Figure | Source |
|---|---|
| 90 s median, job assigned to runner online | Target in R5.161 (`RS:598`), not measured |
| 20 to 60 s boot; base of 20 to 40 GB; a few GB per job | Estimate in `docs/project/proposals/job-sizing-and-runners.html` |
| 30 s | Today's Windows allowance (`B/runners/jit.go:224-225`). Too short: the unused-runner sweep would need a VM value |

Time goes into making the disk, firmware and Windows boot, first-run set-up after sysprep, services, runner start and GitHub connect. Measure each part; do not tune on a guess.

| Option | Start | Cost | Isolation |
|---|---|---|---|
| A. Cold clone per job | Slowest | No idle memory | Strongest and simplest |
| B. Clean VM booted ahead, used once, then deleted | Hides the boot | One VM's memory and CPU share held while idle | Same as A if no JIT config, repository data or cache disk is present before assignment |
| C. One VM reset to a standard checkpoint after each job | May skip boot | Checkpoint disk; memory while waiting | Weaker: the same VM identity returns, and clock, random state and network must be refreshed |
| D. Checkpoint started only when a job arrives | May skip boot with no idle memory | Checkpoint disk with saved memory | As C |

Docs: a standard checkpoint saves memory, disk and device state; a production checkpoint does not save memory. So C and D need standard checkpoints. The checkpoint must be made before any secret or cache disk is attached.

**Recommendation:** ship A. In release C, measure A, B and D. If the owner allows an exception to D734, choose B with at most one waiting VM, off by default, and give its memory back whenever a real job needs it. Use reset VMs only if they clearly beat B and pass a leftover-state test. "Fresh VM per job" should not quietly become "reset VM per job".

### 4. Proposed cache disk design

This fills the gap in RS 5.16.

- One VHDX per repository, machine and lane, with the same lane-and-lock idea as `B/runnercache/lane.go`. One VM writes a lane at a time.
- **Trusted job** (default branch): the lane disk is attached read-write.
- **Other job** (pull request or other branch): a throwaway differencing disk on top of the lane disk; deleted with the VM. It reads the cache but cannot change it.
- A parent must not change while a child uses it. So a trusted writer waits, or uses another lane, while a child is open.
- The guest sees a fixed folder with `CI_TOOLS_DIR`, `CARGO_TARGET_DIR` and `RUNNER_TOOL_CACHE`, the variables lanes already use.
- Quota is set by the disk's maximum size and enforced by the guest. A damaged or over-full disk is deleted and rebuilt: a cache miss, never a failed job.
- Disk size counts in the cache budget and in the free-disk floor (R5.83, `RS:342`).

### 5. Not verified

- Edition, memory, CPU, free disk, Hyper-V state and existing NAT networks of GameRoomPC.
- That client Windows supports the per-VM network rules needed.
- Any boot, clone or checkpoint time.
- Which Windows jobs need a visible desktop. A service in the guest has none.

Sources (search summaries): [Make your own integration services](https://learn.microsoft.com/en-us/windows-server/virtualization/hyper-v/make-integration-service), [Set up a NAT network](https://learn.microsoft.com/en-us/windows-server/virtualization/hyper-v/setup-nat-network), [Using checkpoints](https://learn.microsoft.com/en-us/windows-server/virtualization/hyper-v/checkpoints), [New-VHD](https://learn.microsoft.com/en-us/powershell/module/hyper-v/new-vhd?view=windowsserver2025-ps), [Windows desktop product terms](https://www.microsoft.com/licensing/terms/en-US/product/WindowsDesktopOperatingSystem/all), [Q&A on socket access control](https://learn.microsoft.com/en-gb/answers/questions/6041386/does-vmms-managed-hyper-v-support-os-enforced-af-h), [Q&A on evaluation use](https://learn.microsoft.com/en-us/answers/questions/6051236/licensing-clarification-request-windows-11-enterpr).

## Questions for the owner

If D270-D277 already answer one of these, that answer wins and the question closes.

| # | Question | Recommended answer | Blocks |
|---|---|---|---|
| 1 | Where are the OPS133 design and the text of D270-D277? | Add both to the repository before any build. Then compare them with RS 5.16 and accept or change decision 0006 | All |
| 2 | Which Windows edition, ISO and licence may job VMs use, and does that licence cover CI in several short-lived VMs? | You supply the ISO and licence after checking the terms with Microsoft or your reseller. No evaluation copy unless you confirm its terms fit | 5 onward |
| 3 | May GameRoomPC have Hyper-V turned on, with one restart? | Yes, once: drain first, then *Restart when idle*. The D276 comment points this way, but turning it on should still show a Review step | 4 |
| 4 | Which repositories use VMs first? | One private repository you choose. The kept runner stays as the default until release B passes. Public repositories wait for OPS132 | 8 |
| 5 | Does D734 ("Drop warm runners") also forbid a clean VM that waits, unused, for one job? | Allow it as an exception: off by default, at most one per machine, deleted after its job | 17 |
| 6 | Who may write the repository cache disk? | Default-branch jobs only. Others read it through a throwaway layer | 11 |
| 7 | May a job VM reach your home network? | No. Internet, the controller and listed mirrors only; add other addresses by hand | 3, 6 |
| 8 | How large may VMs grow on GameRoomPC? | Start with one VM at a time, 4 CPUs and 8 GB (the typical Windows VM job in `capacity.ts:51`), if the pool budget holds it. Raise it after measuring | 7 |
| 9 | Which tools go in the first image? | Windows, Git, PowerShell 7 and the runner. Add Visual Studio Build Tools only if the first repository needs it | 5 |
| 10 | Must jobs show windows on a desktop (UI tests)? | Not in the first version. Such jobs stay on the kept runner | 6 |
| 11 | If a VM cannot start, may the job fall back to the kept runner? | No. It waits and says why. A silent fallback would remove the isolation | 8 |
| 12 | Is a 90 s median start acceptable at first? | Yes, as a target. Confirm after 20 measured starts | 16 |
| 13 | Should the false Windows VM suggestion on Linux machines be fixed now, apart from OPS135? | Yes, as a small separate fix | none |

## Plan

Hours are engineering effort for code, tests and spec, without CI waits or owner time. They are judgement, not measurement: allow about 40 percent either way. Task 3 can change them. All new paths are proposals. Each task that changes behaviour adds a change note and updates the named spec. CI has no proven Hyper-V host, so unit tests use fakes and the real checks run on GameRoomPC.

### Release A: one real job in a fresh VM (about 80 h)

| # | Task | Files | Tests | Spec | Hours | Owner tests on GameRoomPC |
|---|---|---|---|---|---|---|
| 1 | Record the decisions; reconcile with RS 5.16; renumber duplicate IDs; add the cache disk and network rules | `docs/features/runners/spec.md`, `docs/architecture/decisions/0006-vm-per-job.md`, project decisions through their tool | Docs check | runners 5.16, caches | 5 | Reads and approves |
| 2 | Tell the truth about what can run: fix the proposal and the one-job capability | `B/runners/proposal.go`, `apps/controller/cmd/crsp/needs_pool.go`, `words.ts` | `proposal_test.go`, needs tests: Hyper-V or KVM alone offers no VM runner | runners R5.225, machines R5.100 | 4 | No VM is offered before it works |
| 3 | Spike by hand: boot, clone, guest socket, LAN block, NAT beside Docker and WSL, timings. Stop and re-plan if network isolation fails | Script and report in `docs/work/` only | Recorded results | none | 8 | Runs the script, or lets an agent do so; confirms Docker and WSL still work |
| 4 | Better detection, and set-up with consent, restart and resume | `B/agent/backends.go`, `B/depsetup/`, machine page | Off, pending restart, Home edition, no module, existing NAT; e2e wizard states | dependency-setup, machines, R5.158 | 12 | Turns Hyper-V on from the console; restarts once |
| 5 | Image build: ISO check, answer file, runner, guest service, sysprep, key, read-only parent | new `B/backend/vm/image/`, agent link messages, console image row | Bad hash, low disk, cancel, failed build leaves nothing, key changes | R5.159 | 18 | Builds one image; sees progress and size |
| 6 | Hyper-V core and guest: clone, boot, stop, list, network fence, `crsp guest`, JIT and logs over the socket | new `B/backend/vm/`, new `B/vmguest/`, `B/backend/vmclone/`, `registry_windows.go` | Fake hypervisor contract; secret never in files, arguments or logs; wrong VM or nonce refused | R5.156, R5.157, R5.160, R5.163 | 20 | Test VM: internet works; router page and host ports do not |
| 7 | Job size and budget: pass the admitted size; count guest memory; disk floor | `agent.proto`, `B/runners/jit.go`, `B/assign/`, `B/demand/`, `B/poolsize/` | Two jobs never exceed the pool; no whole-pool VM; low disk waits | R5.63, R5.83, machines R5.58 | 6 | VM shows 4 CPUs and 8 GB |
| 8 | Route one chosen repository: Windows demand, JIT to the VM backend, longer start allowance, cleanup and start-up sweep | `B/demand/demand.go`, `B/runners/localagent.go`, `B/runners/jit.go`, agent start | Success, cancel, timeout, boot failure, agent crash; sweep keeps VMs crsp did not make | R5.26, R5.66, R5.162 | 7 | Runs a job twice: the first job's file is absent in the second; no VM or disk stays |

**Exit test for A:** 20 jobs in a row, including one cancel and one agent restart. No leftover VM, disk or GitHub runner.

### Release B: cache disk and daily use (about 53 h)

| # | Task | Files | Tests | Spec | Hours | Owner tests on GameRoomPC |
|---|---|---|---|---|---|---|
| 9 | Cache disk lanes: create, lock, attach, detach, crash recovery | new `B/backend/vm/cachedisk/`, reuse `B/runnercache/lane.go` rules | Two jobs, one writer; stale lock; damaged disk is a miss | caches R5.43 and a new requirement | 12 | Second build is faster |
| 10 | Cache quota, budget, list and wipe | `B/agent/cachebudget.go`, `B/caches/`, cache screens | Size counted; wipe waits for a running VM | caches R5.37, R5.48 | 6 | Sees and wipes one repository's disk |
| 11 | Trust rule for writes | Job facts in `B/demand/`, start message, cache disk package | Pull request writes vanish; unknown trust means no write | caches, `SECURITY.md` | 6 | A pull request file is absent in the next main build |
| 12 | Console: image, VM jobs, sizes and reasons; Windows machines get a `windows-vm` line | `B/runners/proposal.go`, OpenAPI, runner model and machine screens, `next-version` content | API, component and e2e at 360, 393 and 1300 px | web-console, machines R5.97, R5.225 | 11 | Turns VM jobs on and off without a terminal |
| 13 | Image refresh: rebuild aside, switch new jobs, keep parents in use, expiry and patch-age warnings | image package, doctor checks | Failed rebuild keeps the old image; running child protects its parent | R5.33, R5.35, doctor | 8 | Rebuilds while a job runs; the job finishes |
| 14 | Failure and security tests, usage per job, uninstall | `B/backend/vm/`, `B/uninstall/`, doctor, `SECURITY.md` | Host restart, full disk, LAN and guest-to-guest probes, uninstall keeps other VMs | R5.12, R5.64, R5.162, operations | 10 | Restarts the PC during a job; checks other VMs and Docker are untouched |

**Exit test for B:** one week of real jobs from the chosen repository. Then the owner decides on wider use.

### Release C: faster start (about 35 h)

| # | Task | Files | Tests | Spec | Hours | Owner tests on GameRoomPC |
|---|---|---|---|---|---|---|
| 15 | Time each start stage and show the median | `B/runners/starttime.go`, agent messages, doctor, runner page | Stage maths, missing samples, over-target warning | R5.161 | 6 | Sees where the time goes |
| 16 | Measure 20 starts each for cold, waiting and checkpoint; trim the image from the evidence | Benchmark script, image recipe, report | Same image and size in each run | R5.161, decision 0006 | 8 | Leaves the PC idle for the runs; picks the option |
| 17 | Build the chosen option only: one waiting VM, off by default. **Drop this task if question 5 is no** | new `B/backend/vm/ready/`, `B/scheduler/`, machine setting | Real job gets the memory first; image change replaces the VM; no secret or cache disk before assignment; used once | runners R5.131, scheduling R5.66, machines | 13 | Turns it on; compares start time and free memory |
| 18 | Roll out: Help, guide, public site words, defaults, final leak test | `docs/guides/`, Help topics, `apps/web/src/site/` | Site and Help tests; 50 mixed jobs with no leftovers | all touched | 8 | Follows the guide; approves VM jobs as the Windows default, or keeps them optional |

**Order:** 1 and 2, then 3. Tasks 4 to 7 can overlap once 3 passes; 8 needs 4 to 7. In release B, 11 needs 9; 10, 12 and 13 can overlap; 14 is last. Release C runs in order. Without task 17, the total is about 155 hours.
