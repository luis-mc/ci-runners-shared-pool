# CRSP657 report: the repository list still hangs (v0.1.63)

Status: in progress (started 05 Dec).

## Cause (found by reading handler -> repos service -> view)
- `refresh()` already answers from stored rows when the store has rows; the GitHub sync is not what holds a non-first list.
- `repos.Service.List` builds every row with `view()`, and `view()` calls `NeedsSummary` -> `needsMatched` -> `fillLayers` -> `poollayers.Service.Status`, which asks each machine's agent over the agent link (`readState`, `Rebuild.Built`, even `Repair`), each with a 2 min step timeout + 1 min wait. One repository with a layer need makes the list wait minutes.
- The Add runners page loads machines + repositories with its own loader, which has no load deadline.

## Plan
- List rows read layer states from a cache only; the agent questions run beside the list.
- First listing never waits for GitHub: the sync starts beside it, the list answers at once, stale.
- Add runners page and Repositories page loads get the 30 s deadline with failed state + Try again.
