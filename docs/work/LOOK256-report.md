# LOOK256 report

Task: finish OPT-9 for the web console tests (apps/controller-console, vitest project `web`), follow-up of LOOK250 (PR #956).
Branch LOOK256-web-isolate, based on origin/LOOK250-vitest-isolate. Release RELEASE-137.

## Plan
1. Baseline: test count and time with the shipped config.
2. Copy the ui setup approach into apps/controller-console/src/testing/setup.ts.
3. `isolate: false` for web.
4. Fix each race at its cause: ImageProfile, needsStep, PublicRepositories, analytics/Overview, analytics/range.
5. Prove: 10 plain runs, 5 shuffled runs, 1913 tests before and after.

## Status
- [ ] baseline
- [ ] setup + isolate:false
- [ ] race fixes
- [ ] proof runs
