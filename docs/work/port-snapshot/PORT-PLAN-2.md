# Console port 2: prototype LOOK446–LOOK461 (owner 18 Dec 01:00, release LOOK464)

The snapshot here (snap/, design-system-next/, decisions-*.json up to D825, checks/look4xx-walk.mjs) is the prototype at commit 9b8efc3b8. Port only what changed since the last port (prototype c45da6ae0); see `git diff c45da6ae0 9b8efc3b8` in the prototype, or diff this snapshot against its parent commit fd18cc936.
PORT-RULES.md applies, with these overrides:
- Base: `git checkout -b <ID>-port origin/LOOK462-integration` (RELEASE-175 + its fixes). Gate: `branch_gate.py --base-ref origin/LOOK462-integration --no-publish --timeout-minutes 80`, in the foreground.
- D815 is lifted: First run is the redone checklist and guide bar (D812–D814) and is ported now by LOOK465.
- LOOK463 and D823–D825 are now in the snapshot (prototype commit b23e69a9b on review-1207, on top of 9b8efc3b8): LOOK470 ports them. Files changed since 9b8efc3b8: snap/ runnermodel/RunnerProposal.tsx, api.ts, words.ts, new capacity.ts, runners/MachineRunners.tsx, crsp/setup/machines/* (MachineAdvanced, MachineIssues, MachinePage, MachineShare, new MachineComponents), dependencies/GetReady.tsx, plan.ts, ui/components.css, demo/proto/ runnerModel.ts, runnerProposal.ts, runnerState.ts, backends.ts, new dependencies.ts; design-system-next CHANGES.md, content.md.
- Draft PR title: '<ID>: port 2 <title>'. Open it as soon as the branch is pushed.

Ownership (edit only your files; add new files freely; a shared file not listed: add, don't rewrite):

| Task | Prototype commits | Console files you own |
|---|---|---|
| LOOK465 First run | LOOK446, 447 (guide bar, checklist), 451, 452 | screens/setup/Setup.tsx, FirstRunConsents.tsx, firstRunWords.ts, SizePage.tsx; shell/Shell.tsx, shell/AreaTabs.tsx, new shell/FirstRunGuide.tsx; machines/AddMachine.tsx, joinWords.ts; backend for demo firstrun.ts/firstJob.ts behaviour |
| LOOK466 Resource tabs | LOOK453, 454, 455, 456, 457, 458, 459 | crsp/setup/machines/* (MachinePage, MachineAdvanced, MachineFound), crsp/setup/repositories/RepositoryTabs.tsx, repoWords.ts, crsp/setup/runners/RunnerPage.tsx, pool/machine/MachineFacts.tsx, machineView.ts, machines/MachineUptime.tsx, doctor/ElementProblems.tsx, packages/ui Pane.tsx, runners/kinds.ts, repositories/runnerKinds.ts, layerStep.tsx, help/topics.tsx, bulletin mapWords.ts |
| LOOK467 Pool config | LOOK447 (off place Note), 460 | crsp/setup/configuration/* (HostedPage, PoolServiceFrame, SizesPage, words.ts, new Job sizes tab), repositories/JobSizes.tsx, crsp/common/paths.ts, crsp/routes.tsx (add the routes other tasks ask for in their PR body, too) |
| LOOK468 Runner proposal | LOOK461 (D821, D822) | runnermodel/* (new RunnerProposal.tsx, api.ts, words.ts, PoolOnReview.tsx), runners/MachineRunners.tsx, Runners.tsx; the proposal endpoint in the contract + Go handler (demo runnerProposal.ts, runnerModel.ts show the behaviour) |
| LOOK469 First job run pages | LOOK448, 449 | jobs/* run and job pages, jobs/words.ts, insights/steps.ts; the run page keeps the Pool tab it came from lit (coordinate the tab state through a new file, not Shell.tsx; LOOK465 owns Shell.tsx) |

Every task: find the e2e, ux-routes, unit and Go tests your change reaches; update the ones a decision changed (D693, list them: test, decision, old -> new); compare console vs prototype screen by screen at 1300 and 393 px (the walk scripts in checks/ show the screens); list each screen as same/different.
Size: setup 15 + port 75 + parity 20 + full gate 50 min, about 2 h 40.
