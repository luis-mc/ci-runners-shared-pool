# LOOK249 report (G5 of LOOK243: e2e specs settle)

Status: IN PROGRESS. Branch LOOK249-e2e-specs-settle from origin/main 5ebc6284. Release RELEASE-137.

Scope: OPT-8, OPT-24, OPT-30, OPT-31 in `e2e/tests/web-console/*.ts` (not a11y.spec.ts, ux-action-bar.spec.ts, ux-routes.spec.ts) and `apps/controller-console/src/screens/help/Help.test.tsx`.

Owner decisions: D448 every check stays on every run; D454 Help e2e removal only with an identical unit assertion; networkidle stays where the quiet window is the evidence.

## Steps
1. [ ] baseline measure
2. [ ] OPT-8
3. [ ] OPT-24
4. [ ] OPT-30
5. [ ] OPT-31
6. [ ] after measure, 3 full runs, coverage lists
