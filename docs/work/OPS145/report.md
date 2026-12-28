# OPS145 report: runner not clean after a failed job

Status: DONE (investigation only, no product code)
Base: origin/main 3e94147. Spec: `docs/features/runners/spec.md` R5.90, R5.91.

Short answer: the repo already retries with a growing wait, already asks Windows which
process holds a file (Restart Manager), and already ends leftover processes. What is
missing is narrower: the holder is only named, never stopped unless it matches the
leftover rule; the lookup is blind to a process that only holds a folder; Windows has no
move-aside step (Linux has); and the console text shows the raw system error.
I could not reproduce on a Windows machine from this box; rows below say what to verify there.

## 1. When a runner is marked not clean, and what clears it

Mark (all paths end in `hooks.Cleaner.Clean`, `apps/controller/internal/hooks/clean.go`):
- `Clean()` runs in job-started and job-completed (`hooks/jobdone.go`, `hooks/gate.go`) and in
  agent mode ("Clean up now", `agent/cleannow.go`). It always writes the state file
  (`hygiene.WriteState`, deferred) with `UncleanReason = res.Unclean()`.
- `Unclean()` is non-empty when: any entry of `Failed` exists (a path that `os.RemoveAll`
  could not remove, or "the process X (pid), which will not end"), or the clean-up itself
  errored or panicked.
- The agent reads the state file (`agent/hygiene.go` `CleanStatuses`; "the result of the last
  clean-up cannot be read" if the file is unreadable) and sends `RunnerClean`; the controller
  stores it in `runners.ReportClean` (`runners/hygiene.go`), audit `runner.unclean`.
- The gate refuses jobs while the reason is set (`runners.Unclean`, `needs_pool.go`,
  `listenergate_wiring.go`).

Clear (only one thing clears it: a later `Clean()` that leaves nothing in `Failed`):
- job-started hook of the next job: `cleanHold` repeats `Clean()` at every poll up to the max
  wait, then fails the job with a timeout (`hooks/gate.go`).
- agent auto clean: every runner read as not clean, whose job is gone, at most once per 2 min
  (`autoCleanEvery`, `agent/containerclean.go`; `applyHygiene`).
- owner button "Clean up now" (`can_cleanup`), 2 m 30 s agent limit, 4 min console limit.
- Heal (retry 1, 2, 4, 8 min, then remove and remake the registration) exists only for pool
  container registrations (`runners/heal.go`: `IsRegistration`, `Managed`). A native Windows
  runner (gameroompc-1/-2) gets none of it. Removing a registration would not free a held
  folder anyway: the folder is on the host.

## 2. Why a retry does not fix a file held by a leftover process

Correction to the question: there IS a retry with backoff (6 tries, 0.2 s doubling to 3.2 s;
12 tries to 10 s in Clean up now, `cleanAttempts`, `cleanNowAttempts`), leftovers are ended
again before each try, and there is a holder lookup (`Cleaner.Locker` = `runnerprocs.LockedBy`,
RmGetList). The retry cannot help when the holder is not on the leftover list, because
the list decides who is ended and the lookup does not feed it. Gaps, in order of likelihood:

a. Named, not stopped. `nameLockers` only appends "held by NAME (pid N)" to the reason.
   `endProcesses` ends only `holders()`: runner-account processes, programs under this runner's
   `_work`, and descendants of its Runner.Worker (agent mode). A holder run by another
   account, from a program outside `_work` (a Docker/WSL helper, an indexer, antivirus, an
   editor) is named every time and never ended. Total retry time is under 7 s (hook) so a
   slow-exiting process is also cut off; the hook then holds job start (`cleanHold`).
b. Windows cannot see a working folder. `Proc.Cwd` is filled on Linux only
   (`runnerprocs/procs_unix.go`; the Windows list sets `Name, Owner, Path`). A process whose
   program is outside `_work` and runs as an account `ownerMatches` rejects, but sits in
   `_work\comics-organizer` as its current folder, is not a leftover. The hook already moves
   its own cwd out (LOOK502); children of the job that kept the folder as cwd are the
   common case after a failed job (a git, node or test process left behind).
c. Restart Manager is blind to folder holders. `LockedBy` (`runnerprocs/locker_windows.go`)
   registers the files found under the path (`!d.IsDir()`, first 200, 3 s walk). An empty
   folder, a folder held as cwd or by a directory handle, or a holder of file 201+ gives no
   name. Result: the reason ends without "held by", and the owner has nothing to act on.
   (RM also lists only applications/services the OS can map, not every handle.)
d. No move-aside on Windows. Linux `clean.sh` `quarantine` renames what cannot be removed
   into `_work-stale` and the runner works on (R5.91, CRSP643). The Windows `Cleaner` has no
   such step, so one held folder keeps the runner not clean for good.
e. Only "will not end" for a protected process: `End` is `Process.Kill`; for another account
   or a service it fails with access denied and the entry is "which will not end", with no hint
   of what to do.
f. The reason text is raw: `shortReason` passes the OS message ("The process cannot access
   the file because it is being used by another process.") into the owner text.

## 3. Finding the holder on Windows and stopping only a leftover runner child

Find:
- Restart Manager (`RmStartSession`, `RmRegisterResources`, `RmGetList`): already used. Gives
  PID, start time (`RM_UNIQUE_PROCESS`), app name, type (service, explorer, console). Works for
  files; for a folder, register the files below it AND treat a folder as held when `Cwd`
  matches (see below). No extra tool, no `handle.exe` (not shipped, license).
- Current folder of a process: read `PEB.ProcessParameters.CurrentDirectory`
  (`NtQueryInformationProcess` ProcessBasicInformation, then `ReadProcessMemory`) with
  `PROCESS_QUERY_INFORMATION | PROCESS_VM_READ`. Needs the same account or admin; the agent
  service account has it. Fill `Proc.Cwd` in `procs_windows.go`. This fixes gap b.
- Handle-free fallback: a process whose image path is under `_work` (already used).

Stop safely (decision rule; only a leftover runner child):
1. Never: the hook chain, `runner.listener`, `runner.worker`, `runsvc`, `conhost` (the existing
   `runnerProcessNames`), processes of another runner, owner processes, any service
   (RM `ApplicationType` = RmService) and any session-0 system process.
2. End when ALL hold: it is a holder of a failed path (RM or Cwd), AND it descends from this
   runner's Runner.Worker (`workerDescendants`), OR its image is under this runner's `_work`,
   OR it runs as the runner account.
3. Verify identity before the kill: re-read PID plus process start time (the RM
   `StartTime`) so a reused PID is never ended. Newest first (existing). Wait for exit
   (existing). Tree-kill children first.
4. A holder that fails the rule (another account, outside `_work`, service): never end it.
   Name it plainly in the console, with the folder.

## 4. What the console should say

Today (`apps/controller-console/src/screens/runners/RunnerPage.tsx` `uncleanText`, Runners.tsx
button "Clean up now"): "Not clean: the clean-up of the last job left C:\...\comics-organizer
(The process cannot access the file because it is being used by another process.), held by X
(pid 5), in place. It takes no new job until it is clean." The button exists, runs the same
clean-up again, and needs the holder to be a leftover or gone. It does not offer a fix when the
holder is not ours.

Proposed words (final wording goes through `content`, design-system rules named in the PR that
builds it):
- Leftover holder found and ended, clean again: "Cleaned up. The runner takes jobs again."
  (existing).
- Our own leftover process holds it: "A program the last job left running, node.exe, still holds
  the folder comics-organizer. The runner takes no new job until it is gone." Button: **Stop it
  and clean up** (stops only the leftover, then cleans; disabled and says "Cleaning up" while
  it runs).
- A holder that is not a runner child: "comics-organizer is in use by Docker Desktop Backend,
  which crsp does not stop. Close it on gameroompc-1, then press Clean up now." Button:
  **Clean up now**.
- No holder found: "comics-organizer cannot be removed and crsp could not tell which program
  holds it. Press Clean up now; if it stays, restart the runner service." Button: **Clean up
  now**.
- Never show the raw system sentence; keep it in the audit detail.
Each state has exactly one primary button that works for that state.

## Plan

1. **Windows current folder of a process.** What: fill `Proc.Cwd` on Windows via the process
   environment block, so `holders()` finds a child that sits in `_work` with its program
   elsewhere. Files: `apps/controller/internal/runnerprocs/procs_windows.go`, `doc.go`
   (comment). Tests: windows test starts a child with `cmd.Dir` in a temp folder and asserts
   `List()` reports its `Cwd`; `hooks/clean_test.go` case: holder by cwd only is ended; same
   with a foreign-account holder is not.
2. **Holder lookup for folders.** What: `LockedBy` also reports a process whose cwd or loaded
   module is under the path; walk beyond 200 files by sampling per folder and by newest first,
   and cap by time; return reason "unknown holder" separately from "none". Files:
   `runnerprocs/locker_windows.go`, `locker.go`. Tests: windows test with an empty held
   folder; table test for the file cap and the ordering (portable part split out).
3. **Stop the holder when it is ours, name it when it is not.** What: feed the lookup into
   `endProcesses`: a holder found by RM or cwd that passes the safe rule (section 3) is ended
   and the removal tried again; others stay named with a flag `not_ours`. Add start-time check
   against PID reuse and skip services. Files: `hooks/clean.go` (`holders`, `nameLockers`,
   `endProcesses`), `runnerprocs/locker_windows.go` (return start time, app type). Tests in
   `hooks/clean_test.go`: leftover holder ended then clean; service holder never ended; reused
   PID not ended; runner process names never ended; time limit still respected.
4. **Move-aside on Windows (parity with `clean.sh` quarantine).** What: after retries fail
   for a path inside this runner's `_work`, rename it into `<runner>\_work-stale\<stamp>-<name>`,
   warn in the job log, remove it on later passes (purge). Verify first on gameroompc-1 that
   Windows allows the rename while a cwd handle or open file is inside (it may not; if it
   fails, the row stays a no-op and the reason stays). Files: `hooks/clean.go`, new
   `hooks/stale.go`, `hooks/clean_test.go`. Tests: rename succeeds and runner clean; rename
   fails then reason kept; stale purge later; stale folder never touched by the sweep as a
   job folder.
5. **Reason in plain words with a kind.** What: add `unclean_kind` (`own_leftover`,
   `foreign_holder`, `unknown_holder`, `error`) and the holder name to `RunnerCleanStatus` and
   `Runner`; stop sending the raw OS sentence as text. Files: `packages/contract/proto/agent/v1/agent.proto`,
   `packages/contract/openapi.yaml`, regenerate; `hooks/clean.go` (`CleanResult`),
   `agent/hygiene.go`, `runners/hygiene.go`, `api/handlers_runners.go`,
   `doctor/checks/runnerkind.go` (fix text by kind). Tests: contract round trip, doctor check
   per kind, `runners` ReportClean stores kind, clears on empty reason.
6. **Console wording and one working button per state.** What: section 4 text and buttons
   ("Stop it and clean up" for own leftover, "Clean up now" otherwise), new words in `content`.
   Files: `apps/controller-console/src/screens/runners/RunnerPage.tsx`, `Runners.tsx`,
   `runnermodel/words.ts`, design-system `content` section. Tests: vitest for `uncleanText` and
   `cleanOutcomeText` per kind; Runners button label per kind; busy label while it runs; wizard
   rules not involved (no wizard).
7. **Stop-it request.** What: an agent message `CleanNow{stop_leftovers: true}` so the
   button of row 6 allows ending an own leftover that the automatic clean-up skips (kept
   automatic runs conservative: they end only worker descendants and `_work` programs).
   Files: `agent.proto`, `agent/cleannow.go`, `runners/cleannow.go`, `api/handlers_runners.go`.
   Tests: `agent/cleannow_test.go` (flag passes through; foreign holder still refused),
   `runners` cleannow ask test, audit line names the stopped process.
8. **Longer, bounded wait for a slow exit.** What: in the hook, raise tries for a process that
   was just ended (wait for the exit handle, not a fixed 2 s); in agent mode keep current
   limits. Files: `hooks/clean.go` (`endProcesses`, `cleanAttempts`), `runnerprocs/procs_windows.go`
   (wait on handle). Tests: fake clock cases in `hooks/clean_test.go`.
9. **Native Windows runner auto retry of the tail.** What: let the controller send Clean up now
   to a native runner that stays not clean (without remake), with the same backoff as
   `healWait`; no registration remake. Files: `runners/heal.go`. Tests: `runners/ops126_test.go`
   style test for a non-registration record; remake path unchanged.

Order: 1, 2, 3 (one branch), then 5, 6, 7, then 4 (needs the real-machine check), 8, 9.
Docs for the build tasks: change notes on `features/runners` (R5.91), per DOCSPEC.

## Not proposed

- Killing any process by name, or any process of another account, service or other runner.
  The rule in section 3 stays.
- `RmShutdown` (asks apps to close) or forcing a handle closed (`handle.exe -c`, driver
  tricks): can corrupt a running program, adds a tool we do not ship.
- Rebooting the machine or restarting the runner service from the clean-up as a default:
  disturbs other jobs; keep it as owner advice text only.
- Remaking the registration for a native runner (the folder is on the host and stays held).
- Deleting `_work` with `robocopy /mir` or scheduled delete at reboot: hides the cause and
  leaves the runner unusable until reboot.
- Raising the clean-up gate wait without ending the holder.
- Product code in this task.

## Open questions

1. Does Windows allow renaming a `_work` subfolder that has a process cwd inside? (row 4
   depends on it; test on gameroompc-1 with a held cwd.)
2. Which program held the comics-organizer folder in the failed case? The runner log line
   `runner clean: ... held by ...` (or its absence) tells gap a vs c. Not in this repo.
3. May the owner's "Stop it and clean up" end a runner-account process outside `_work` (row 7)?
