# CRSP767 report (RELEASE-131): console screens match the review build

Branch `CRSP767-screens-parity` from `origin/CRSP753-ui-sync`; draft PR to `CRSP744-integration`.

## Status
- 09:10 UTC: branch created, setup done (Node 24, gitleaks, pnpm install, docs scripts).
- 09:13 UTC: draft PR #927 to CRSP744-integration opened.
- 09:15 UTC: prototype running from origin/LOOK145-review-1207; three agents started by file ownership: A header + overview (items 1-3), B Machines + Pool configuration + Settings moves (items 4, 7), C Runners + Shared services (items 5, 6). Lead merges, writes docs, CHANGES, parity list.

## Steps
| # | Step | State |
|---|------|-------|
| 0 | Branch, report, draft PR #927 | done |
| 1 | Header row (item 1) and command line removed (item 2) | agent A running |
| 2 | CRSP overview panes (item 3) | agent A running |
| 3 | Machines List / Default settings / Issues (item 4) | agent B running |
| 4 | Runners List / Issues (item 5) | agent C running |
| 5 | Shared services, Image registry redirect (item 6) | agent C running |
| 6 | Pool configuration Pool pane, Settings redirects (item 7) | agent B running |
| 7 | Checks, parity shots, docs | todo |
