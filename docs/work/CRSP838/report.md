# CRSP838 report: Start Docker and runner-services restart fixes that work

Owner report 29 Dec 2026, console v0.1.119, GameRoomPC (Windows 11, controller as a SYSTEM service).

## What was found

### A. "Start Docker" fails with "cannot do this from here"
- Cause, confirmed in code. The fix goes to the agent (`startEngine`, `internal/agent/fix_actions.go`). On Windows, `chooseEngineStart` only knew `sc start docker`. With Docker Desktop (no `docker` service) it answered `not_supported`, because the agent runs in session 0 and Docker Desktop is a program of the signed-in person. The engine turns that into "GameRoomPC cannot do this from here. The steps by hand are under I'll do it myself".
- The guard that was meant to hide the button (`agentFixes.CanStartEngine`, rule Q-D2) only looked at the engine kind `docker-desktop`. That kind is read from `docker info`, which only answers when Docker Desktop runs. When it is stopped the kind is `docker-wsl2-windows-cli`, so the button showed exactly when it was needed and could not work.
- Chosen: make it work. On Windows with no `docker` service, the agent reads who is signed in (`Win32_ComputerSystem.UserName`, accepted only as `DOMAIN\name`), makes a one-shot scheduled task `crsp-start-docker-desktop` that runs `Docker Desktop.exe` as that account with `/IT` (runs only while the person is signed in, so no password is asked or stored), runs it, waits for the engine and deletes the task. Nothing the controller sends is used: the command, the task name and the path are fixed. `docker desktop start` was not chosen because it needs the user's session and a CLI of Docker Desktop 4.37 or newer; the task works from SYSTEM on any version.
- If nobody is signed in, or Docker Desktop is not installed: `not_supported` with a plain reason, the steps by hand remain.
- Q-D2 is retired: `CanStartEngine` is removed, Start Docker shows on Windows too (test rewritten, see below).
- CRSP839 (do not count a stopped Docker as an issue when no runner needs it): not done, left as the owner said. No severity-rule change was safe inside this task.
- Not tested on a real Windows PC (no Windows here). The commands run through the `Sys` fake in tests; `GOOS=windows go vet` is clean. The owner should press Start Docker once on GameRoomPC with Docker Desktop closed and a person signed in.

### B. "Start runner services again" fails with "Run the check again; this finding is old."
Two causes in the code:
1. After the restart the agent answered at once and built its new machine report 5 s later in the background. The controller checks again right after the answer (`Engine.recheck`) and read the old report, which still listed the services as stuck, so a fix that worked was reported as failed ("It ran, but the check still finds a problem").
2. `Engine.Start` refuses a finding older than 1 hour, or one that a later run covered and did not report (`ErrStale`, the words "Run the check again; this finding is old."). The doctor has no scheduled run, so the Issues page can show an old finding, and the dead end gave the person nothing to do. The check also reports nothing for a machine that momentarily lists no runner services, which leaves the earlier finding on the page.
- It is not a permission problem: the agent runs as SYSTEM and the screen's "needs administrator: no" is right. The restart is limited to the services of the last job pass, which are crsp's own runner services (never another program, a service with a job running is left alone).
- Changed: the agent sends the new report before it answers; a finding of this fix that is old is read again by one run of its check and the fix goes on with the result (gone: "not in the latest check", the old row is dropped); the message of a fix that worked says how many runners were started again and each service's result under "Details"; a service left alone or failed gives a message that says why.
- Not a false positive of the check itself as far as the code shows (a process in a job that is not its own is Stuck after one nested-assign try). If the owner still sees the finding after a restart, that is a new case: the Details line names the services.

### C. Words
- Headline: "Runners on GameRoomPC are running slowly after the update". Why (one line): "An update left them under an old speed limit, so jobs can run 20 to 100 times slower. Restarting the computer also clears it." Service names only in the Details line ("Services: ..."). What the button does: "crsp starts its own runners on GameRoomPC again. No other program is touched, and a runner with a job running waits." Button: "Start runners again" (was "Start runner services again"). Ok finding: "Runners on X run at full speed".
- Rules: CORE-3 (plain headline, no codes as the main text), CORE-4 (nothing to decode). Shared parts only: the doctor table, the Details fold and the Fix it button already exist; no console layout, style or part was added.
- Words are in `docs/design-system/next-version/content.md` with a CHANGES entry (C-CRSP838-1).

## Tests
- Go: `internal/agent` (Windows Docker Desktop start through the task, nobody signed in, odd user name, missing Docker Desktop, denied task, report before answer), `internal/doctor/fixes` (old finding read again, note on success), `internal/doctor/checks` (plain words, names only in the detail), `cmd/crsp` (each service reported; the Q-D2 test rewritten to the new behaviour: button on Windows too). The Q-D2 test is the one test changed because of a decision: old "no Start Docker button on Windows Docker Desktop", new "button shown on every system" (owner report CRSP838).
- Console: `DoctorFix.test.tsx` (new label; plain words, no service names or jargon in the row).
- Release-only LC-* and ux-routes: no word of this change is in them (searched); see the branch gate result below.

## Docs
- Specs: `docs/features/doctor/spec.md` (R5.67, R5.73), `docs/features/machines/spec.md` (R5.91). Change notes (doctor, machines by hand in the same format; web-console and cli by `docs_fold.py note`): `docs/features/<feature>/changes/CRSP838.md`. Generated indexes rebuilt with `docs_index.py build` (the pre-push guard asked). `docs_check.py`: 0 errors, 0 warnings.

## Branch gate and the sandbox
- Branch gate: PASS (unit, lint, typecheck, e2e of the affected spec). Only warning: the test-cost note that `TestStartEngineButtonNotOnWindowsDockerDesktop` was replaced by `TestStartEngineButtonShowsOnWindowsToo` (decision-driven rewrite, not a duplicate).
- Three things in this sandbox, not in the repo, had to be worked around to run the gate; each was undone afterwards:
  1. `internal/machines` `TestSSHJoinFeedsTheTypedPasswordToSudoOnce` and `TestSSHJoinNotAnAdministratorRunsNothing` fail on `origin/main` here too: the test runs the real `systemd-detect-virt`, which says "docker" in this container. I moved `/usr/bin/systemd-detect-virt` aside for the gate run and put it back. No test was changed. On a normal CI machine they pass; if they fail in branch CI, that is a repo bug from CRSP825, not this task.
  2. The e2e needs `bin/crsp` (built with `go build`) and a Chromium that matches the repo's Playwright; the sandbox has revision 1243 and the repo wants 1255, so a temporary symlink was used and removed.
  3. gitleaks version label (see below).

## Setup note
- gitleaks: `go install ...@v8.30.1` prints "version is set by build process"; rebuilt from the same v8.30.1 source with `-ldflags -X .../version.Version=8.30.1` so `gitleaks version` prints 8.30.1 (module version checked with `go version -m`).

## PR text needs
- Tests changed by a decision (AGENTS D693): `TestStartEngineButtonNotOnWindowsDockerDesktop` (cmd/crsp), Q-D2, old "no Start Docker button on a Windows machine with Docker Desktop" -> new "button on every system, the agent starts Docker Desktop for the signed-in person" (owner report CRSP838); `TestStartEngineWindowsServiceAndDesktop` (internal/agent), old "not_supported without trying" -> new "starts through a one-shot task, not_supported only when nobody is signed in or Docker Desktop is missing".

## Review fixes (CRSP842, run on this PC)
- B: `fixes.NotSupportedBecause(reason)` (still `errors.Is(err, ErrNotSupported)`) carries the machine's reason; the agent outcome mapping wraps `o.Reason`; the engine shows "{machine}: {reason}. The steps by hand are under I'll do it myself.", and keeps "cannot do this from here" only with no reason. Tests: `TestAgentOutcomes` checks the reason is kept; `TestNotSupportedShowsTheMachinesReason` (engine); `TestStartEngineWindowsServiceAndDesktop` checks the plain words for nobody at the screen, an unusable account and Docker Desktop not installed. Words: next-version content row "Start Docker, not possible on Windows" and CHANGES C-CRSP842-1.
- C: `RestartRunnerServices` has its own least wait of 10 minutes (`restartLeast`), checked against `agentlink.RestartRunnerServicesTimeout` in `TestActionTimeoutsMatchTheAgentWait`.
- D: Start Docker answers "nobody is at the screen (a remote desktop session does not count)" and "the account name is not one crsp can use" separately; the account regex allows Unicode letters; a scheduled task that could not be removed is logged with the agent logger (nil-safe).
- content.md and machines/spec.md: restored to main's line endings (CRLF) with only the CRSP838/CRSP842 rows re-applied; `git diff origin/main --stat` is 16 and 2 lines.
- Gate: all steps pass on this PC including unit-ts (MachinePage "lists one fault once (CRSP828)" passes here). The e2e step needed `bin/crsp.exe` built first; then `--e2e-only` passed. The sandbox-only fail was the Linux container.
- Test removed by a decision (test-cost warn): Dup-test: TestStartEngineButtonNotOnWindowsDockerDesktop = TestStartEngineButtonShowsOnWindowsToo is not a duplicate; it was rewritten because Q-D2 was retired (owner report CRSP838).

## CI red on head 1696725: MachinePage.test.tsx (not this PR's)

Test "lists one fault once ... (CRSP828)" fails intermittently. On a clean
origin/main worktree it failed 4 of 6 local runs, so the branch did not cause it.
The test waits for the tab "Issues 1", then asserts at once that "Docker engine is
missing" is absent. The assertion can run before the page finishes rendering the
rows, so it is timing dependent. I did not edit the test (no owner decision covers it).
Fix for the owner or a separate task: wait for the issue row to render, then assert absence.
Draft PR comment: "CI red on this head is a pre-existing flake on main in
MachinePage.test.tsx (CRSP828 test); fails 4/6 on origin/main. Not from this PR."
