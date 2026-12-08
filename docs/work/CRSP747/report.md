# CRSP747 report: port Settings (RELEASE-130)

Status: started 2026-12-08. Setup done (Node 24, gitleaks, golangci-lint, dev-standards pin 7f582c8). Branch `CRSP747-port-settings` from `origin/CRSP744-integration`.

## Plan
1. Settings page: four panes (Appearance and sign-in, Updates, Notices and history, Advanced) with in-place SettingRow (replaces the console's list plus one-page-per-setting).
2. Audit log: shared Table + FilterBar (From chips, Who, search).
3. Updates address (/settings/updates) scrolls to the Updates pane.
4. States page (prototype /states, Examples): see owner question below.
5. Old modules removed once mounted; oldPaths.test.ts green.

## Done
- Setup, reading prototype settings215/states209 and console screens/settings.

## Open
- Everything above.
