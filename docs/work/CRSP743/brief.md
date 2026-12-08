# CRSP743 brief: idle pool runners burn ~20 cores (investigation)

Branch `CRSP743-idle-cpu` from `origin/main`, task CRSP743. Investigation: it rides no release (owner 08 Dec 00:47: "should not be in a release until it has findings to fix"). Draft PR to `main` only if you have a fix; the orchestrator puts it in a release later.

## What was seen (owner's PC, 07 Dec 21:30)
- Container `crsp-persistent-pool` (Linux runners in WSL2 Docker) up 3 h, no job running.
- 17 `Runner.Listener` processes, each ~1.2 core, almost all in kernel time, busy in the .NET Timer and Finalizer threads.
- Even `sleep 5` inside the container showed 44% CPU; host process `vmmemWSL` at 62% of host CPU.
- The owner stopped the container at 21:44. The pool stays stopped overnight: you cannot measure the live machine; work from code, logs in the repo and public knowledge.
- Also: 8 GitHub workflow runs stuck "queued" that cannot be cancelled.

## Work
1. Read how crsp builds and starts the persistent pool image and its runners (grep `persistent`, `Runner.Listener`, `run.sh`, `config.sh` under apps/ and images/), the container's init/supervisor, any keep-alive or health loop, and WSL settings crsp writes (`.wslconfig`, kernel params).
2. Find the likely cause. Candidates to check with evidence: WSL2 clock/timer after host sleep or resume (`hvclock`, `clocksource`, time sync), .NET runtime timers under a broken clocksource, crsp health loops or log tailing per runner, cgroup CPU limits, many listeners polling. Cite sources for any public issue you rely on (no third-party runner service names in repo text).
3. Write `docs/work/CRSP743/findings.md`: cause(s) ranked by evidence, how to confirm each on the owner's PC with exact commands the console could run (no terminal steps for the owner: memory "web app does everything"), and the fix.
4. Design the crsp check: flag an idle runner (no job) whose CPU stays above a threshold for N minutes, show it in Doctor with a Fix that restarts that runner (and, if the cause is the WSL clock, the fix for that). If the fix is clear, implement it with Go tests on the branch; otherwise stop at the design.
5. Stuck queued runs: find why they cannot be cancelled (what crsp or the pool holds) and what would release them; add to findings.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup; docs pin db9a623). Report `docs/work/CRSP743/report.md` within 10 min, then after every step. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never commit spec files, no AI attribution, no literal addresses in Go, never name third-party runner services. This repo is public: no security detail of the owner's machine in pushed text beyond what is above. Final message first line READY (findings + fix ready) or NOT READY, then the findings summary.
