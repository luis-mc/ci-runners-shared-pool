# CRSP496 report: machine delete, first-run recovery, Add this PC, Connect GitHub reuse

Status: in progress (started 30 Nov).

## Confirmed in code
- A: the machine page of the controller's own PC hid "Remove from the pool" (`m.is_controller`) but always showed the lifecycle "Remove crsp" pane (`MachineRemove.tsx`), which posts `POST /api/v1/remove {machine_id, delete_data}`. The server (`cmd/crsp/remove_wiring.go` `removeService.isLocal`) treats the controller's own machine ID as "this machine" and starts `crsp uninstall --delete-data --yes`. That is the path that removed the controller.

## Plan
- A+B+D: this branch. C+E and G: in progress.
