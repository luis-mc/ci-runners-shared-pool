NOT READY

# LOOK185 report: machine setup page and runners (port plan P32)

Branch `LOOK185-machine-setup` off `origin/CRSP682-integration` (4bfd15e9). Draft PR base `CRSP682-integration`.

## Built
- `screens/machines/MachineActions.tsx`: Machine actions pane (folded), three inline rows. Stop or Resume new jobs (asks in the row, names the running jobs), Restart (opens the wizard, Q-M7), Remove from the pool (reads what goes, asks in the row). No dialogs.
- `screens/machines/MachineLimits.tsx`: Limits pane (folded). Hook wait, CPU cap while in use, each with its own Save (off until changed). Paused until (fact, Pause for an hour, End the pause). Runner limit (fact).
- `screens/runners/MachineRunners.tsx`: Runners of the machine as a shared Table (Pause or Resume, Drain, Remove with inline question) and the inline Add runners (count, labels, Review of the plan steps inside the pane, Create). Q-S1.
- `screens/runners/RunnersByMachine.tsx`: By machine pane and prototype lead on the Runners page, Manage runners opens the machine page. Table, filters, bulk delete and `RunnerPage` stay (Q-S9).
- `Machines.tsx`: `machine` and `machines` layout template branches removed; Service, Remove and Gate wait pieces moved into the new panes; uptime kept (Q-M2). `MachinePolicy.tsx`: CPU cap and pause time moved to Limits. `MachineLeavePool.tsx` removed (folded into the actions row).
- Docs: machines spec screens table, change notes (machines, runners), content.md words and CHANGES entry.

## Owner questions followed
Q-M2 (uptime kept on the Setup page; the one Pool fact is not mine), Q-M7 (wizard), Q-S1 (inline form with Review, shared wizard kept for the rest), Q-S9 (RunnerPage and table kept). Recommendations, no owner answer seen.

## Tests
- `pnpm` console: full vitest run, 167 files, all pass after the fixes (1393 tests). tsc and eslint clean. Pre-push gate passed.
- New: `MachineActionsLimits.test.tsx` (6 tests). Updated: Machines, MachinePolicy, bulletin and radar screen tests (template cases removed), `firstrun.test.tsx` (outside my folder, one assertion for the moved Remove).
- e2e not run (cloud). Patch at `docs/work/LOOK185-e2e.patch`: machines-panes, machine-restart-gate, flows-repos, choice-align, design-layout. Two of those (flows-repos, choice-align, design-layout) are not in the brief's list but assert the old page.

## Not done / open
1. Parity pairs (prototype vs console at 1300 and 393, Radar presets, Terminal and Bulletin, 16-layout smoke) were not run. Difference list is not verified empty.
2. Addresses stay `/setup/machines/:id` and `/setup/runners`; moving to `/setup/pool/...` is P38 (routes, nav). Restart row links the existing wizard address.
3. Backend (P8) has no writable field for a free-form Paused until time or the runner limit, and no separate field for the "CPU cap while in use" other than `cpu_cap_pct` (used). So Paused until shows the state with Pause for an hour and End the pause, and Runner limit is a fact. Owner question: add `paused_until` and `runner_limit` to `MachineSettingsUpdate`?
4. The runner limit shown on Add runners is the constant 8 (prototype), the controller reports `limits.runner_limit`; not yet used there.
5. Layout packages (`packages/ui/src/layouts/*`) still hold the `machine` and `machines` templates; their removal is P38 and LOOK175.
6. The wait for the job-started hook is in minutes (1 or 2, existing contract), the prototype says seconds.
