```delivery
task: CRSP615 Apply the updated luismc plugin project config (docs 2.38.2, delivery 1.80.3, project-setup 1.26.1) (D212, D225)
branch: CRSP615-integration off origin/main
eta: 01:00 UTC
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the DRAFT PR before the work (base: main). Keep docs/work/<TASK>-report.md on the branch current.
Rules: repo is PUBLIC (no security detail beyond what the code needs); never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Feature spec update + `docs_fold.py note` change note for behaviour changes. Checks for what you touch: go vet/test, console typecheck/lint/vitest, e2e for touched flows if cheap, docs_check.py --strict, pre-push hook. UI work: AGENTS.md design-system checklist, CORE-1..7, shared parts only, no app CSS, words in content.
Final message: READY or NOT READY, head sha, PR number, what changed, tests run.
Apply what the new plugin versions add to the project config, never overwriting hand-written files: CI workflow pin, settings, rules, docs scaffolding. Read the plugins' asset/scripts in the dev-standards repo (luis-mc/dev-standards) at the pinned versions to know what changed. Rebuild generated docs with the pinned luismc-docs. Do not change .claude/settings.local.json or any permission. Keep the PR draft; the orchestrator marks it ready after RELEASE-107 merges.
