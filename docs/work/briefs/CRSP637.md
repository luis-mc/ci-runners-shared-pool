# CRSP637: research + plan the turn-on UX fixes (Opus, plan only)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` (toolchain notes only; you write no product code).

Input: `git show origin/CRSP590-work-notes:docs/work/turn-on-test/log.md` (browser test of turning the pool on for 4 repos, issues T-1..T-29). Code: origin/main (console `apps/controller-console`, controller `apps/controller`). Design rules: `docs/design-system/` (highest v<N> + next-version), CORE-1..CORE-7.

Already owned elsewhere, do NOT plan again (just cite): T-8..T-11 -> CRSP635 (plan docs/work/plans/CRSP634-plan.md); Review "Missing a runner" before on + ubuntu-latest/Switch offer -> CRSP630 (PR #771); App Actions write grant -> CRSP632 (PR #774); layer "Getting ready" -> CRSP629 (PR #781); Windows "service already exists" -> CRSP628 (PR #784).

For every other T-issue: find the root cause in code (file:line), say whether it is a bug, a words issue or a UX-rule break (cite rule IDs), and give the fix. Pay most attention to: T-22 (failed runner counted as "Ready"), T-24 (switch PR "a permission is missing": which permission, grant button, Doctor pre-check), T-27 (false "Done, jobs run on the pool now"), T-26 (old pool label -> Add runner instead of Switch), T-19 (runner page banner vs Register again contradiction), T-20/T-21/T-28/T-29 (busy states, wrong ETA), repeated "Needs you" blocks, /setup/repos 404, Runners tile counts.

Group the fixes into implementation tasks by file ownership (disjoint files, each one Sonnet agent, at most 4 tasks), each with: name, files, tests (unit + e2e spec names, never weaken a spec), and a `delivery` block (task, branch `<TASK>-<slug>` off origin/main, eta breakdown). Number them CRSP638, CRSP639, CRSP640, CRSP641.

Output: write `docs/work/plans/CRSP637-plan.md` on branch CRSP590-work-notes (commit + push; rebase on reject, never force). Repo is PUBLIC: no security detail beyond what the fix needs. Final message: the task list (one line each) and anything that needs an owner decision.
