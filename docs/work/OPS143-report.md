# OPS143 report: OPS102 defects D5, D8, D9 (D6 listed)

Branch OPS143-add-runners, base origin/main c5909a941 (v0.1.111).

## Steps
1. D9 root cause: `GetPoolSizing` answers 501 when `InsightsArea.Demand` or `.Estimator` is nil; `newInsightsArea` never set them. Fix: `capacity.Demand{Jobs: db.InsightJobSource(), Slots: runnerSlots}` and `capacity.AllenCunneen{}` (`cmd/crsp/insights_wiring.go`, new `insights_slots.go`: slots = non-failed, non-hidden runners that carry every label of the set). No contract change, so no generated file changed.
2. D5 root cause: `machines.Service.RunnerBudget` (what Add runners reads through `runner-fit`) took the memory room as 85% of RAM minus the memory in use right now, and capped CPUs and memory by the old pool size fields (PoolCPUs, PoolMemoryGiB) that D824 took off Settings. On GameRoomPC (about 60% RAM in use) the room fell below one medium runner. Fix: the budget is the share (the two sliders, whole CPUs and GB) with no live-use cut and no pool-size cap; it needs the facts, not a load report. The page had no size field (size fixed at medium): added a Size ChoiceField (small, medium, large, `SIZE_WORD`), the fit read and the plan request carry `size`.
3. D8: `agent.DecodeWSLOutput` decodes UTF-16LE (BOM or not), drops NULs; `WSLShutdownText` shows exit 4294967295 as -1. Used by `sysWSLCapOS.Shutdown`.
4. Docs: change notes (runners, machines, ci-run-insights, web-console), spec lines R5.218, R5.105, R5.15, content.md Size words, CHANGES C-OPS143-1; docs_check strict 0/0.

## Tests
- New: `TestRunnerSlotsCountsOnlyRunnersThatCanTakeTheLabels`, `TestInsightsAreaWiresTheRepositoryPaneServices` (Demand, Estimator), `TestRunnerBudgetIsTheShareOfThePC`, `TestRunnerBudgetFollowsTheShareSliders`, `TestRunnerBudgetNeedsNoLoadReport`, `TestDecodeWSLOutputReadsUTF16`, `TestWSLShutdownTextIsReadable`, vitest `Add runners: the size picker` (3), e2e `Add runners: an empty pool has room, the size picker shows and the size goes with the plan`.
- Tests changed because a decision changed the behaviour (D824): `TestRunnerBudgetFollowsTheRoomAndThePoolSize` -> `TestRunnerBudgetIsTheShareOfThePC` (room 19.2 GiB under live use and pool size cap 12 GiB -> the share, 5 CPUs and 27 GB); `TestRunnerBudgetUnknownBeforeTheAgentReports` -> `TestRunnerBudgetNeedsNoLoadReport` (budget needs the facts only).
- Local: go test machines, runners, runnerfit, api, agent, cmd/crsp touched; vitest screens/runners (82); e2e exports-stop "Add runners" (8 passed).

## Not done
- D6 (capability stale after Docker returns): not a few lines. The engine fact is probed by Doctor/redetect, and the machine's backend list is kept until then; a heartbeat re-probe touches the agent, the machines service and Doctor. Left for its own task.
- D8 second half (how a hung `wsl --shutdown` is recovered from the console) is D2: a Doctor "Restart WSL" fix; not built here.
- The agent reports the error text; an older agent that already stored a text with NULs still shows them until it re-reports.

PR: https://github.com/luis-mc/ci-runners-shared-pool/pull/1104 (draft). Gate PASS on 97f170dd8b (code); head a5ea93df01 adds only the pinned-tool rebuild of generated docs, e2e-only gate PASS on it.

Status: READY (gate PASS on a5ea93df01)
