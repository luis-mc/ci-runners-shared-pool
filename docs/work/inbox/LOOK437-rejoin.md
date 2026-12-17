# LOOK437 rejoin: answer from the orchestrator (17 Dec 13:15) - PHASE 1b then PHASE 2 in the same run

Good work on 6f98bfca. The 403 is only the PUBLISH of the gate result; the e2e-push guard does not need it. `scripts/delivery/e2e_push_check.py` reads the LOCAL `.delivery/gate-result.json`: it must be for exactly the pushed commit, and its e2e record must show every changed spec ran and passed (the push diff is from the remote's OLD head, so it lists the 4 specs that came with the fast-forward).

PHASE 1b (LOOK439):
1. Recreate the branch if the container is new: `git checkout -B LOOK439-port-addmachine-firstrun origin/LOOK437-integration` and re-apply your flows-machines.spec.ts fix (same content as 6f98bfca), commit.
2. Run in the FOREGROUND: `timeout 590 python3 scripts/delivery/branch_gate.py --base-ref origin/LOOK439-port-addmachine-firstrun --no-publish`. With that base its e2e selection covers all 4 changed specs (flows-machines, runners-images-doctor, runners-table-layout, ux-caret). If it still selects fewer, add `--full`. Never --e2e-only (that one wants to publish). The auth_test race: rerun the gate once if only that test fails.
3. Push normally (no --no-verify). Edit PR #1075 body: status READY, plus "Changed tests (D693)" with the 3 tests: test, decision, old -> new.

PHASE 2 (same run, do not stop between): the LOOK439 branch now equals integration + the fix, so merge `origin/LOOK439-port-addmachine-firstrun` (NOT integration) into LOOK428-port-pool-settings, LOOK432-port-netscan, LOOK441-port-turnon, one by one, resolving conflicts exactly as your 10:43 run did (and the LOOK441 rules in your first prompt). For each: gate in the FOREGROUND with `--base-ref origin/<that task branch>` and `--no-publish`, push, set its PR body status READY or NOT READY with the reason. The orchestrator joins all four into LOOK437-integration with join.py.

Report: one line per branch: head sha, gate result, pushed yes/no.
