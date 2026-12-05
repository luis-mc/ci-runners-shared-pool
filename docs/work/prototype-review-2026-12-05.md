# Merged prototype for the morning review (05 Dec)

Served at http://127.0.0.1:5291 from one review worktree = LOOK119 + LOOK137 (#770) + LOOK141 (#772) + LOOK138/140/134 (#786) + LOOK142 (#773). Conflicts were only import lists, the sim start time and the More analytics count (now 6 rows).

| Page | URL |
|---|---|
| Now | http://127.0.0.1:5291/pool/now |
| History | http://127.0.0.1:5291/pool/history |
| Machines table (LOOK140) | http://127.0.0.1:5291/pool/machines |
| Machine page (LOOK137) | http://127.0.0.1:5291/pool/machines (open a row) |
| Run failed, failure first (LOOK142) | http://127.0.0.1:5291/pool/runs7?preset=runfail |
| Run live / waiting / ok | http://127.0.0.1:5291/pool/runs7?preset=runlive · ?preset=runwait · ?preset=runok |
| Commit checks (LOOK142) | http://127.0.0.1:5291/pool/runs7?preset=checks |
| Notices (LOOK142) | http://127.0.0.1:5291/pool/runs7/notices |
| Setup + restored items (LOOK138/D223) | http://127.0.0.1:5291/setup |
| Cloud overflow (LOOK138) | http://127.0.0.1:5291/setup/cloud |
| Repository page (LOOK138) | http://127.0.0.1:5291/setup (open a repository) |
| Doctor + service problem (LOOK141) | http://127.0.0.1:5291/doctor?problem=docker,disk |
| Analytics (Tests, Guardrails, More) | http://127.0.0.1:5291/analytics |
| Settings, Audit log (LOOK134 demo data) | http://127.0.0.1:5291/settings · http://127.0.0.1:5291/settings/audit |
| Help | http://127.0.0.1:5291/help |
