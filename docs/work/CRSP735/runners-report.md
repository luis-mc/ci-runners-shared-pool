# CRSP735 WP-C2 runners (items 3 and 4)

Built
- `/pool/runners`: `screens/runners/Runners.tsx` `RunnersList` in the prototype look (title and lead, four tiles with no load bar (D327), shared FilterBar with the console filters system, isolation, kind, size plus machine and state, one Table `fold="lines"` with the row presses Pause, Resume, Remove, Register again, Start, Clean up now, Replace, Delete registration, the tick boxes and the bar with bulk Pause, Resume, Remove and the one primary Add runners (to `/pool/runners/add`). Machine counts moved to the More section. `crsp/setup/runners/RunnersPage.tsx` is a thin wrapper.
- `/pool/runners/:id`: `crsp/setup/runners/RunnerPage.tsx` on `RunnerDetail` (`runners/RunnerPage.tsx`, new compose hook): head facts, notes that need the person (Clean up now, Register again, Start), Now, Last 10 jobs (common `jobColumns` + `JobDetail` -> `JobStepsTimeline`), Setup (facts + SettingRow for Keep downloaded dependencies, persistent only), Recommendations (hidden when none), More = console parts (actions, listener gate, dependency cache, Clear now). `usePageCrumbs`.
- `useRecommendations` seam wired (GET /api/v1/insights/recommendations, filtered by runner or machine id, links through `consoleAddress`). New shared part `crsp/common/runnerParts.tsx` (`Recommendations`, usable by the machine page).
- Removed `runners/RunnerFilters.tsx` (replaced by the shared bar). Words: `crsp/setup/runners/words.ts`, content.md section and CHANGES C17.

Tests
- Runners.test.tsx (50) and Kinds.test.tsx runner-page tests moved to `/pool/...` addresses; the CRSP712 pause/resume/remove tests and Register again are kept. New `crsp/setup/runners/RunnerPage.test.tsx` (3). crsp518-parts runner test updated. Lint and typecheck clean for my files.

Left or not mine
- Type hover texts of the old list are gone (the shared Table shows `title` only in `oneLine` mode); the full words are in the runner page facts.
- Stale tests that I do not own and that still use old addresses: Kinds.test.tsx "Repositories: runner kind" (5, repository page, `/setup/repositories/...`), Runners.test.tsx "Add runners" tests still expect `/setup/pool/machines/m2` (wizard owner), crsp518-parts machine tests (machines agent).
- Filters start from the address (`?machine=`) but live in page state, because the router setter of `useQueryFilters` does not clear several filters in one press.
