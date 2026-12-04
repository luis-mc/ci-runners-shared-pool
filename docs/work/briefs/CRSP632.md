```delivery
task: CRSP632 crsp GitHub App always asks Actions write (owner D218); cancel-now works; Doctor checks it
branch: CRSP632-actions-write off origin/main, draft PR into main
eta: 00:30 UTC (setup 10, code 30, tests 20, checks 15)
```
STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Push the branch and open the draft PR before the work.
Owner decision D218: the crsp GitHub App asks for Actions: write for every install (not optional on first use). Today it has actions: read (apps/controller/internal/github/rest_more.go and the App manifest / permission list used when creating or updating the App). Work:
1. App manifest and required permission list: actions write. Existing installs: the console shows a plain "accept the new permission" step with the link GitHub gives (Settings / Doctor), never a silent failure.
2. Doctor check: missing Actions write is a finding with that one action.
3. POST /api/v1/runs/{runId}/timer/cancel-now calls GitHub run cancel: check what it does today without write; make it say plainly when the permission is missing; with it, it works. If RELEASE-107 (CRSP605-integration) already added an optional actions:write grant flow for Re-run/Cancel (CRSP606-610), read it (`git show origin/CRSP605-integration:...`) and make it required instead of optional, without conflicting: if the code only exists on CRSP605-integration, branch off origin/CRSP605-integration instead and say so.
Tests: Go tests for manifest permissions, doctor finding, cancel-now missing-permission path. Feature spec github-integration + docs_fold.py change note. Checks: go vet/test touched, console checks if touched, docs_check.py --strict, pre-push hook. Repo public: no security detail beyond what the code needs. Never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution.
Final message: READY or NOT READY, head sha, PR number, base branch used, tests.
