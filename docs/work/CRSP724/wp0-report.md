# CRSP724 WP0 report

## Owner updates (read first)
- D326: the console default layout is Radar for new users (done: DEFAULT_LAYOUT_SLUG, theme-init.js, tests). Other layouts stay selectable.
- D327: load bars (CPU, Memory, Disk) only on the Setup > Machines list; never on Repositories, Runs, Jobs or Runners lists.
- CRSP728 APIs are ready on branch CRSP728-insight-apis (draft PR #889), joined after the WP0 marker: `GET /api/v1/repositories/activity` (getRepositoryActivity, RepositoryActivityList), `GET /api/v1/runs` with q/workflow/actor, `GET /api/v1/jobs/{jobId}/usage-facts` (getJobUsageFacts, JobUsageFacts; absent fact = hide the row). The seams in model/seams.ts name them; after the join only the seam bodies change. Do not merge that branch yourself.
- CRSP731 owns apps/controller link strings, serverLinks.ts and oldPaths.test.ts: leave them.
- Page files under crsp/{overview,pool,setup} are small stubs or interim wrappers of the old screens; the cloud agents own them.

Status: READY (contract ready; app-level typecheck, build, ui tests green. Old unit tests listed below are red on purpose until WP-D).

## What is in
1. packages/ui: RowTimeline, JobLog (lazy step lines: `onOpenStep`, step `loaded`/`loading`), FilterBar + useQueryFilters, ExpandAll/useFold, SettingRow(s), PercentMeter, RowDetail, MoreSection (136); merges: Status iconOnly, Table found/wrap, FactGrid dense, row-state CSS, type-scale tokens, radar/prompt Frame area-current; SelectField `compact`; TextLink `external`; ChipsMulti. Design system: components 129-136, tokens, content words, CHANGES C11 and C12 (docs/design-system/next-version).
2. apps/controller-console/src/screens/crsp/common (the contract): format, states, words, paths (no React), links, facts, runsTimeline, jobTimeline, jobLog, actions, views, marks, crumbs, StubPage, model/{types,map,seams,hooks}.
3. Shell: areas/{crsp,pool,setup}.ts, areaPages.ts, AreaTabs.tsx, pageCrumbs.tsx (`usePageCrumbs`, shell uses the page trail when set), new `placeOf` (CRSP, Pool, Setup, Checks, repo owner/name step, verb pages).
4. Routes: screens/crsp/routes.tsx (App.tsx places `{crspRoutes}`; poolRoutes/setupRoutes no longer placed). `/pool/shared/cloud` is in screens/settings/routes.tsx. No redirects; old addresses answer Not found.

## Checks run
pnpm typecheck, build, eslint on screens/crsp and shell: green. ui: typecheck, lint, full vitest green. Console vitest green: shell/place, shell/areaPages, crsp/common/states.
Red on purpose (they test old addresses; WP-D owns): shell/header.test, Shell.test, setupLinks.test, crsp518-parts.test and other tests that open /setup/... or /pool/now. No e2e touched.

## File ownership (disjoint)
- WP-A: crsp/overview/OverviewPage.tsx; crsp/pool/{repositories,runs,jobs}/*.
- WP-B: crsp/pool/run/RunPage.tsx, crsp/pool/job/JobPage.tsx (+ new files beside them); the checks route still uses screens/runs/ChecksPage.
- WP-C1: crsp/setup/{repositories,configuration}/*, crsp/setup/shared/SharedServicesPage.tsx.
- WP-C2: crsp/setup/{machines,runners}/*.
- WP-D: e2e, old unit tests, deleting old screens (screens/pool, screens/setup, screens/now, screens/runs except Rerun/Stop/Checks/runActions still imported, shell tests), docs.
- Common files: only fix-ups after this commit; renames noted here.
Setup pages are interim bodies that wrap the console's existing screens so routes work; replace them. Shared services subpages (github, images, registry) use the existing wizard pages.

## Notes for the next agents
- Seams (model/seams.ts) all return undefined: useRepoActivity, useRunTextFilters, useRunLogSearch, diskWrittenOf, loadAtStartOf, runnerPreparedOf, useRecommendations. Screens hide what is undefined.
- `usageOf` (jobTimeline) and `useRunsWithJobs` (model/hooks, one /jobs?run_id per run, capped 12) are the helpers for timelines of many runs.
- Runner pages are by runner id (`runnerPath(id)`). Run id in links is the run's page id.
- Times are seconds since 1970; `useNowSeconds()`.
- Log: `JobLogViewer` (common/jobLog) is lazy per step. Actions: `RunActions` (Cancel run, Force cancel, Re-run, See it on GitHub). Place the "More" section with `MoreSection` from @crsp/ui at the page end.
- Page trail: call `usePageCrumbs(runCrumbs(run))` etc.
- Pool configuration: only "Only my machines" works; the other modes disabled with WORDS.notBuilt.
- CRSP731 owns serverLinks/oldPaths; not touched.
