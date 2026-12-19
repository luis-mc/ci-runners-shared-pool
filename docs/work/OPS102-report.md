# OPS102 report (19 Dec 09:50 UTC)
Result: blocked on crsp defects; no comics-organizer job ran on the pool.

Done
- Owner fixed WSL (wsl --shutdown, killed the Hyper-V holder); Docker Desktop started 09:09 (owner-approved, once). Docker answers.
- Remove wizard "Try again": gameroompc-pool-2 and its 5 registrations fully removed (26 steps done).
- Doctor "Run checks again" cleared the container-engine issue; machine shows "Taking jobs, Windows, Linux containers".

Blocker
- Setup > Runners > Add runners cannot add any runner: "GameRoomPC has no room for another medium runner" with 0 runners and a 14 CPU / 27 GB share, no size picker, Next disabled (D5). Console has no other way to make a runner, so Linux and Windows jobs cannot run on this pool.
- Other defects D6-D10 in OPS102-crsp-defects.md (stale rows, WSL error text unreadable, Job sizes "not built yet", rate-limit note).

comics-organizer: nothing to fix yet; its queued runs (nightly 50445028781, Linux package) still wait for a runner.

Next: crsp fix for D5 (and D8/D9 if they cause it), release, install, then rerun this sweep from "Add runners".

Status: NOT READY: D5 (Add runners reports no room, no size picker), D8, D9
