# OPS102 crsp defects (19 Dec, v0.1.111)

## D1 Remove-runner wizard cannot finish when Docker is hung
Repro: one persistent Linux runner (gameroompc-pool-2) failed, Docker Desktop engine silent. Setup > Runners > runner > Remove > Remove.
Actual: GitHub registrations are deleted, then "Stop the service of ..." fails with "Docker is stuck: restart Docker Desktop"; all later steps skipped; only "Try again" or "Close" (a retry cannot work while Docker is hung). The runner stays in the list, now with no GitHub registration.
Expected: the console restarts Docker Desktop itself (one button, with the 10-minute rule), or removes the record and finishes the files without needing Docker, and tells the owner what is left. A terminal step is a defect.
Files: unknown (remove-runner flow, "does not answer" error).

## D2 No console step to recover a hung Docker Desktop / WSL
Repro: Docker engine silent 25 h; after quit and start, Docker says "Docker Desktop is unable to start" and `wsl -l -v` hangs.
Expected: Doctor offers "Restart Docker Desktop" and, when that fails, "Restart WSL" (wsl --shutdown) with a warning, all from the console. Today only a terminal does it.

## D3 One runner holds 5 registrations
The remove page for the single runner gameroompc-pool-2 lists 5 GitHub registrations (r1298239042, r1378816711, r1450139252, r1450712181, r452891552). Expected: one registration per runner; stale ones cleaned when the runner is remade. 5.4 GB dependency cache also listed.

## D4 Doctor shows stale/derived error text
"GameRoomPC takes no Linux job: all 1 Linux runners are failed" and "No online runner carries the labels of CRSP_RUNS_ON_LINUX (5)" follow from the single failed runner; fine, but the Doctor fix for these should be "Rebuild the runner" in one click (it is not clear from the console it can be made again while Docker is down).
