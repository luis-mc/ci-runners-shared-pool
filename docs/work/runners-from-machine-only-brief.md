# Brief: runners are made only from the machine's Runners tab (port from prototype)

Owner decisions, 21 Dec 2026 (answers to the runner-creation questions):
- Remove the separate "Add runners" section from the console machine page (Runners tab). Keep only "Runners crsp suggests" (counts and sizes, "Make these runners") and the list of runners made.
- Setup > Runners list page: no "Add runners" button. Empty state points to Machines ("Runners are made on a machine. Open a machine."). `/pool/runners/add` and old links redirect to the machine's Runners tab (as the prototype `AddRunnersRedirect` does).
- Labels: automatic only. crsp sets them from system, kind and size; no label picker at creation. Labels change later on the runner's own page.
- Ships as its own task, first in Wave 2, then rides the next release.

Reference (prototype, review build, branch review-1207): `screens/runners/MachineRunners.tsx`, `runnermodel/RunnerProposal.tsx`, `runners/AddRunnersRedirect.tsx`, words in `runnermodel/words.ts`.
Compare: prototype http://127.0.0.1:5291/pool/machines/rpi5?tab=runners; console http://127.0.0.1:8460/pool/machines/m_4kopy6tubtsmn2nv?tab=runners.

Also port from the prototype suggestion panel (found in the compare):
- Over-share warning ("Over your share by 1 CPU and 2 GB: some jobs will wait") and the note "At most N ... using X of Y CPUs".
- "No changes: Nothing has changed since the runners were made." state.
- "Linux is not offered: Docker is not installed. Install Docker / See Components" and the Windows-on-ARM line.
- "Use crsp's suggestion" reset.
- Words: the suggestion intro and the `Make these runners` flow as in the prototype; any new word goes in `content`.

Scope: delete the Add form, its wizard steps, routes and words; update or delete every test the change touches (find them: e2e, ux-routes, LC-*); no `.gitleaksignore` edits. Docs: update the feature spec and add a change note (docs_fold.py note), or say `Docs: none, <reason>`.

Acceptance: side-by-side screens (prototype vs console) at 1300 and 393 px for machine Runners tab, Setup > Runners (empty and with runners) and the old `/pool/runners/add` address; diff list empty or each gap owner-approved. Design checklist from AGENTS.md in the PR body.
