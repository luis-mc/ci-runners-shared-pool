# CRSP818 report: Add a machine join command on a new PC

Status (14 Dec, run 2): STOPPED again. The owner approved 3 test changes (D670, D671). The code is written and the 3 approved tests pass, but a FOURTH existing test must change and is not approved. No code is pushed; this commit is report only.

## Fourth test, NOT approved: needs an owner answer

`apps/controller/internal/api/machines_api_test.go` `TestJoinCodeRoutes` (POST /api/v1/join-codes, about line 208).
- old: the mux has no installer source; it loops over `created.Commands.Items` and calls `strings.Contains(c.Command, created.Code)` and `strings.Contains(c.Command, created.Commands.CertSha256)` on each item.
- new: two forced changes. (1) The contract change the brief asks for (`command` optional, add `reason`) makes the generated field `Command *string`, so `strings.Contains(c.Command, ...)` no longer compiles; it needs `*c.Command`. (2) Join-code creation answers with the same install commands, so on a mux with no installer source every item now has a reason and no command, and the loop would fail. Fix: give that test a mux with the fake installer source (the one D671 gives TestInstallCommandAndCADownload) and dereference `Command`, keeping the code and fingerprint checks.
- why: the "no bare crsp command" rule applies to POST /join-codes too, not only GET /install-command.
- Needed: owner approval of this fourth change (any `*c.Command` dereference in tests of the API package counts as one change).

Work done and held (not pushed): service.go/sshunix.go (reason, no ConsoleURL guard, fingerprint check on the pinned unix path, plain-words reasons), openapi.yaml + 3 regenerated files, handlers_machines.go installToAPI, AddMachine.tsx note and disabled primary, next-version content.md + CHANGES, new Go tests (crsp818_test.go, one API test). machines tests pass with -race. Left to do after approval: that 4th test, console unit test, spec + change notes, generated docs build, gate, PR body.

## Earlier status (run 1)

The fix needed three existing test expectations changed, which the brief did not approve then.

## Ways the wrap can fail or be skipped (service.go InstallCommands, sshunix.go)

All of these silently return the bare `crsp.exe` / `sudo crsp` command today.

1. `Options.AgentInstallers == nil`: development build (non-release version), `newAgentInstallers` returns nil.
2. `Options.ConsoleURL == ""`: set in machines_wiring.go only when the build is a stable release AND the listen address is not loopback. Default listen is `127.0.0.1:8460` (config.DefaultListenAddr), so out of the box ConsoleURL is empty.
3. `agentRefs` error, per OS, per CPU (amd64 and arm64 both needed, so one missing CPU fails the whole OS):
   a. `Store.For` -> `sums()` fails: release unreachable and no cached SHA256SUMS (ErrUnavailable); offline for RetryAfter (1 min) after a network failure.
   b. SHA256SUMS lacks the `CrspAgent-<ver>-<os>-<arch>` archive (ErrNotListed).
   c. With no console address, `For` needs the release asset URL: `findRelease` fails offline, or asset URL empty / refused by `AllowURL` (ErrUnavailable "no address").
4. Validation in `agentRefs`: bad SHA-256 shape, name not matching `winRoot`, URL not https, URL with CR/LF.
5. `manualInstall` Windows only: installer is self-signed (LAN link) but the controller fingerprint is empty or not 64 hex, so it cannot pin.
6. The 10 s context timeout in InstallCommands cuts a slow release lookup (counts as 3a).
7. A missing fingerprint on the unix path is not checked at all (pin script gets an empty FINGERPRINT).

## Owner's case: most likely cause (about 85% sure, from code only; I cannot see their config or log)

Windows service build, console reached on 127.0.0.1. The service listens on the default loopback address, so `consoleURL` stays "" (machines_wiring.go lines 133-139), and `InstallCommands` returns at its first guard (`s.o.ConsoleURL == ""`) with no error and no word to the user. The release does carry the assets, and `agentInstallerSource.AgentInstaller` with console "" already hands out the plain release URL, so the guard is not needed for that path: the wrap would have worked from the release. The guard was written for the LAN link (CRSP304), not for the release fallback.

Why not the other causes: release is stable (assets exist, so AgentInstallers is non-nil, otherwise 1). Cause 3 would need the controller offline; the owner reached the console but nothing says the release API was unreachable. If it were 3, the fix below still shows the reason instead of a bare command.

## Plan

1. service.go: `InstallCommands` returns per OS either a command or a `Reason` in plain words (no installers: "this controller build has no agent installers"; installer lookup failed: "the installer for <OS> could not be found, check the controller reaches the release"; invalid installer data; no fingerprint). Remove the ConsoleURL guard: with no console address the wrap uses the release URL (no SelfSigned pin).
2. Root cause: wrap works without ConsoleURL (release link). Also let the store fall back to the cached copy when the controller has a reachable console URL; with loopback only, a machine cannot reach the controller's own link anyway, so release URL is used and an offline failure gives the reason.
3. Contract (packages/contract/openapi.yaml InstallCommands.items): `command` becomes optional, add `reason` (string). Regenerate gen files (Go server, Go client, TS schema).
4. API handlers_machines.go installToAPI: pass reason, no command.
5. Console AddMachine.tsx: when the chosen system has a reason and no command, show the reason and offer the Installer file way (or Over SSH); never render a bare command. Plain commands only for SSH joins (baseCommands used by the SSH path stays).
6. Spec: docs/features/machines, docs/features/web-console, change notes by pinned docs_fold.py, new words in docs/design-system/next-version/content.md, rebuild generated docs.
7. New tests: Go test per failure path (no installers, no console + lookup error, bad ref, no fingerprint, offline) asserting no bare command and a reason; console unit test for the reason view; no-console success test (release URL wrap).

## Existing tests that must change (NOT approved, so I stopped)

1. `apps/controller/internal/machines/sshagent_test.go` `TestInstallCommandsStayPlainWithoutAConsoleAddressOrOnAFailure`
   - old: no console address, or installer lookup error -> plain command (`agent install --controller pool.lan:8461`, no `agent-installers`).
   - new: no command, a reason. "no console" with a working installer source now wraps from the release URL.
   - why: the brief forbids a bare command for a manual join.
2. `apps/controller/internal/machines/join_test.go` `TestInstallCommandsCarryAddressPortFingerprintAndCode`
   - old: env with no installers -> 3 commands that contain address, port, fingerprint, code; without a code contains `<join code>`.
   - new: either env gets installers (arrangement change) so the commands are wrapped and still hold those values, or no commands + reason. Needs your pick.
   - why: same rule.
3. `apps/controller/internal/api/machines_api_test.go` `TestInstallCommandAndCADownload`
   - old: GET install-command -> 3 items each with a `<join code>` command, in a mux with no installers.
   - new: items carry a reason and no command, or the mux gets installers.
   - why: same rule.

Console tests in `AddMachine.test.tsx` mock API items that still have a `command`; with `command` optional they keep passing, so I expect no change there.

## Question for the owner

Approve changing the three tests above (old -> new as listed), and say for 2 and 3 whether to give the test env an installer source (keeps the checks, changes the arrangement) or to expect "no command + reason".
