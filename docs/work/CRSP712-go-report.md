# CRSP712 Go/CLI/Doctor report

Status: all four tasks built; CI pending. 07 Dec.

- Contract: pauseRunner/resumeRunner lose `x-cli: none`; parity map: runner pause|resume, machine pause (alias drain). Go client and TS schema regenerated.
- CLI: `runner pause|resume`, `machine pause` (same op as drain; `drain` kept), `machine list` shows drained as `paused`, controller machine refused (exit 2) for pause/drain/remove. `machine remove`, `runner remove` already waited and print the job.
- Server: no change needed. Audit rows verified (runner.paused/resumed/remove, machine.drain/drained/resume/remove). New test TestRemoveWritesOneAuditRow.
- Doctor: doctor.Runner.State added and filled; held (paused, draining) runners give info in runner.registered/service/listener; drained machine offline gives info/skip "is paused".
- Docs: doctor R5.69, runners R5.208, machines R5.94, cli R5.67, change notes.
