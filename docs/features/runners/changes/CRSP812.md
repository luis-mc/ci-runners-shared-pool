---
change: minor
task: CRSP812
---
Adds R5.218: the controller answers how many runners of a size still fit a machine (GET /api/v1/machines/{id}/runner-fit) with a recommended count, and the add refuses a count above what fits with 409 runners_do_not_fit. The add request takes an optional size. Controller side only; the console part is a separate task.
