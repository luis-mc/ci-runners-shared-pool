```delivery
task: CRSP625 Help states the true queue order and how a repo picks crsp runners (RELEASE-107)
branch: CRSP605-integration (commit on top; another agent CRSP618 also pushes doctor fixes here)
eta: 23:25 UTC (setup 10 min, read code 10 min, edit 10 min, checks 10 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Work on origin/CRSP605-integration. Before every push: `git pull --rebase origin CRSP605-integration`; never force-push.

The Help page (apps/controller-console/src/screens/help/helpContent.ts, Help.tsx, useHelpData.ts) says two things that are not true. Read the real code first and make Help say what the code does, in plain words:
1. Queue order. Help says "The oldest job goes first" and "Oldest waiting job first, by default". Read the scheduler (apps/controller/internal/..., search for the order/priority/fair share/shortest_first code and the scheduling feature spec docs/features/scheduling/spec.md) and state the real order (expected: repository priority, then ready pull requests and the default branch, then fair share, then the longest wait; Shortest first when chosen). Name where it is changed only if that setting really changes it today.
2. How a repository picks crsp runners. Help shows a `runs-on: [...]` line to write. Read how crsp actually sets a repo up (search CRSP_RUNS_ON, repository variables, the runs-on change mode copy / pull request from CRSP607) and make Help describe the real way (the variables crsp writes and the line the workflow uses), keeping the pool's real labels as shown now (owner D206).
Also check the timeout line: it must come from the real timer settings (job and run timers), never a fixed number.
Update Help vitest/e2e assertions you change so each names the code fact it checks; never weaken a spec. docs_fold.py change note on the web-console feature.
Checks: console typecheck, lint, vitest for help, docs_check.py --strict, pre-push hook. Push CRSP605-integration. No PR.
Final message: READY or NOT READY, head sha, the old and new Help sentences, the code each fact comes from.
