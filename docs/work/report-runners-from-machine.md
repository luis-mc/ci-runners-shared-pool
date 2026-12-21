# Report: runners from machine only (LOOK-RUNNERS-from-machine, PR #1109, draft)

## Changed per page
- Machine > Runners tab: Add runners form removed; only "Runners crsp suggests" and the list. Over-share, "Nothing has changed", Docker/ARM not-offered lines and "Use crsp's suggestion" were already in the console pane (checked against the prototype; same words).
- Setup > Runners: no Add runners button; empty state "No runners yet. Runners are made on a machine. Open a machine." with Open Machines.
- /pool/runners/add: redirects (AddRunnersRedirect) to the machine's Runners tab, the first machine of ?os=, Machines, or Add a machine for that system.
- Repository policy no-capacity message: action "Open Machines" (was Add runners). Need links (needs.tsx) open the machine Runners tab with no add flag.
- Setup > Machines list (pool-machines): Jobs it runs and CI budget columns, Memory filter, Type filter removed, Issues N label.
- Deleted: AddRunners.tsx, fitWords.ts, wizard route and tests.

## Tests changed
Unit: Runners.test, Kinds.test, firstrun.test, wizards.test (runners driver and runner stop case), needs.test (redirect tests), PublicRepositories.test, MachineActionsLimits.test, MachinesPage.test. Deleted AddRunners.fit/deadline tests. E2E: exports-stop (Add runners tests removed), design-layout, choice-align, keyboard, pool-machines, runners-images-doctor (0 primaries on Runners). Full console unit run and e2e-only gate PASS locally.

## Gaps left
- pool-runners: Runners list differs from prototype (filter row, Select all, sort, System/Largest job columns); data differs. Not ported.
- Machine tab list uses the console's State/Runner/Actions table, not the prototype's shared RunnerListTable (Kind, System, Largest job, resize polling).
- pool-machines: "Sort" button not ported. pool-machines-issues "needs a look", pool-machines-id status strip words, pool-machines-defaults, pool-machines-add (Add this PC / Pick table, steps 5 Check / 6 Runners): not done.
- Parity screens at 1300 and 393 px taken (prototype 5291 vs this build with mock data); console shots in the session scratchpad. Local full gate cannot be pushed green without e2e binary; used --e2e-only after building bin/crsp.exe.
