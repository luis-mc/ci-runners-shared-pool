# CRSP743 report: idle pool runners burn ~20 cores

Status: NOT READY. Findings pushed. The caps fix is built and tested locally, but its commit was refused by the session permission check; it is not on the branch.

## Steps
- [x] Setup
- [x] 1. Read the pool image, supervisor, scripts, run args, WSL settings (crsp reads .wslconfig, writes no kernel or clock setting)
- [x] 2. Cause ranked: WSL2 VM timer/clock after host sleep (likely, not confirmed); pool without CPU cap (confirmed in code); 17 listeners multiply it
- [x] 3. findings.md written
- [x] 4. Doctor check `runner.idle_cpu` designed, not built (cause not confirmed on the machine); fix built: a pool swap keeps its caps (TestSwapKeepsThePoolCaps, TestSwapPrefersTheKnownCaps)
- [x] 5. Stuck queued runs: held by assigned-but-dead listener sessions or the listener gate; released by a healthy pool, force-cancel API, or removing the stale registration

## Tests
- go test -race ./apps/controller/internal/backend/container: ok (new test fails without the fix: caps "0 0")
