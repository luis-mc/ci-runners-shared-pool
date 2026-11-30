# CRSP496 report: machine delete, first-run recovery, Add this PC, Connect GitHub reuse

Status: in progress (started 30 Nov).

## Confirmed in code
- A: the machine page of the controller's own PC hid "Remove from the pool" (`m.is_controller`) but always showed the lifecycle "Remove crsp" pane (`MachineRemove.tsx`), which posts `POST /api/v1/remove {machine_id, delete_data}`. The server (`cmd/crsp/remove_wiring.go` `removeService.isLocal`) treats the controller's own machine ID as "this machine" and starts `crsp uninstall --delete-data --yes`. That is the path that removed the controller.

## Plan
- A+B+D: this branch. C+E and G: in progress.

## Done on this branch (A, B, D)
- A server: `POST /api/v1/remove` refuses any machine ID (the controller's own included); only Settings (no machine) uninstalls. Removing the controller's own PC takes it out of the pool only: question names what stays; a marker keeps its built-in agent from joining again; the agent waits instead of stopping.
- A/D API: `GET`/`POST /api/v1/this-pc`, CLI `crsp machine add-this-pc`.
- A console: machine page has no Remove crsp pane; the controller's PC gets the guarded Remove from the pool pane.
- D: Add a machine offers Add this PC first.
- Docs: machines R5.90, web-console R5.17, content.md words, CHANGES entry.
