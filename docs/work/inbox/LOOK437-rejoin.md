# LOOK437 rejoin: PHASE 3 (17 Dec 14:31) - one more branch

Thanks: 428/432/439/441 are joined into LOOK437-integration (now 6275859e). LOOK429 conflicts with it. The PC is over its CPU limit, so you do this one.

1. `git fetch origin LOOK437-integration LOOK429-port-repository-page && git checkout -B LOOK429-port-repository-page origin/LOOK429-port-repository-page && git merge origin/LOOK437-integration`.
2. Resolve (the orchestrator checked these):
   - apps/controller-console/src/screens/repositories/check.test.tsx: take the LOOK429 side (HEAD): the row expects NO 'Add this runner' button and the text /crsp places a runner for this job itself/. That matches check.tsx on integration (D781). Drop the integration side's href assertion.
   - docs/design-system/next-version/content.md and CHANGES.md: keep both sides (union, no duplicate rows).
   - docs/index.html: take the integration side, then rebuild with docs_index.py build; docs_check.py must show 0 errors.
3. Gate in the FOREGROUND: `timeout 590 python3 scripts/delivery/branch_gate.py --base-ref origin/LOOK429-port-repository-page --no-publish`. Rerun once if only the auth_test race fails.
4. Push normally. Set PR #1078's status line to READY (merged with LOOK437-integration, gate PASS on <sha>).
Report: head sha, gate result, pushed yes/no.
