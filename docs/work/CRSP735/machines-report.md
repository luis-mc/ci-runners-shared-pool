# CRSP735 machines agent report (C16)

## Built
- `/pool/machines` (`crsp/setup/machines/MachinesPage.tsx`, rows and cells in `crsp/common/machines.tsx`): stat tiles, FilterBar
  (search, State chips, System), one table with Status, Machine, Slots busy, CPU / Memory / Disk used as `PercentMeter`
  (only here, D327), System, Pool size, Version, Last seen; a row opens its runners; ticks with the Pause / Resume /
  Remove bar (CRSP712, moved to `screens/machines/MachineBulk.tsx` and shared with the old list); Machine setup issues pane;
  primary Add a machine (disabled with its reason for a viewer).
- `/pool/machines/:id` (`crsp/setup/machines/MachinePage.tsx`, panes in `crsp/common/machinePanes.tsx`): the console's
  LOOK177 panes (head, Needs a look, load, running/waiting here, runners, disks, job stats, busy slots, facts) with
  recovery and the get-ready / drain notices under the head, then the actions (Pause, Restart, Remove), then More (Facts,
  Runners, Limits, Uptime, When it works, Docker disk, Backends, Budget and slots, Disk, Pool size) and the Save bar.
  `MachineDetail` / `MachineBody` in `machines/Machines.tsx` got a `compose` prop (the parts), so no logic was copied.
- Crumbs: `usePageCrumbs` Setup > Machines > name. Links: restart/ready/runners/jobs paths come from `crsp/common/paths`.
- Words: content.md "Setup machines words (CRSP735)", CHANGES.md C16.

## Tests
- New: `crsp/setup/machines/MachinesPage.test.tsx`, `MachinePage.test.tsx` (9 tests, green).
- Old `screens/machines/*.test.tsx` and `screens/pool/*` still test the old routes (`/setup/pool/...`); not deleted.

## Left / for the join and WP-D
- `screens/machines/Machines.tsx` `MachinesList` and `screens/setup/*` are still used by the old routes; when WP-D deletes
  them, keep `Machines.tsx` (`MachineDetail`, `MachineBody`, `poolText`), `MachineBulk.tsx`, `screens/pool/{machine/*,
  machineHealth, machineProblems, MachineStats, SlotTimeline, poolShared, poolPanes}`: the new pages import them.
- Not mine, still old paths: `machines/MachineReady.tsx` (`back` = `/setup/pool/machines/:id`), `machines/MachineRestart.tsx`
  (`toMachine`), `screens/runners/MachineRunners.tsx` (`/setup/pool/runners/...` links, shown under More).
- Old `machines/Machines.test.tsx` cases for the list move to the new page tests; the rest (limits, pool size, drain
  holder) still run against the old route through the same parts.
