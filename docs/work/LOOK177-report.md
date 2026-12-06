NOT READY

# LOOK177 report: machine page (port P18)

Base CRSP682-integration. One page for every layout (Q-M3). Owner answers followed: Q-M1, Q-M2, Q-M3, Q-M5 (no reconnect on the page), Q-M7 (no restart here), Q-M8. No owner answer, recommendation followed: Q-M4 (grouped lines + Manage runners link), Q-M6 (no actions; link Manage {machine}).

Built: `screens/pool/machine/{MachineHead,NeedsALook,LoadMeters,RunningHere,RunnerLines,DisksPane,StatsPane,MachineFacts,BusySlots,machineView}`; `PoolMachineDetail.tsx` rewritten; `SlotTimeline.tsx` gains `view` (strip / used) and a render child; `MachineTimeline.tsx` and `runnerBoards.ts` deleted. Layout machine templates are no longer used for this page.

Tests: vitest `src/screens` 1255 passed; eslint and tsc clean on touched files.

Parity pairs, e2e patch run and 16-layout smoke are not run in the cloud; they gate READY at the join on the owner PC.
Differences: Days until full with no figure reads the API note or "not enough samples yet" (prototype: "free space is not falling"); jobs on Running here show repository and step name instead of the demo's run title.
