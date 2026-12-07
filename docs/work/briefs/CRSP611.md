```delivery
task: CRSP611 Queue order: Oldest first and Fair share honoured by the scheduler (owner D199: make all 3 work)
branch: CRSP611-queue-orders off origin/CRSP605-integration
eta: 01:30 UTC
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the DRAFT PR before the work (base: CRSP605-integration). Keep docs/work/<TASK>-report.md on the branch current.
Rules: repo is PUBLIC (no security detail beyond what the code needs); never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Feature spec update + `docs_fold.py note` change note for behaviour changes. Checks for what you touch: go vet/test, console typecheck/lint/vitest, e2e for touched flows if cheap, docs_check.py --strict, pre-push hook. UI work: AGENTS.md design-system checklist, CORE-1..7, shared parts only, no app CSS, words in content.
Final message: READY or NOT READY, head sha, PR number, what changed, tests run.
Today only Shortest first is read by the scheduler (CRSP610 added it on CRSP605-integration). Make the Settings > Queue order choice (Oldest first, Shortest first, Fair share) drive the real start order, after the fixed rules (repository priority, ready PRs and default branch). Read the scheduler and CRSP610 first. Table tests per order with ties; Help text must match (Help is in CRSP625; if the order words change, update helpContent too).
