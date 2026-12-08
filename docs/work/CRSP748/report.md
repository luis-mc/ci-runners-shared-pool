# CRSP748 report: READY

All 26 failures were specs that checked pages RELEASE-129 replaced on purpose (D368). No product code changed. Fixes are in `docs/work/CRSP748/specs.patch` (CRSP742's patch plus these). Spec files are not committed.

| Failure | Cause | Fix |
|---|---|---|
| runners-images-doctor x 9 (runners rows/empty/failed at 360/393/1300) | h1 is `Runners`, pane `All runners` (prototype pool11.RunnersScreen) | spec expects h1 `Runners`, pane `All runners`; same checks (one primary, layout, axe) |
| runners-images-doctor Select all N / Clear (UX-12) | toolbar group `All runners toolbar` sits above the pane | spec checks both buttons in that toolbar, the Type column in the pane, Clear disabled then enabled then disabled (stronger) |
| runners-table-layout x 4 | one table `Every runner of the pool` replaces the per-machine table | spec uses that table; every layout check kept |
| repository-job-database x 2 | the rule is in the page's More section (CRSP734) | spec opens More first |
| pool-setup-row-links | row link is `app`, action is the Fix button; goBack race | spec focuses the row, Enter (shell Enter-on-row opens its link), waits for the list, clicks Fix. A row `onOpen` was tried and dropped: it double-navigates |
| ux-queue-rows x 3 | rowOpen tables are treegrids (CRSP737) | spec uses role treegrid |
| ux-caret x 2 | Machines search is on /pool/machines | spec opens that page |
| ux-keyboard registry/:id | a one-line table's scroll box is a Tab-only stop | spec walk passes through that box on Tab |
| ux-term-help x 3 | Slots in use term is in the machine page's More | spec opens More first |

Result: the 16 failing spec files plus keyboard, design-layout, jobs-doctor, ux-run-page, ux-runners-table, repositories-panes, machines-panes: 258 passed, 1 skipped (the LOOK33 screenshots test, skipped by design), 0 failed (Linux, local binary).
