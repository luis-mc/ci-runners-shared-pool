# LOOK171 report (port plan P23: Doctor, Fix it first)

Status: started. Branch LOOK171-doctor-fix off origin/main.

## Plan
1. fixClient.ts: fix words, POST/GET /doctor/fixes client, Fix all in sequence (Q-D11).
2. FixIt.tsx (row), ManualFold.tsx, DoctorChecks.tsx, Doctor.tsx rewrite on the shared ProblemRow, InlineConfirm, ManualSteps.
3. Tests, docs (spec, note, content.md, CHANGES).
4. e2e specs in one last commit.

## Owner answers followed
Q-D1 ask first, Q-D2 Steps no button (needs controller change, not mine), Q-D3 drop flaky row, Q-D4 build send_test_webhook (P10), Q-D7 keep the 7 areas until LOOK151, Q-D8 shared Ask card, Q-D11 one by one.
