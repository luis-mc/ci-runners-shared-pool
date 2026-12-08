# CRSP753 report: shared UI package synced with the review build (D393, RELEASE-131)

Status: NOT READY, blocked on an owner decision. Branch `CRSP753-ui-sync` from `origin/CRSP744-integration` (bafccc44). Review build `origin/LOOK145-review-1207` at 1c6f539b.

## Steps
- [x] Setup (Node 24.23.0, pnpm 10.34.5, gitleaks 8.30.1, golangci-lint 2.15.0, docs scripts db9a623).
- [x] Generated docs were stale on CRSP744-integration; rebuilt and pushed (the pre-push hook refused the first push).
- [~] 1. `git checkout origin/LOOK145-review-1207 -- packages/ui` done and committed locally (316 files, +20602/-7064; lockfile unchanged). NOT pushed: the pre-push gate runs the console typecheck and lint, and the console no longer builds (below). The gate cannot be bypassed.
- [ ] 2. Console builds: blocked, see "Why blocked".
- [ ] 3. Local e2e slices: not reached.
- [ ] 4. Docs: not reached.

## Why blocked
The review build forked from the console at RELEASE-101 (merge base 3f750d9d). Since then the console made 31 commits to `packages/ui` (RELEASE-118 design system v5 port, CRSP724, CRSP737, CRSP738, CRSP740, CRSP742) and the review build 49. Taking the whole package from the review build undoes the console's 31 in `packages/ui`: 174 files the console removed come back, 50 files the console added are deleted.

After the sync, `apps/controller-console` typecheck gives 75 errors in 35 files (lint 86). Most are parts that no longer exist anywhere in the review build, with no renamed replacement (checked by name across `packages/ui/src`):

`@crsp/ui/visuals` (VISUALS, Visual* types: Now, Jobs live, Runs live, Overview radar visuals), PaneColumns, Freshness, RowList/RowItem, ProblemRow, MeterRow, FoldedChecks, ManualSteps/ManualOs/OsId, InlineConfirm/ConfirmWords, JobList/JobRowData, LogStep/LogKind/LogStepState, RangeControl/RangeOption, StatusRow/StatusRows, TrendRow, HelpFlow, ChipsMulti, ProgressList, FACT_UNKNOWN; in `@crsp/ui/lifecycle`: NIGHT_FROM, NIGHT_UNTIL, updateChoiceOf, UpdateChoice. Changed APIs: UpdatesCard (no night window, no `policy.*` words), JobLog (`loaded`), FactGrid (`unknownOn`), SearchBox (`autoFocus`), Link (`external`).

The brief allows only fixing a page to a part's new API and forbids editing a synced part; design-system rules forbid hand-made UI in a page. For a part that is gone there is no API to fix to, so each of these pages would lose its feature (for example the radar visuals on Now, the update night window in Settings, the manual fix steps in Doctor). Affected files include the port agents' screens: doctor (FixIt, ManualFold, DoctorChecks), analytics (AnalyticsHome, AnalyticsLayout, Charts, Compare, Savings, GuardrailsPane, range), settings (UpdatesLifecycle, settingRows, SettingsList).

## Options for the owner
1. Three-way merge instead of overwrite: `git merge-tree` of CRSP744-integration and LOOK145-review-1207 conflicts in 22 `packages/ui` files only (components.css, Card, Controls, DocsLayout, FactGrid, FilterBar, JobLog, MoreSection, RowTimeline, SettingRow, Table, TrendBars, Viz.types, Waterfall, index.ts, radar Frame and setup.css, 5 tests). Keeps both sides' work; conflicting hunks resolved toward the review build. Port agents' copies of those 22 files might then differ from the branch bytes.
2. Overwrite as briefed and accept that the pages above drop the features whose parts are gone (a product regression on Now, Jobs, Runs, Overview, Doctor, Analytics, Settings, Help, Images, Machine, Repositories).
3. Bring the review build up to the console first (merge CRSP744-integration into LOOK145-review-1207 on the review side), then overwrite.

## Dependency pins
`packages/ui/package.json` on the review build pins older versions than the console and `apps/web` (react-router-dom 7.18.5 vs 7.18.7; vitest 5.1.0, @types/react 19.3.0, @vitejs/plugin-react 6.3.0, user-event 14.6.12). Two react-router-dom copies would give the package and the app different router contexts. The local sync commit kept the console's pins and took the review build's `exports`.
