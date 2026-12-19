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

## D5 (blocker) Add runners says "no room" with an empty pool and no way to pick a smaller size
Repro (v0.1.111, GameRoomPC 24 CPUs/32 GB, share 14 CPUs/27 GB, 0 runners, Docker up): Setup > Runners > Add runners, Linux or Windows, Persistent, 1.
Actual: note "no room for another medium runner: short of memory and CPUs ... choose a smaller size: small needs 2 CPUs and 4 GiB and fits 1". The page has no size control; Next stays disabled "No room for another runner on this machine."
Expected: room is computed from the share (14 CPUs, 27 GB minus running runners), a medium runner fits, Next enabled; if the note offers a smaller size, a size picker exists. No runner can be added from the console, so no CI can run.
Suspects: room uses live free memory or the WSL cap that failed (D8), or the demand call in D9.

## D6 Machine capability stale after Docker returns (resolved by Doctor "Run checks again")
Add runners disabled GameRoomPC for Linux ("This machine runs windows, not linux") and Doctor kept "The container engine is not usable / Start Docker" while docker answered. Expected: the console re-checks the engine on its own when Docker comes back.

## D7 Doctor/Machine Issues keep rows for removed registrations
5 "gameroompc-pool-2-rNNN not registered on GitHub  [Remove]" rows stay after the runner and registrations were removed (wizard said Done); Remove does nothing visible; "Run checks again" does not clear them.

## D8 WSL cap error: not decoded and cap not applied
Machine > Settings shows "The WSL memory cap was not set... wsl --shutdown failed (exit 4294967295)" with a NUL byte between letters (wsl.exe writes UTF-16; decode it). Also decide how a failed wsl --shutdown (WSL hung by a Hyper-V process) is shown and recovered from the console.

## D9 Pool > Job sizes: "Could not load the demand. this operation is not built yet"
The demand call returns "not built yet"; the page shows an error and Try again that cannot work.

## D10 (check) "The job poller waits for the GitHub rate limit to reset" shown in Doctor; confirm whether the controller really is rate limited (the gh CLI was fine) and when it resets.
