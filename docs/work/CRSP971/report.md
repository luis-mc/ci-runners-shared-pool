# CRSP971 + CRSP972 report

Status: done. Branch CRSP971-cache-service at e221dce2 (main with RELEASE-205 and RELEASE-206 merged in), draft PR #1207, branch gate PASS.

## Findings
- Decisions D325-D330 named by the brief are not in decisions.json (main ends at D163). Work follows the brief and design.md (CRSP950-work-notes).

## Done
- CRSP971: `crsp cache serve` in a `crsp-cache` container per machine; job token; network per pool; grant by pool address and repository; write only for own-branch jobs; caps, eviction, disk floor, lane cap; npm, pip, Cargo proxies; SHA-256 pinned tool downloads (CRSP_TOOL_URL).
- CRSP972: actions/cache served locally on the pinned runner (SHA-256 of Runner.Worker.dll); job's runner copy patched; other results calls go to GitHub; real @actions/cache test (1 KiB, 140 MiB).
- Specs: caches R5.243-R5.251, runners note, change notes.

## Left out
- `crsp tool` command (R5.23); a workflow calls CRSP_TOOL_URL itself. The shared tool cache mount is unchanged apart from the lane cap.

## Choices to check
- Agent signs job tokens; controller only confirms the write right.
- Saved entries are shared by all own branches of a repository (GitHub isolates by ref; R5.3 says job ref first). Any own-branch job can write an entry the default branch restores.
- Artifacts of a patched runner pass through crsp-cache; a service death in the middle of a job can fail an artifact step or an npm install.
- Docker-job pairs and persistent runners do not use the service. crsp-cache's 512 MB is not counted in the pool share. One Docker network per pool (engine default limit about 31).

## Not verified
- No real Docker engine run (engine is faked in tests).
- The patched DLL was not run in a real job; that GitHub's artifact and results calls work through the pass-through host is not proven live.
- arm64 and Windows runs.

## Tests
- No test deleted.

## After opening
- main moved (RELEASE-205): merged, proto code and docs index regenerated, requirement IDs renumbered.
- images TestSupervisorTickEndsWhenProcReadsHang failed once in the gate (TempDir cleanup, directory not empty); 20/20 alone and the gate rerun passed. Not touched by this PR; worth a fix of its own.
- main moved again (RELEASE-206): merged. The images temp folder cleanup race hit the gate three times; root cause: the background listener writes into the state folder during removal. Fixed in reap() (images/persistent_spin_test.go).
