# LOOK169 report (port P19: Re-run and Stop dialogs)

Status: built, tested locally, draft PR open.

- Built: `apps/controller-console/src/screens/runs/{runActions.ts,RerunDialog.tsx,StopDialog.tsx}` and `runActions.test.tsx` (11 tests). Components are exported only; P20 and P21 place them.
- Calls: `POST /api/v1/runs/{runId}/rerun` (scope failed|all|job, job_id, debug), `/cancel`, `/force-cancel`. 409 `needs_permission` shows GrantGuide for `actions_write`.
- Q-R2 and Q-R4: recommendation followed (owner answers in questions.md: Q-R4 "Keep the text"; Q-R2 recommendation).
- Docs: content.md "Run action words", CHANGES entry, web-console spec bullet, change note; docs_check --strict 0/0.
- Not done: parity pairs (no page places the dialogs until P20/P21; the dialogs open on runfail and runlive once placed). E2E specs: none changed.
