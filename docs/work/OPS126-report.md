# OPS126 part 2 report (2026-12-16)

Status: NOT READY — code, tests and gate green; branch history holds an 88 MB build output (apps/controller/crsp, committed in 9329b714, removed in the next commit). A force-push to drop it was blocked by auto mode; needs the owner's OK (or a squash merge).

## Root causes
3. Deregister ran `cd /state/NAME && ./config.sh remove`; a registration whose state folder is gone failed with `can't cd`, the controller treated it as a hard failure, so "Delete the record" of the pool runner was skipped.
4. Auto heal of a registration the stopped pool does not list depended on a report entry: nothing retried, nothing recreated.
5. Sweep removed only names no record holds (or the OPS123 replaced case): offline same-name entries of a registration whose pool runner is going away and whose state is gone stayed.

## Fix
- backend/container/persistent.go: `deregisterScript` says "runner state is gone" and ends 0 when the folder is missing.
- runners/removal_plan.go: `isGoneText` knows "runner state is gone" and "can't cd to /state/" (older agents); controller deletes the registration on GitHub (`deleteLeftRegistration`), removal goes on. runners/service.go `removeRegistration` does the same.
- runners/heal.go: `HealUnclean` — Clean up now pushed at 0, +1, +2, +4, +8 min (cap 8); after 4 tries remove + `SyncPoolRegistrations`, audit `runner.heal_recreated` (or `runner.heal_failed`). Wired in cmd/crsp/sweep_wiring.go recovery loop (every minute). Audit sentences in audit/words.go.
- runners/stale.go: `unownedGoneRegistrations` — registration whose pool runner is gone/removing/draining/failed and whose machine list was read and lacks it: its offline, not busy entries (not the record's own id) are swept.
- Clean path: agent revivePool already ends clean when the runner has no state (part 1); a registration that never cleans is now remade by the heal, so it is not retried forever.

## Tests (failed first, pass now)
- runners: TestRemovingAPoolWhoseRegistrationStateIsGoneFinishes, TestHealPushesCleanNowWithBackoffThenMakesTheRunnerAgain, TestHealStopsWhenTheRunnerIsCleanAgain, TestHealRemakesARegistrationWhoseStateIsGone, TestSweepRemovesSameNameEntriesOfARegistrationNoRunnerOwns
- backend/container: TestDeregisterScriptWithoutAStateFolderSaysSoAndEndsZero (+ TestDeregisterScriptRunsConfigRemoveInTheStateFolder, guard)
- No existing test changed (fakes_test.go got an `rmErrFor` field).

## Gate
- go test ./apps/controller/... : ok (~85 s)
- go vet ./apps/controller/... : ok; scripts/ci/gofmt-check.sh: ok
- golangci-lint v2.15.0 built with go1.27.4: runners, backend/container, audit, cmd/crsp, agent, agentlink — 0 issues (Linux and GOOS=windows)
- Docs: R5.91 updated, change note OPS126 (minor, same front matter as the others), last_verified 2026-12-16. docs_check not available here.

## Notes
- backend/container now has an exec test, so scripts/ci/go-os-packages.mjs marks the package OS-specific: CI will run it on Windows and macOS for the first time (my two tests skip off Linux; the rest vet clean for both).
- Not verified on GameRoomPC.
