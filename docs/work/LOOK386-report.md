# LOOK386 report

Status: WIP. Owner decisions D681 (controller PC can be paused and removed; Add this PC returns it) and D682 (Agent installers button gone; notice only when installers are missing).

## Existing tests that need owner approval (not changed until approved)

| File | Test | Old | New |
|---|---|---|---|
| apps/controller-console/src/screens/crsp/setup/machines/MachinesPage.test.tsx | has the bottom bar with Agent installers and the one primary Add a machine, disabled with its reason for a viewer | bottom bar buttons are `['Agent installers', 'Add a machine']` | `['Add a machine']` only (D682) |
| apps/controller/internal/cli/cmd_pause_test.go | TestControllerMachineIsNeverPausedOrRemoved | `crsp machine pause/drain/remove` on the controller machine exits ExitUsage with "the machine the controller runs on", no POST/DELETE | the CLI allows pause, drain and remove of the controller machine like any other (D681); the CLI refusal `refuseController` goes |

Checked, no change needed: SettingsList.test.tsx (Settings > Updates keeps its Agent installers row), AgentInstallers.test.tsx, MachineRestart.test.tsx (restart rule unchanged).

The controller API already accepts remove of the controller machine (CRSP496, with Add this PC at `/api/v1/this-pc`); only the console and CLI hid it.

## Plan
- Console: MachineActions + MachineBulk allow Pause/Remove for the controller machine; Setup > Machines gets "Add this PC to the pool" when `/api/v1/this-pc` says can_add; Agent installers button removed; missing-installers notice on Setup > Machines and Add a machine; Settings > Updates "Open to see" becomes per system and CPU stored or missing.
- Specs: machines, web-console, operations; change notes; next-version content + CHANGES.

## Status: NOT READY (waits for owner approval of the two tests above)

Code is done and tested (vitest on machines, setup machines, settings: all pass except the MachinesPage bottom-bar test; new `ControllerPc.test.tsx` 6 pass; tsc clean). The pre-push gate cannot pass while that test fails, so the code commit cannot be pushed. The full diff of `apps/` is in `docs/work/LOOK386-code-diff.md`; after approval: apply it (`git apply`), change the two tests, run the gate, push.
