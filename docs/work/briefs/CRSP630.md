```delivery
task: CRSP630 Turn-on Review: judge each repository as if the pool were on, so pool runners count
branch: CRSP630-review-as-on off origin/main, draft PR into main
eta: 00:05 UTC (setup 10, code 20, tests 15, checks 15)
```
STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the draft PR before the work.

Bug (owner screens 22:58, /setup/pool/change?to=on&repo=..., step 2 Review): for 5 repositories being turned on, every Linux need shows "Missing a runner ... Add one on GameRoomPC" although the pool has Linux runners (gameroompc-pool-1, -2) that serve luis-mc/moobable. Cause: apps/controller/cmd/crsp/needs_pool.go forRepo(): a runner of scope "pool" counts only when r.PoolOn; the Review matches the repos BEFORE they are turned on, so no pool runner counts.
Fix: the turn-on Review (and any "what the pool will do" preview) matches with the repository treated as PoolOn=true (and with the variables crsp will set, if the matcher reads them), so the rows say what will be true after Apply. Do not change the live repo page result for a repo that is really off: there keep the truth but word it as "Turn the pool on for this repository; then <runners> take these jobs" instead of "Missing a runner / Add this runner". Find every caller of NeedsPool / the needs match used by the change wizard (apps/controller/internal/repos, api handlers for /setup/pool/change) and pass the preview flag.
Then check the other rows still say the truth: labels a workflow names that no runner carries (e.g. pool-main) stay "runners exist, but none carries X" with the Switch to crsp runners step; a Windows need with no Windows runner stays Missing a runner.
Tests: Go table tests: repo off + pool-scope Linux runner -> preview Ready, live page "turn the pool on" wording; repository-scope runner of another repo still not counted; Windows need without Windows runner still missing. Feature spec (github-integration / repositories) + docs_fold.py change note. Checks: go vet/test touched pkgs, console typecheck/lint/vitest if touched, docs_check.py --strict, pre-push hook. Never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution; repo is public.
Final message: READY or NOT READY, head sha, PR number, the callers changed, tests run.
