```delivery
task: LOOK137 prototype machine page keeps every live fact (owner D214)
branch: LOOK137-machine-page-proto (off origin/LOOK119-ci-run-prototype)
eta: 00:15 UTC (setup 10 min, read live page 15 min, prototype 45 min, checks 10 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes LOOK119-ci-run-prototype main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open a DRAFT PR into LOOK119-ci-run-prototype before work.

Goal: the prototype's machine page (apps/ci-run-prototype/src, MachineSetupScreen in setup6.tsx and the pool machine page, route /setup/machines/:id and the Pool machine link) must show EVERYTHING the live console machine page shows (apps/controller-console on origin/main: the machine detail page under /pool/machines/:id: status lines, Key numbers cards, Disks bars + table, Jobs over time timeline, and every other section you find there). List each live fact first, in docs/work/LOOK137-report.md, then map each to where it lives in the prototype.

Owner decision D214 (how to show it, prototype only):
1. Problems first: a short list at the top with only facts that need a look (unexpected restart, swap high, disk full in under 14 days, clock out of sync, restart pending, GitHub/controller unreachable). Each: plain reason + link to Doctor.
2. The rest folded: "Machine facts" as name: value rows (uptime, versions, power, sleep, connectivity, clock, temperature, load, swap, Docker disk). Windows "unknown" values get one footnote, not a row each.
3. Disks: one table; disks on the same drive merge into one row ("C:\ — system, crsp data, Docker"). Keep free, size, days until full; Docker in use as its own value.
4. Jobs over time: keep. Default one "busy slots" strip over time with the now line (past left, forecast right) plus a short list of jobs running now and next. "Show slots" opens the per-slot grid with only slots that had or will have jobs. Keep the states legend, keyboard keys and Show as table.
Use only the prototype's shared parts and design-system next-version rules (docs/design-system/next-version); new words go into content.md. Add demo data to store.ts for: a Windows box with all three disks on C:, a Linux box with separate data disk, presets offline/disk/flaky still work.
Checks: the prototype's typecheck, lint and tests; render at 1300 and 393 px in Radar (playwright screenshot if available, attach paths in the report on the branch). Never touch apps/controller-console.
Final message: READY or NOT READY, head sha, PR, the live-fact list with where each now lives, screenshots taken, owner questions.
