# CRSP975 report: READY

- Branch `CRSP975-no-auto-wslconfig`, head a4c1bd0e, draft PR #1196. Not marked ready, not merged.
- Branch gate PASS, e2e included (21 passed). CI jobs that run on a draft are green.
- This branch sits on the PR head; its own commit adds only docs/work.
- `agent.ApplyWSLCap` is the only writer of `.wslconfig`; it needs a `WSLApproval`; nothing calls it (row 12b).
- The agent reads the cap and reports it. Doctor `machine.pool.memory` says to change a too-big cap by hand.

## For the owner to decide before merge

The Docker disk compact also restarted WSL by itself (default `auto`). It now waits for Compact now on Windows. A Windows Docker disk grows until someone presses it. To keep the automatic compact, revert the `needs_approval` case in `internal/machines/compact.go` with its words and tests.

## Not verified, or left open

- Nothing ran on Windows or a real `wsl.exe`.
- Compact now drains jobs but does not look for an open WSL session, so it can stop one. The confirm card says so.
- The Windows Docker disk section was not looked at in a browser.
- CLI help of `--docker-compact*` still reads as if the compact always starts by itself.
- e2e used Chromium 1243, not the pinned 1260 (download blocked).
- Agents older than this version still write `.wslconfig` until updated.
