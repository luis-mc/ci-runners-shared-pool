# LOOK483 report: one exact action per Issues and Doctor row

Work branch LOOK483-issues-actions, draft PR #1105 to main (base c5909a941, v0.1.111).

## Steps
1. Design system next-version: UX-126, Row action words, CHANGES C-LOOK483-1. Done.
2. Console: `doctor/rowAction.ts` (the one decision), `Problem.open`, `ProblemTable.placePress`, Runners Issues (Run checks again, Open <runner>), MachineIssues (own page checks again). Done.
3. Tests: ProblemRows.test.tsx updated (2 cases, D693), rowAction.test.ts, RowActions.test.tsx, e2e issues-actions.spec.ts, `rowActionWords` guard accepts Open {name}. Done.
4. Docs: doctor, runners, web-console specs, 3 change notes, docs_check 0/0. Done.
5. Gate: PASS on b9ecbc8c1 (lint, typecheck, unit-ts, unit-go, e2e, guards). First unit-ts run failed on RunnerProposal.test.tsx (timeout under load; passes alone twice and on the rerun). Done.

## Screens (prototype vs console)
Doctor To fix, Runners Issues, Machines Issues, Repositories Issues: same rule as the prototype (one exact action; Open <name>, Finish setup, Resume, Remove). The console had no prototype snapshot of the rule itself (the snapshot predates it), so the rule is implemented from the owner text.

## Open
- The controller still sends list-page `fix.link` values in many checks; the console ignores them for the button. Owner may want the Go checks to send exact targets.
- Pushes needed the gate first (pre-push hook), so the first push came after the work, not before.

Status: READY (gate PASS on b9ecbc8c1)
