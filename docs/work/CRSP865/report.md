# CRSP865 report: LOOK503 and OPS144 research (no product change)

Run 30 Dec 2026, read-only study of `main` at 4a0d6be (v0.1.123, RELEASE-190).

## Findings

**Source gap.** `docs/work/LOOK503/` is in no branch or commit (`git log --all -- docs/work/LOOK503` is empty; `docs/work/` is not on `main`; origin has only `main`). The LOOK503 and OPS144 facts below come from the task brief, not from a file. Everything about crsp comes from code, specs and git.

### 1. Did CRSP831 and CRSP832 ship?

Yes, both, in **RELEASE-186 = v0.1.119** (PR #1143 `RELEASE-186: Add machine Find step, ... CRSP831-832`, merged 2026-12-28 22:36Z, merge commit d7cba0b; tag v0.1.119 published 2026-12-29 08:39Z; later versions v0.1.120 to v0.1.123 contain it). Group branch PR #1140 was closed, joined by 6ca55c5. LOOK503 was 22 Dec, v0.1.117, so the fix is 2 releases newer than the report.

- **CRSP831** (commits f3d2366, 354d938, 4e0ada5, 658cbf7, ac731b1): a Linux containers rule that is on now makes runners for queued jobs; the reason a runner is NOT made is kept and shown on the Runners tab; names the machine that can take the job and the one with kvm; new Activity event sentence. It is the Linux side that the LOOK503 comparison waited for. No change note exists for it (`docs/features/*/changes/` has no `task: CRSP831`), and `docs/work/CRSP831/report.md` on 6ca55c5 is only "Status: STARTED". The Linux comparison itself (same `git fetch` as runner account on a Linux machine) was not found anywhere: still not done.
- **CRSP832** (11bb370, f9fc738, 5ae49f6, 29ccb97; report `docs/work/CRSP832/report.md` at 6ca55c5): 
  - `apps/controller/internal/runnerjob/runnerjob.go`: each runner service process goes in a named Windows Job Object `crsp-runner-<service>` (`JobName`, line ~25). `Classify` gives Free / Own / Foreign. `Keeper.Pass` / `one` (lines ~95-165): Free is assigned to the own job; Foreign is tried once (`Assign`) and always returned `Stuck=true` with a log line once per problem (`note`, line ~167). Windows calls: `sys_windows.go` (`ServicePID`, `InJobs`, `Assign`, `IsProcessInJob`, `AssignProcessToJobObject`). `sys_other.go` is a no-op.
  - `apps/controller/internal/agent/runner_jobs.go:44-75` `mark`: runs the pass on every machine report (after the service heal), sets `RunnerServiceReport.StuckInOldLimit`.
  - Doctor: check `machine.runner.oldlimit` (fail) with fix `restart_runner_services` "Start runners again" (`internal/doctor/checks/runnerlimit.go`, `internal/doctor/fixes/actions.go`), check `machine.github.timing` (warn when DNS + TLS to api.github.com > 3 s, measured inside the agent: `apps/controller/internal/agent/github_timing.go`, 5 min cache). Specs: doctor R5.73 (`docs/features/doctor/spec.md:247`), runners R5.89 (`docs/features/runners/spec.md:353`). Change notes `docs/features/{doctor,runners}/changes/CRSP832.md`. CRSP838 (follow-up): agent sends a fresh report before answering the fix; stale finding re-read.
  - Related earlier fix, LOOK505 (d43ceeb, 24 Dec, v0.1.118): `syncCap` in `agent/policy.go:135-165` sets the CPU cap on first sync and at 100, "a runner process can still sit in a Job Object that an earlier agent left with an old cap". `cpucap/cap_windows.go` `Job.SetCap` (line ~54) / `AssignTree` (~88). This applies to the cap job of the agent's own process tree, not to the service process in a foreign job, which is why 28 Dec still saw "CPU cap could not be set".
- RELEASE-190 / v0.1.123 (#1156) CRSP854 makes a runner wait for free CPUs instead of failing. Not about the job object.

### 2. Does the fix cover services started before an update? How is it cured without a PC restart?

**Detect: yes.** `InJobs` reads `IsProcessInJob(proc, 0)`; a process in any job that is not the named job is `Foreign` and `StuckInOldLimit=true` (`runnerjob.go` case Foreign). That is exactly the stale case: the service came up before the 21 Dec update, inside the old agent's job.

**Cure: yes, but only on a click, and only when idle.** A process cannot leave a job (report "Honest limit"; the nested assign usually fails or the old limit still holds), so the cure is stop and start of the service: `backend/windows/restart.go` `RestartServices` (stop `stopServiceBounded`, `startService`, log "started again to leave an old job limit"). It only touches managed crsp services with a crsp account; it skips a service with `ListenerBusy` ("a job is running on it") or being removed. Reached by `RestartRunnerServices` (proto 42) from Doctor button "Start runners again" (`agent/runner_jobs.go:89`).

**Gaps found:**
1. **Manual, not automatic.** Nothing calls the restart unless the owner presses the Doctor fix. A PC that stays unattended keeps running 20 to 100 times slower. (Doctor does show a red check and tray/banner, but nothing starts the cure.)
2. **Verdict is "any foreign job", not "an old limit".** Limit values are never read (report: "No limit values of the old job are read"). A runner service legitimately inside another job (a service host, a sandbox, a job made by the OS or a tool) would be a false positive, and a restart would not change it, so the check would stay red after the fix. Not seen yet; no test covers "restart did not clear it".
3. **Busy service waits forever.** A runner that always has a job (busy pool) is skipped each time; no retry after the job ends is wired (the fix is a one-shot message).
4. **Own-job limit.** crsp makes its own job `crsp-runner-<service>` but sets no limit on it, so the agent's CPU cap (`cpucap`) and the service job are two separate jobs. After the restart, a service in only its own job gets no cap unless `cpucap.AssignTree` also covers it. Not verified on a PC.
5. **Not proven on the owner PC.** The CRSP832 report has unit tests and a Windows cross build only (`GOOS=windows go build`); no run on gameroompc-1 is recorded. Test "Honest limit" claim (assign into a nested job) has no real-Windows evidence.
6. **GitHub timing probe measures the agent, not the runner account.** `ProbeGithub` runs in the agent process (account of the agent). LOOK503's slow `git fetch` happened as the runner account; DNS/TLS of that account can differ (profile, proxy, antivirus). The 3 s warn threshold also does not see git itself (pack negotiation, credential helper).

### 3. What is still open

| Item | State | Belongs to |
|---|---|---|
| Stale Job Object slows a service until restart | Detect + manual cure shipped (v0.1.119). Auto cure, false-positive guard, owner PC proof open. | crsp |
| LOOK503 root cause of the 8+ min `git fetch` as runner account | Not proven. 28 Dec: diag job 13 s and TLS 0.14 s after a PC restart vs 28-137 s before, which points at the old job CPU cap (CPU starved TLS), not at network. The `git fetch` itself was never timed after the fix. | crsp (proof), none else |
| LOOK503 Linux comparison | Enabled by CRSP831 (v0.1.119). Not run. | crsp (owner PC test) |
| Git mirror for Windows runner checkouts | Spec R5.12 caches: job's git fetches from the local mirror. No evidence the Windows runner account has the URL rewrite (`insteadOf`) in its own git config (a runner account has its own profile; a rewrite in another account's config is not seen). Needs a check. | crsp |
| OPS144: secret scan step times out at 2 min, full fetch of all branches | No code or spec in this repo sets the 2 min or the fetch depth: the step is in the comics-organizer workflow. crsp only provides the runner and mirror. `scripts/ci/gitleaksignore_guard.py` / observability R6.15 here is crsp's own scan, not the comics-organizer step. | comics-organizer (workflow: `fetch-depth`, `--log-opts`, scan only the PR range, timeout); crsp only if the mirror is not used by the Windows account |
| CRSP831 change note and report | missing (`docs/work/CRSP831/report.md` is "STARTED") | crsp (docs) |

### 4. Reading of the cause

Probable chain: after the 21 Dec update, services stayed in an old job with a hard CPU rate, the runner process and the git/TLS children shared that cap, a full `git fetch` that needs CPU for pack and TLS took minutes; OPS144's full fetch of all branches made it worse and hit the 2 min step timeout. v0.1.119+ detects and offers the cure; the remaining job is to prove it on the PC and make the cure automatic, and for comics-organizer to stop fetching everything.

## Plan

Ordered, smallest first. Hours are working hours for one agent, tests included.

| # | Task | Files | Tests | Spec | Hours |
|---|---|---|---|---|---|
| 1 | Owner PC proof of the shipped fix (no code): see "Owner PC test" below. Decides whether 2 to 4 are needed. | none | the PC test | none (note in report) | 1 (owner) |
| 2 | Auto cure: when `machine.runner.oldlimit` is seen on an idle service, the agent restarts it itself (same `RestartServices`), at most once per service per boot or per 6 h, with an Activity line; a busy service is retried when its job ends. A setting is not needed. | `agent/runner_jobs.go`, `agent/run.go` (report loop), `backend/windows/restart.go` (no change) | `agent/runner_jobs_test.go`: stuck + idle restarts once; busy waits; second pass within 6 h does nothing; still stuck after restart is logged once and not looped | runners R5.89 and doctor R5.73 note; change note `docs/features/runners/changes/CRSP866.md` via `docs_fold.py note` | 3 |
| 3 | Make the verdict about a limit: read `JobObjectBasicLimitInformation` / CPU rate of the foreign job (`QueryInformationJobObject`) and report the limit in the details line; treat a foreign job with no CPU or time limit as `Own-equivalent` (not stuck). Avoid false red. | `runnerjob/runnerjob.go`, `runnerjob/sys_windows.go`, `runnerjob/sys_other.go`, `doctor/checks/runnerlimit.go` | `runnerjob_test.go` table: foreign with limit / without / read error; check text shows percent | R5.89, R5.73 | 3 |
| 4 | Time the git fetch as the runner account: add the runner-account probe to the machine report (run `git ls-remote --heads` or `git -c http.lowSpeedLimit... fetch` dry, 10 s cap, as the crsp account, 5 min cache) and warn above a threshold; keeps `github.timing` for the agent. | `agent/github_timing.go`, `backend/windows` (run as account), `doctor/checks`, proto + generated | agent test with fake runner probe; doctor check test | doctor R5.73 or new R5.x, content.md words (design-system `next-version`) | 4 |
| 5 | Check that a Windows runner account uses the git mirror: Doctor check or report line reading `git config --global --get-regexp url\..*insteadof` as that account for each cache-holder repo. | `agent`, `backend/windows`, `doctor/checks` | fake config output: present / missing | caches R5.12 | 3 |
| 6 | Docs tidy: CRSP831 change note and the missing LOOK503 report path (re-create `docs/work/LOOK503` on the branch that fixes it, never on `main`). | `docs/features/runners/changes/CRSP831.md` | `docs_check.py` | runners | 0.5 |
| 7 | comics-organizer OPS144 (separate repo, separate task, draft only): secret scan on the PR range (`fetch-depth` and `--log-opts "base..head"`), or fetch from the mirror, raise step timeout, keep scan never allowlisted. Write as a draft file; opening a PR on `luis-mc/*` is allowed by owner decision 2026-11-14. | comics-organizer workflow file | job run on gameroompc-1 | none here | 1.5 |

Total about 16 h with proof; 1 h if the PC test shows the fix works and tasks 2 to 5 are deferred.

### Owner PC test (gameroompc-1, after updating to v0.1.123)

1. Before a restart, with services that started before the update (if none left: skip to step 5): open Doctor, read `machine.runner.oldlimit` ("Runners on X are running slowly after the update") and `machine.github.timing`. Write down both.
2. Click "Start runners again". Read the result text (how many started, skipped busy ones) and the new report; the check must turn green within about 10 s (CRSP838).
3. As admin run `Get-Process Runner.Listener | % { $_.Id }` then `(Get-CimInstance Win32_Process)` or Process Explorer, tab Job: the service process is in `\BaseNamedObjects\crsp-runner-<service>` only.
4. Time the same fetch as the runner account: `runas /user:.\crsp-<name> "cmd /c git fetch --all --prune & echo done"` or a throwaway workflow with `time git fetch` on the runner; compare with the Linux runner for CRSP831 (same repo, same step). Read: seconds for fetch, `diag job` time, TLS time (target: about 13 s and 0.14 s, not 28-137 s).
5. Without any restart, reboot: services start in their own job only; Doctor green; fetch time again.
6. Report: the three times, whether Doctor was red before step 2, and whether the old job was seen in step 3. If fetch is still over 60 s with a green Doctor, the cause is not the job: do task 4 and 5 first.

READY
