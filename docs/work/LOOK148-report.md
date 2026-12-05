# LOOK148 (plan task P2) report: parity harness on the LOOK145 prototype

- Pinned `origin/LOOK145-prototype-review@073bf500` (Q-X1, recommendation followed: owner is asleep).
- `presets.ts`: new pages now, history, visual (per layout), machines, machine + 4 problem machines (rpi5 offline, gameroompc docker, linuxsrv disk, winbuild draining), run-runfail/runlive/runwait/runok, job-runfail, checks, notices, analytics-failures, setup-cloud, analytics-tests, analytics-guardrails (folds). Presets of Now: quiet, burst, offline, draining, macqueue, flaky.
- Run/job/checks/notices: prototype `/pool/runs7/*`, console `/pool/now/runs/:id`, `/pool/now/jobs/:id`, `/pool/now/checks/:sha`, `/notices` (`consolePath`).
- `run.ts`: fold step; proto side fails when the prototype answers another address (it sends unknown ones to Now).
- `dump-proto-data.mjs`: pin, plus `runs7` (runs, commit, checks, notices, failures) in `proto-data-r2.json`.
- Proof: PARITY_SIDES=proto, 294 + 46 + 16 + 36 + 36 tests passed (see PR body).
