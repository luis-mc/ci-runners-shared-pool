```delivery
task: CRSP614 Read the org self-hosted runner policy and runner-group access (owner D205)
branch: CRSP614-org-policy off origin/CRSP605-integration
eta: 01:30 UTC
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the DRAFT PR before the work (base: CRSP605-integration). Keep docs/work/<TASK>-report.md on the branch current.
Rules: repo is PUBLIC (no security detail beyond what the code needs); never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Feature spec update + `docs_fold.py note` change note for behaviour changes. Checks for what you touch: go vet/test, console typecheck/lint/vitest, e2e for touched flows if cheap, docs_check.py --strict, pre-push hook. UI work: AGENTS.md design-system checklist, CORE-1..7, shared parts only, no app CSS, words in content.
Final message: READY or NOT READY, head sha, PR number, what changed, tests run.
For an organization repository, read whether the org allows self-hosted runners for the repo and which runner groups it can use (existing App permissions first; add an optional permission only if a test proves it is needed, and an optional permission never shows as missing). Show the result on the repository page "Checked live" area and in the turn-on Review as a plain problem with one next action when the policy blocks crsp. Personal-account repos: not applicable, say nothing. Tests with fakes for allowed / blocked / group not granted.
