# LOOK371k report: LOOK357-port-config (RELEASE-166)

NOT READY for merge: one failing test that no recorded decision explains (it does not come from the merge).

- Merged origin/LOOK361-look-compact (carries LOOK371-integration). github-integration spec: last_verified 2026-12-15, both sides' content; CHANGES.md union; generated docs rebuilt with the pinned docs index.
- No page or tab that LOOK357 removed came back: no Shared services tab, no /pool/shared address in code.
- Deleted tests: repository-github-tabs.spec.ts, 16 tests of the GitHub App's own tab row and `?tab=` addresses (D597: the tab has no tab row of its own). See the PR body.
- The ~12 failures the brief expected (jobs-doctor, flows-machines, registry, design-layout, pool-name, setup-cloud, terminal-palettes) pass: LOOK357's head already carried the updated tests.

## Failing, unexplained (not changed)


1. `e2e/tests/web-console/ux-routes.spec.ts:143` `/pool/configuration/github (data)`, dark and light, 360 and 393 px: `[tableHead] th:Use organization runners wraps onto 3 lines`. The header comes from `screens/repositories/OrgPools.tsx`, drawn on the GitHub App tab. It fails on LOOK357-port-config alone (before this merge), so it is a LOOK357 layout fault, not a decision. Fix: a shorter or wrapping-safe header, or the table's column width.
Fixed on LOOK361-look-compact by a3050af3 (update-window-time radios on one edge); carried here by the merge.
