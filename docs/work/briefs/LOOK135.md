```delivery
task: LOOK135+LOOK136 Shared date part with Today/Yesterday times everywhere (D202); Settings Update window and Stay signed in as one choice each, like the prototype (D200)
branch: LOOK135-dates-settings off origin/CRSP605-integration
eta: 01:45 UTC
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the DRAFT PR before the work (base: CRSP605-integration). Keep docs/work/<TASK>-report.md on the branch current.
Rules: repo is PUBLIC (no security detail beyond what the code needs); never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Feature spec update + `docs_fold.py note` change note for behaviour changes. Checks for what you touch: go vet/test, console typecheck/lint/vitest, e2e for touched flows if cheap, docs_check.py --strict, pre-push hook. UI work: AGENTS.md design-system checklist, CORE-1..7, shared parts only, no app CSS, words in content.
Final message: READY or NOT READY, head sha, PR number, what changed, tests run.
LOOK135: one shared date/time part in packages/ui that says 'Today 14:05', 'Yesterday 09:10', else the date; use it on every page that shows a time (audit sentences UX-18 too). Prototype reference: origin/LOOK119-ci-run-prototype apps/ci-run-prototype/src.
LOOK136: Settings > Update window and Stay signed in become one single choice each, exactly like settings6.tsx in the prototype (small API change: contract + backend + console). Parity screenshots prototype vs console at 1300 and 393 px in the PR body.
