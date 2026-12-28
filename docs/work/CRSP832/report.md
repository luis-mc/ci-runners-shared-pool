# CRSP832 report

Redo of the lost cloud run, on branch `CRSP831-runner-creation` (PR #1140). CRSP831 branches `CRSP831-demand` and `CRSP831-messages` merged first, no conflicts.

## What was done
- `internal/runnerjob` (new): named job per runner service (`crsp-runner-<service>`), verdict (free / own / foreign), `Keeper.Pass` with one log line per problem until the service is seen well again. Windows calls in `sys_windows.go` (build tag); `sys_other.go` is a no-op so Linux builds and tests pass.
- Agent: the machine report runs the pass after the service heal and sets `stuck_in_old_limit` per service. Adds `RestartRunnerServices` (proto 42), `runner_restart_fix`, `GithubTimingReport`. The restart goes to the backend `ServiceRestarter` (Windows backend, `backend/windows/restart.go`): only the services the last pass found stuck, only managed crsp services with a crsp account, skipped when the listener is busy or the service is being removed.
- Agent: DNS lookup + TLS connect to api.github.com measured inside the agent process (`agent/github_timing.go`, 5 min cache, set in the agent command via `TimingProbe`).
- Doctor: check `machine.runner.oldlimit` (fail, fix `restart_runner_services` "Start runner services again"), check `machine.github.timing` (warn over 3 s DNS+TLS, or on error; no button). Reuses the fix engine, decorator and console fix button; no new component.
- Contract: proto regenerated (`go tool buf generate`), openapi enum + generated Go and TS.
- Design system: `next-version/content.md` words, `CHANGES.md` entry C-CRSP832-1.
- Docs: doctor spec R5.73, runners spec R5.89 note, change notes `docs/features/{doctor,runners}/changes/CRSP832.md`.

## Honest limit
A Windows process cannot leave a job. Putting it in its own job fails or nests under the old one, and the old limit still holds. So "move out" is: try the assign, report stuck if the process is still in a foreign job, and the fix starts the service again (new process, no old job). No limit values of the old job are read; any job that is not the service's own named job counts as old.

## Tests
- Go: `runnerjob` (name, verdict, once-only log), agent (report flag, restart only stuck, busy service left alone, nothing stuck, GitHub timing, no probe), Doctor checks, fix backend wiring. Count tests for registered checks/allowlist raised for the new check, check and action.
- Console: `DoctorFix.test.tsx` new test, doctor folder green (148).
- `docs_check.py`: 0 errors, 0 warnings (docs_fold.py was in `.dev-standards-tools`, found late; change notes were written by hand in its format).
- Branch gate (`branch_gate.py --base-ref origin/main --no-publish`): PASS, all steps including e2e and unit-go. The sandbox blocks the Playwright download, so e2e ran with `E2E_CHROMIUM_PATH` and `/opt/pw-browsers` version links (environment only, nothing in the repo).
- `go vet ./...` clean; `GOOS=windows go build ./...` clean.
