# LOOK437 rejoin: answer from the orchestrator (17 Dec 12:45)

Your last run (10:43) asked whether to fix the 3 failing e2e tests. Answer: yes, under D693, ONCE, on the LOOK439 task branch. Then redo the merges. Your old container is gone; start over.

1. `git checkout -B LOOK439-port-addmachine-firstrun origin/LOOK439-port-addmachine-firstrun`.
   Update the 3 stale tests in `e2e/tests/web-console/flows-machines.spec.ts` to the new behaviour:
   - line 14 `Add a machine: Review, Joining with a one-time code, then Done with the machine` (LOOK439, D811/D794 wizard)
   - line 63 `Add a machine: Stop withdraws the code and the wizard still ends at Done` (same)
   - line 147 `Runners show their isolation in words` (D748/D757: "Persistent"/"Ephemeral")
   Change only what the decision changed; never skip, weaken or quarantine. Add to PR #1075 body under "Changed tests": test, decision, old -> new.
   Run the spec in the FOREGROUND (`branch_gate.py --e2e-only` with a timeout), then the branch gate, push. Do NOT touch the machines auth_test race (report it only).
2. Write `LOOK439 FIXED <sha>` as the first line of your report and STOP. The orchestrator joins LOOK439 into LOOK437-integration with join.py and re-fires you.
3. On the re-fire (this file will then say `PHASE 2`): merge origin/LOOK437-integration into LOOK428, LOOK432, LOOK441 as before, gate in the foreground, push each, mark READY.
