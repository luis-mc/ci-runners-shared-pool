# CRSP641 (from CRSP637 plan)

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Then read your section "### CRSP641" and section 1 (root causes) of `git show origin/CRSP590-work-notes:docs/work/plans/CRSP637-plan.md`, and the issue log `docs/work/turn-on-test/log.md` on the same branch. Do exactly that section.

Branch: `CRSP641-turn-on-truth` off `origin/main`, then `git merge --no-edit origin/CRSP630-review-as-on origin/CRSP629-layer-getting-ready` (these are not merged yet; they ride the same release, so the plan's "AFTER ... merges" is met this way). Push first, open a DRAFT PR into `main`, report in the PR body (never docs/work on the branch).
Orchestrator decisions for this night: CRSP640 bases on CRSP605-integration (plan Q2); CRSP638 corrects the #771 literal pool-main assert with the reason in the PR body (plan Q5). Route rename (T-1), T-18, T-21 are out of scope.
Never weaken a test; touch only your files (+ your own section of content.md/CHANGES.md). Repo PUBLIC; never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution; never force-push.
Final message: READY or NOT READY, head sha, PR number, what changed, tests.
