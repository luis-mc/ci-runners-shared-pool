# CRSP965 report: pool supervisor bounds every command

- Draft PR: #1202, branch `CRSP965-supervisor-bounded`, head `77cd0a07`.
- Branch gate (`branch_gate.py --base-ref origin/main --no-publish`): PASS. Go: 6259 passed, 0 failed, 10 skipped. lint-web and e2e skipped (no UI path change).
- `go test -count=8 ./images/`: ok.
- docs_check (dev-standards f4776897): 0 errors, 0 warnings.
- CI on `e1a6c088`: CI and website green. `77cd0a07` only restores the version badge in generated docs; see the PR for its CI.

## Done
- Supervisor: shell string work, `bounded` around every external command of the tick, no wait on a stuck process, beat file each tick.
- Agent reports beat age and kernel soft-lockup lines; Doctor checks `machine.pool.supervisor` and `machine.kernel.lockup`.
- Runners R5.242, doctor R5.74a, change notes, content words.

## Not verified
- No real Windows, WSL or Docker host: `wsl -d ... dmesg`, a real soft lockup, bash in the pool container, the Doctor rows in the console.
- A lockup in the supervisor's own shell or a fork cannot be avoided; only the beat and Doctor report it.
- The process-name match for kernel lines is a heuristic.
