# CRSP827 join command

Status: BUILT, gate running (28 Dec 2026)

Done
1. Address: join command carries the controller address on the machine's subnet (`PickAddress`, `ControllerFor`); owner can choose another (field "Controller address", list from `addresses`); certificate covers every LAN address; SSH join uses the same pick; installer links use the chosen address.
2. Command: two short lines, no nested quotes, max 120 characters per line; curl, else wget, else "install curl first: <line>"; script at /install/<token> says each step and what is missing; three separate steps (download, sha256 check, install). Join code works once, 15 min (unchanged).
3. Sign in step: name shown once when it equals its address.

Tests: Go machines, joinfile, api, cli, cmd/crsp; vitest whole console (2099 passed before the last edits).

Open: the short command fetches the script with `curl -k` (no pin); the three-step form checks the script's sha256. Windows command keeps its long PowerShell form (address is chosen the same way).
