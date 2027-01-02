# CRSP974, CRSP978, CRSP976 report

Branch `CRSP974-wsl-memory`, draft PR #1201. Built on CRSP975 (`a4c1bd0e`, merged in).

## State

- CRSP974: WSL 7-day peak and the cap formula. Done.
- CRSP978: warn at 80 %, hold new jobs at 90 % (D331). Done.
- CRSP976: proposal, one-time approval, idle check, read back, restore. Done (backend and API; screen is CRSP944).

## Choices to check

- "Largest job" in the cap formula is the 4 GiB default job.
- A new figure must hold 24 hours before it is proposed (after the first 24 hours of samples), so a first proposal takes about 48 hours.
- Approval runs out after 24 hours; "Not now" lasts 7 days or until the figure moves by 2 GiB.
- A failed `wsl --shutdown` also puts the old file back.
- The read back checks memory, processors and `docker version`, with a 10 minute limit.
- `autoMemoryReclaim`: `gradual` is written only when the file sets none. Microsoft's current default is `dropCache`.
- The console got no screen. Its WSL line shows the applied cap for the new waiting states.

## Risks

- The WSL memory probe runs `wsl -e cat` while the VM and Docker are up; it may keep the VM from going idle.
- A pool container counts as busy when `/home/runner/jobs` is not empty. Not checked on a real runner.
- Docker Desktop may not come back by itself after `wsl --shutdown`; then the read back fails and restores the file.
- The automatic Docker compact does not see the WSL restart hold.

## Not verified

No real Windows, WSL or Docker Desktop was used; `wsl.exe` and `docker` are fakes.

## Checks

Head `0253724b`, pushed. Branch gate PASS: go 6280 passed, 10 skipped; vitest 4129; e2e 21; docs_check 0 errors. The container's headless shell is build 1243 and the repo's Playwright asks for 1260, so the gate ran with a `PLAYWRIGHT_BROWSERS_PATH` of links to the installed build. PR #1201 stays draft; merge CRSP975 (#1196) first.
