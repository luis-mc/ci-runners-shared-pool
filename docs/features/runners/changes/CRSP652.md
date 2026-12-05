---
change: minor
task: CRSP652
---
A repository rule gives each job a database of its own (R5.205): off by default, set on the repository page, in the API and in the config export. A Linux pool runner of a repository with the rule starts with its own database and db.env; the new jobdb manager starts one loopback-only PostgreSQL per job on the host engine, writes db.env with the old pool's keys, removes it when the job ends and sweeps leftovers of cancelled or crashed jobs at the next start. The hooks of native runners do not call it yet.
