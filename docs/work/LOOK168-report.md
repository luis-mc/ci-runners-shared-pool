# LOOK168 report (port plan P17, Machines table)

Status: code, tests and docs pushed; e2e commit last.

- Built: `/pool/machines` is one sortable Table (Status, Machine, Slots busy, CPU, Memory, Disk used, Version, Last seen), problems first, a "needs a look" line per problem above it, row opens `/pool/machines/:id`, empty state kept. New `machineProblems.ts`. `PoolMachineCard.tsx` deleted.
- P8 fields (`agent_version`, `worst_disk_used_pct`, `problem`, `state_since`, `state_reason`) are read as optional; absent shows `unknown` / `no data` / nothing.
- Q-X5: slots (owner answered: slots).
- Tests: vitest `src/screens/pool` green, tsc, eslint, docs_check --strict 0/0.
