# CRSP831 part 1: demand report (branch CRSP831-demand)

Findings: 1 confirmed (rule only wrote the `turn_on.linux_containers` setting). 2 confirmed (no ceiling records -> limit -1, reason only in a log).
3 confirmed (Hosts needed `Allowed`, ignored the rule). 4 not a bug: MatchSize accepts the pool label through Pools/PoolName; the poller
(internal/github poller) does not filter by labels. Test covers labels [self-hosted, linux, x64, crsp-home].

Change: demandEnv.Hosts offers a machine when the rule is on (entry true or none) and Docker is present and usable; rule off skips it.
demand.Host.Rule: with no ceiling records the limit is the job slots; with records the old min(ceiling, slots) stays.
Reasons: demandEnv.Blocked() (machine cannot take a runner) and Loop.Reason(machine) (job cannot start). Loop.Audit writes Activity
action `runner.rule_waiting` once per change of reason. The runner itself already wrote `runner.add` / `runner.add_failed`.
API: optional `waiting` on RunnerProposalLine (openapi.yaml, generated code). Options.RunnerWaiting feeds it. Console: Runners tab Message.
