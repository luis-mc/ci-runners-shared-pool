```delivery
task: CRSP604 (port T7, RELEASE-106)
branch: CRSP604-port-analytics-range
eta: 20:15 UTC (setup 15 min, range 40 min, trends + causes 60 min, tests 20 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main LOOK119-ci-run-prototype && git show origin/CRSP590-work-notes:docs/work/agent-common.md && git show origin/CRSP590-work-notes:docs/work/port-common.md` and follow both (toolchain, gitleaks, golangci-lint, hooks). Base: origin/main. Push your branch and open a DRAFT PR into main before the work, then push after each step.

Analytics data for the port (owner D167, D177, D186). One shared Days parameter (1, 7, 14, 30, 90; default 14) in openapi.yaml used by every analytics endpoint (insights/waits, pool-sizing, tests, jobs/stats, compare, savings, guardrails, queue analysis); keep old values working only if a test needs it, else switch. New GET /insights/trends?days= : per repository median job duration now vs the previous equal period, change %, flaky count, and 32 points for the trend bars. New GET /insights/failure-causes?days= : counts of failures by cause (code, flaky, runner, cancelled) with a simple documented classifier (runner = runner lost/offline/timeout to start; flaky = failed then passed on rerun same sha; cancelled; else code). 90 days needs job history retention >= 90: when history is shorter, return what exists plus covered_days so the UI can say why. Regenerate; Go tests for your packages; spec note on the ci-run-insights feature. No UI. Keep your openapi section self-contained (CRSP602 adds others).
