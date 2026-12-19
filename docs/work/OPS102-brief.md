# OPS102 brief: comics-organizer CI on the crsp pool until every Linux and Windows job passes

PC-bound: the pool runners, Docker Desktop and the crsp console (127.0.0.1:8460) are on this PC; a cloud agent cannot reach them.

## State at 10:55 Lisbon (09 Dec)
- crsp v0.1.79 installed (Settings > Updates). Docker 29.10.1 up, 0 containers.
- Console Pool > Runners: 4 runners, gameroompc-pool-1/2 (Linux container) "stopped, its service is not on the machine";
  gameroompc-win-1/2 (Windows persistent) "not clean and takes no new job". Issues tab: 19 issues, incl. "13 runners on GameRoomPC offline on GitHub".
- Defect already seen: Issues > Start on a container runner fails: "runner gameroompc-pool-1 has no service of its own to start; a container runner is kept by the pool". The page offers a fix that cannot work.
- GitHub (luis-mc/comics-organizer): 3 Linux runners offline, 2 Windows online; run 48231249003 "Nightly full integration" pending since 04:48.

## Goal
Get comics-organizer CI (workflows CI, CI shards, Linux matrix, Web E2E, and the nightly) green on every Linux and Windows job, run on this pool.

## Loop
1. Use the console (Chrome, 127.0.0.1:8460) as the user would; the web app should do every step (a needed terminal step is a defect to log).
2. Repair the pool: owner allows removing and reinstalling ALL runners through crsp. Trigger comics CI (`gh workflow run -R luis-mc/comics-organizer <wf>` or rerun), watch jobs in the console.
3. Log every issue in docs/work/OPS102-log.md: time, what you did, what the console said, expected vs actual, evidence (screenshot path / gh run id).
4. comics-organizer's own failing code or tests: fix on a branch, open a PR, merge only when its CI is green (no force-push, no repo settings changes).
5. crsp defects: do NOT fix crsp code yourself. Write each as a task brief in docs/work/OPS102-crsp-defects.md (repro, expected, files if known). The orchestrator launches cloud agents.
6. Repeat until every Linux and Windows job passes, or you are blocked on a crsp defect; then stop and report.

## Hard rules
- PC: keep memory <=85% and CPU <=60%; measure before starting CI waves; hold new work when near.
- Never: `crsp remove` of the controller, touch %PROGRAMDATA%\crsp, read %APPDATA%\crsp\secrets.json, stop the owner's crsp service (8460/8461) by hand, kill processes/containers you did not start, enter passwords, --no-verify, edit .gitleaksignore/.gitleaks.toml.
- Docker Desktop hang (engine silent 10+ min): quit and start it once per hang, logged.
- git: `rtk proxy git -c maintenance.auto=false -c gc.auto=0`; never gc/prune/fsck.
- No messages/issues/comments to people; drafts as files.
- Report: write docs/work/OPS102-report.md first, keep it current after each step; final line READY (all green) or NOT READY (blocked: list crsp defects).
