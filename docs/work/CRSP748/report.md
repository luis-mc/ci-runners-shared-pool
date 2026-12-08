# CRSP748 report (in progress)

Setup done (Node 24, Go 1.27.4, gitleaks, docs pin db9a623). Binary built. CRSP742 specs.patch applied (not committed).

| Failure | Cause | Fix |
|---|---|---|
| pool-setup-row-links | spec used old link name `octo/app`; today's row link is `app`, Fix is a button | spec: focus the row, Enter (the shell's Enter-on-row opens its link); Fix button |
| repository-job-database (2) | rule is in the page's More section (CRSP734) | spec opens More first |

Open: runners-images-doctor, runners-table-layout, ux-queue-rows, ux-caret, ux-keyboard, ux-term-help.
