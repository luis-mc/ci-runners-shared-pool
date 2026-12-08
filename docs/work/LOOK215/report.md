# LOOK215 report: Analytics and Settings in the shared parts

Status: READY for owner review (prototype). Branch LOOK215-analytics-settings, draft PR #899 to LOOK145-prototype-review.

## Settings (owner feedback 07 Dec, items 1-4)
- `/settings` is only four SettingRow sections in `CardGrid columns={2}`: Appearance and sign-in (Look, Stay signed in, Users, Viewers, Sign-in address), Updates (installed and available version, Update window, Update channel; pane action Update now), Notices and history (Notices, Keep job history, Log retention, last change; pane action Audit log), Advanced (Network ports, Backups, CLI tokens end after, Metrics address, Tray links; actions Back up now, Export config).
- No fact panel on top; no section named "You". 1300 px: 2 x 2, equal widths (626 px), equal heights per row (421/421, 438/438). 360/393 px: stacked.
- Each row changes in place (choices and switches save at once, typed values ~0.7 s after the last key when valid) and writes the audit log; Default and "Use the default" beside it.
- Moved out, one place each: memory/CPU (Setup > Machines defaults and machine page, already there), public repositories, job timeout, queue order, pool name + Rename (Setup > Pool configuration, new "Pool" pane of SettingRows), GitHub App (Setup > Shared services > GitHub App, own page `/settings/shared/github`), Cloud overflow (unchanged, Shared services > Cloud). Old `/settings/cpu|memory|public|...` addresses redirect there.
- `/settings/updates` (top-bar version link) opens Settings at the Updates pane. `/settings/audit`: shared Table (row Details shows the code) with shared FilterBar (search, From chips, Who).
- `packages/ui` SettingRow gains `locked` (viewer reason). CHANGES + content.md entries in design-system next-version.

## Analytics
- `/analytics`: lead names saved minutes and money; StatGrid Could save, Saved, Pass rate, Pool busy; Suggestions pane (top 3 open, one action each: Apply / Add a machine / Details; tone needs; folds to one ok line when none); Slower, Waiting why, Runner or code in CardGrid 3; More (folded): label waits table, Tests, Guardrails, Run failures, Queue link.
- Second-row tabs: Overview, Suggestions, Savings, Compare, Charts, Run elsewhere, Run failures.
- Every page: shared FilterBar with Range first (one store value). Suggestions: status chips + Table with row detail FactGrid. Suggestion page: FactGrid + Apply/Hide as pane actions, Steps folded. Savings: StatGrid + Table, view chips repo/machine. Compare: repo filter, FactGrid, Table. Charts: shared TrendChart x5 + Heatmap in CardGrid 2, Export in the FilterBar. Run elsewhere: Table with cost, reason chips, row action Move to the pool (busy, then moved, audit) / Keep on the pool (Cloud). No load bars (D327).
- Data moved to `analyticsdata.ts`; `analytics6.tsx`, `settings6.tsx` and the dead LOOK121 Analytics/Settings in `pages5.tsx` removed (one implementation each).

## Checks
- `tsc --noEmit` green, `vite build` green. The prototype has no lint or test script.
- `pnpm --filter @crsp/ui test`: 1341 passed, 4 failed in Table/SearchTable tests (TableExpand, SearchTable); this branch does not touch those parts (only SettingRow changed).
- docs_index build + docs_check --strict: 0 errors 0 warnings.
- Rendered with Playwright (no own harness in the prototype) at 360, 393, 1300 px, 54 renders: /analytics (normal, `?show=analytics-empty`, `?show=viewer`), suggestions, one suggestion, savings by machine, compare, charts, elsewhere, /settings (normal, viewer, `?show=update`), /settings/updates, audit (People, All), Pool configuration, GitHub App, /settings/cpu redirect; plus layouts classic, bulletin, mission, plain, prompt at 1300 for Analytics, Settings, Audit. No console error, no horizontal scroll anywhere.
- Interaction: Stay signed in 12 -> 24 saves, shows Use the default, audit line written; Update now busy -> v0.1.72 installed, audit line; Turn the cache on -> Applying -> suggestion leaves the open list.
- Second-implementation grep: one SettingsScreen, AuditScreen, Analytics screen set, UpdateWindowField, GithubPanel; PoolSummary removed.

## Left
- No `MoreSection` component exists anywhere; the folded shared Pane ("More") stands in for it. Owner: name it a shared part if wanted.
- Pool-wide memory/CPU defaults stay on Setup > Machines (where LOOK203 put them), not moved to Pool configuration.
- A TrendBars sparkline does not draw inside a Table cell, so Slower shows Change and Median, not a trend; Compare shows the trend in its FactGrid.
- e2e specs: none added.

## CI (checks job)
- Red on every head of PR #899, including the start commit 9c1df46 (base LOOK145-prototype-review plus one markdown file): `scripts/design/action-bar.test.ts` lists primaries outside the ActionBar in research.tsx, runs7.tsx, screens.tsx, setup6.tsx, setup8.tsx, ui6.tsx (base code, not this task).
- This branch added one (settings215 Update now as primary); fixed in the next commit, the button is now default and the Updates pane tone marks the need.
- Draft PR comment (not posted, owner rule: comments stay drafts): docs/work/LOOK215/pr-comment-draft.md
- Second `checks` failure (dev-standards job, 4007adc3): docs_check G1, decisions.md stale. Cause: local docs tool 7f582c8 vs CI-pinned dev-standards db9a623. Rebuilt with db9a623 in 771763cb; docs_check --strict 0/0.
- Third: DS4 (next-version review-visuals stale; local check skips it on task branches, CI on the merge ref does not). Rebuilt with pinned design_system.py visuals next-version.

## Blocked (2026-12-08 21:38 UTC)
- Base branch LOOK145-prototype-review was deleted from origin; PR #899 now reports a merge conflict. Its last base commit b8a3c283 is not in main (72 ahead, 238 behind).
- Not resolved here: retargeting #899 (to main or a new prototype branch) is an owner decision. Head stays 397416fb plus this note.
