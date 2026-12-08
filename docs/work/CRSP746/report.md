# CRSP746 report: port Analytics (RELEASE-130), NOT READY

Branch `CRSP746-port-analytics`, from `origin/CRSP744-integration`. Setup done (Node 24, gitleaks 8.30.1, docs scripts, `pnpm install`). No port code written yet.

## What was measured
- Prototype source: `apps/ci-run-prototype/src/analytics215.tsx` (1166 lines: landing, Suggestions, one suggestion, Savings, Compare, Charts, Run elsewhere; Failures is `Failures7Screen`) and `analyticsdata.ts` (438 lines).
- Prototype data is seeded random simulation (`rand(seedOf(...))`, `useSim`, a store with applied/hidden state). None of it is an API shape. Every number needs a real source or an honest empty state.
- Prototype routes: /analytics, /analytics/suggestions, /analytics/suggestions/:id, /savings, /compare, /charts, /elsewhere, /failures. Nav item has a second row of pages (Overview, Suggestions, Savings, Compare, Charts, Run elsewhere, Run failures). The console's `shell/areas/analytics.ts` has no sub-pages today.
- Console today: `screens/analytics` (about 3.7k lines incl. tests) plus `screens/insights`, `screens/savings`, `screens/jobs/ChartsMachines.tsx`. Routes also include tests, guardrails, insights, finding/:id which the prototype has no routes for (they sit in the prototype landing's "More" fold).
- API handlers present: compare, insights, jobstats, savings. None for suggestions with applied/hidden state, run-elsewhere, or failure causes.
- Shared UI: every part the prototype imports exists by name in `packages/ui`, but `packages/ui` has diverged from the review build in 316 files (about +20k/-7k lines: FilterBar, Pane, Card, FactGrid, Lifecycle, new Icon/NameField/PickerSheet, layouts). A faithful port at the Radar/Terminal/Bulletin layouts depends on that ui, which Doctor (CRSP745) and Settings (CRSP747) also need. Moving it per-area in three parallel branches would conflict.

## Not done (all of it)
Pages ported: none. Parity list: not started. Screenshots: none. Checks: not run (nothing changed).

## Owner questions
1. Packages/ui sync: should one agent first bring `packages/ui` to the review build's state (shared by all three areas), then the three ports start? Three parallel ui moves will collide.
2. Suggestions (apply, hide, show, applied/hidden state, 7-day hide) have no API. Add a suggestions endpoint with state (Go tests), or show the read-only list with an honest empty state?
3. Run elsewhere and the failure-cause split (code, flaky, runner, cancelled) have no endpoint. Same choice.
4. Console routes tests, guardrails, insights, finding/:id are not in the prototype. Keep, redirect to the new fold, or remove?
