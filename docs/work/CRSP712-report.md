# CRSP712 report: pause and remove from the console

Status: started 07 Dec. Branch CRSP712-pause-remove off origin/main.

## Findings (what already exists)
- API: pauseRunner, resumeRunner, drainRunner, deleteRunner, drainMachine, resumeMachine, removeMachine exist. Runner pause/resume are `x-cli: none`.
- Console: Pause/Resume/Remove only on the runner page (MachineRunners). Runners and Machines lists have no Pause/Resume; Runners has bulk Delete only; Machines list has no row ticks.
- CLI: machine drain|resume|remove, runner remove exist; no `pause`, runner `resume` missing.

## Plan
1. Contract: CLI mapping for pauseRunner/resumeRunner; machine pause = drain, resume = resume.
2. CLI: `machine pause`, `runner pause|resume`.
3. Console: paused word in Status columns, bulk Pause/Resume/Remove on Runners and Machines, controller machine never offered.
4. Doctor: a paused machine/runner is not "offline".
5. Docs + tests.
