# CRSP969, CRSP973, CRSP946: READY

Branch `CRSP969-volumes-images`, head `3a5d7b07095adf21811a464a8667a23dc4c1b4c6`, draft PR #1203. Not marked ready, not merged.

## Tests run
- Go: agent, agent/health, api, machinehealth, machines, runners, backend/container, dockercompact: pass.
- Branch gate on the head: PASS. docs_check: 0 errors, 0 warnings.
- The first gate run had one failure, `TestBuiltInAgentWaitsOutOfThePoolThenJoinsAfterAddThisPC`; it passed 3 of 3 alone and in later gates. The change does not touch that path. Looks flaky.

## Real engine (sandbox, Docker 29.10.2)
`system df -v` output (test data), `image ls --no-trunc`, `ps -a --no-trunc` and `builder prune --max-used-space` were checked.

## Not verified
- No owner machine was touched. Docker Desktop, WSL and older engines (`--keep-storage` fallback) were not run.
- Removing real published crsp images was tested with the fake engine only.
- CI: the draft PR runs no full CI.

## Differences from the design
See the "Limits" section of the PR body.
