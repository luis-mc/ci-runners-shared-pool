# LOOK128 report (port T3, RELEASE-106): parity harness

Branch LOOK128-port-parity-harness off origin/main, draft PR #754.

## Built
- `scripts/design/parity/dump-proto-data.mjs`: dumps the prototype's deterministic data (SETTING_DEFS, INITIAL_AUDIT, Doctor problems per preset, seeded Analytics series per range, fleet, scenario) to `e2e/tests/web-console/proto-data-r2.json`. Deterministic (two runs are byte equal).
- `e2e/tests/web-console/proto-data-r2.{json,ts}`: maps the dump to the console API shapes (machines at the preset clock, doctor findings, audit, jobs stats, insights findings, pool settings).
- `scripts/design/parity/presets.ts`: table page x preset x layout x width x range (288 Radar, 72 Terminal, 72 Bulletin, 16 smoke); `scripts/design/parity-presets.test.ts` (vitest, 8 tests).
- `scripts/design/parity/run.ts` + `parity.run.ts` + `playwright.config.ts`: runner; `report.mjs` + `diff-list.template.md`: side-by-side page and difference list.
- `.github/workflows/parity.yml`: workflow_dispatch only; pinned prototype d39fc0e8 in a worktree.
- `e2e/tests/web-console/parity.spec.ts`: text in the PR body only (no spec file may be committed from a sandbox).

## Checks
- vitest design project: parity-presets 8/8.
- Local run, Doctor, prototype only, Radar all 7 presets x 2 widths: 14/14 shots.
- Local run, Terminal, console side too: doctor/setup-sizes/help-words at 1300 and 393; setup-sizes reported missing.
