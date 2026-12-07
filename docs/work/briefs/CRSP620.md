```delivery
task: CRSP620 Image profiles Go/Node/Python say 'Adds no layers': check whether they are empty and fix
branch: CRSP620-image-profiles off origin/main
eta: 01:00 UTC
```
STEP ZERO: `git fetch origin CRSP590-work-notes CRSP605-integration main && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the DRAFT PR before the work (base: main). Keep docs/work/<TASK>-report.md on the branch current.
Rules: repo is PUBLIC (no security detail beyond what the code needs); never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push. Feature spec update + `docs_fold.py note` change note for behaviour changes. Checks for what you touch: go vet/test, console typecheck/lint/vitest, e2e for touched flows if cheap, docs_check.py --strict, pre-push hook. UI work: AGENTS.md design-system checklist, CORE-1..7, shared parts only, no app CSS, words in content.
Final message: READY or NOT READY, head sha, PR number, what changed, tests run.
On the live repo page the image profiles Go, Node and Python show 'Adds no layers'. Find whether the profiles are really empty (data) or the words are wrong (display). Fix the real cause: each profile adds its toolchain layer(s), detected automatically per owner rule (images out of the box, no click). Tests for profile -> layers and the words.
