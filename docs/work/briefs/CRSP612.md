```delivery
task: CRSP612+CRSP613 Audit: one audit row per Doctor fix (D201) and a live 'audit row added' event instead of the 5 s refresh (D204)
branch: CRSP612-audit-live off origin/CRSP605-integration
eta: 01:30 UTC
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the DRAFT PR before the work (base: CRSP605-integration). Keep docs/work/<TASK>-report.md on the branch current.
Rules: repo is PUBLIC (no security detail beyond what the code needs); never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Feature spec update + `docs_fold.py note` change note for behaviour changes. Checks for what you touch: go vet/test, console typecheck/lint/vitest, e2e for touched flows if cheap, docs_check.py --strict, pre-push hook. UI work: AGENTS.md design-system checklist, CORE-1..7, shared parts only, no app CSS, words in content.
Final message: READY or NOT READY, head sha, PR number, what changed, tests run.
CRSP612: the Doctor fix engine (CRSP608 on CRSP605-integration) writes one audit row per fix; suppress the machine service's extra row for the same fix; test.
CRSP613: add an 'audit row added' event to the live event stream (contract in packages/contract/openapi.yaml + codegen, backend publish on insert, Audit log page subscribes and drops the 5 s refresh). Test backend publish and the page update.
