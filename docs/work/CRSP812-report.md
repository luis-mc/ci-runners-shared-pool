# CRSP812 report: runner count fits the machine

Controller side only. Questions first, each with the safe default taken.

## Questions and defaults
1. What is "the machine's budget now"? Default: memory = the smaller of the measured room and the room now (`PresetRoomGiB` of the pool-size check), CPUs = the CPU budget; when the owner set a pool size, the smaller of that and the budget.
2. What does one runner reserve? Default: the CPUs and memory of its size in the saved class table (disk: reported only when known; none is declared today, so it is left out of the answer). Persistent runner: one size. Ephemeral: one size per ceiling slot.
3. Which runners count as already there? Default: every runner record of the machine except hidden registrations and failed runners.
4. Windows host with Linux containers: Default: Linux runners also count against the Docker VM budget (the `.wslconfig` memory when set); a Linux runner fits only when both the machine budget and the Docker VM budget have room. Windows runners count only against the machine budget.
5. Job history: Default: jobs whose labels name the system (and the pool label), over the last 7 days, interval = created to completed (to now when unfinished); peak = most overlapping.
6. Budget unknown (agent has not reported)? Default: answer says `basis: unknown`, fits_more is left out, the add is NOT refused (nothing to check against).
7. Refusal code: Default 409 `runners_do_not_fit` with the numbers in the message.
8. Size change: no endpoint changes a runner's size today. Default: the check is built (`runnerfit.CheckResize`) and called on the one place a size is set, the size field of the add request; a future size-change endpoint calls the same function. Reported as open decision.
9. Pool budget shrinks below what runners reserve: Default: report only, as `reserved_over_budget` on the pool-size check answer and an audit-free warning; no runner removed.
