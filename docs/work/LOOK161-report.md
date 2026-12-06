# LOOK161 report (port plan P9: analytics data)

Branch LOOK161-analytics-data off origin/main (7f82ba24, P1 to P3 on main).

Built: os_arch wait split; getWorkflowFailures; getElsewhere; DayStat flaky, cpu_pct, mem_pct, jobs_forecast; JobStats forecast_next; GuardrailState breaks and breaks_by_week (mapping and the weekly count helper); TestInsight copies and files; state=hidden and unhideInsightFinding. stubs_p9.go removed.

Owner questions: Q-A7 (savings stay per week) and Q-A11 (prototype charts, per-day forecast built in the API): owner answered as recommended.

Outside the owned files (needs the owner or another task): see the PR body.
