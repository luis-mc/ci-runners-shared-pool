# CRSP747 report: port Settings (RELEASE-131)

Status: READY (run 2, 08 Dec). Every page in scope is ported or answered; each remaining difference below is an owner question or a shared-part change for the orchestrator.

## Pages ported
- `/settings`: four panes (Appearance and sign-in, Updates, Notices and history, Advanced) in the shared CardGrid, rows in the prototype's order, one row per setting.
- `/settings/:key`: a prototype key (`signin`, `viewers`, `address`, `notify`, `backup`, `tokens`, `tray`) opens Settings at its section, as the prototype does; a console key keeps its own page (they hold more than one value).
- `/settings/audit`: shared Table + FilterBar (search, From chips with counts, Who), Details fold, Export, Load more, live refresh.
- `/settings/updates`: kept as the console's Updates page (see owner question 4).
- States page (`/states`): not a console page. The prototype itself puts it in the Review app bar as "Examples", outside the crsp menu, and it opens demo-clock records (owner question 1).

## Run 2 changes
- Settings rows: in the prototype's order. Removed the duplicated "Change" rows for settings already changed in place (Stay signed in, Update window, Keep job history, Log retention). Backups is one row (keep days and the At time, default `Daily 03:00, keep 14`). Export config sits beside Back up now. Pane counts now count the rows. Console settings that the prototype's list does not hold go in one `More settings` fold under Advanced: Updates and the service, Backups history, Webhooks, GitHub App key, Budgets, Memory, CPU, Public repositories, Job timeout, Queue order and Cloud overflow.
- The line `Pool values live in Setup: Pool configuration, Machines > Default settings, Agent installers and GitHub App.` under the lead (shared Text + TextLink).
- Stay signed in: the controller's default pair (12 h idle, 7 days at most) showed "Another length". It now reads as the default 12 hours, and "Use the default" restores that pair.
- Bug fix, API: the Audit log's All chip sent no `kind`, and the API then keeps people only, so All showed only people. `GET /api/v1/audit` now takes `kind=all` (contract, Go handler, generated code, Go test). The All chip shows its count.
- e2e fixtures: `review-fixtures.ts` answers `/api/v1/auth/cli/tokens` and `/api/v1/timer-settings`. Without them every Settings page logged two 404s.
- Parity table (`scripts/design/parity/presets.ts`): the prototype redirects `/settings/memory` and `/settings/timeout` to Setup, so the pairs now use `signin` and `logs`. Added `/settings/updates`. The table test was updated to match.
- Docs: content.md words, CHANGES C31, web-console and observability change notes, observability spec R5.27a (`kind=all`).

## Checks (run 2)
- controller-console unit tests: 174 files, 1768 tests green. packages/ui: 126 files, 1279 tests green.
- scripts/design: 250 tests green. `dom-layout-example.spec.ts` fails to load under vitest on this branch and on the base `CRSP744-integration`, so that failure is not from this branch.
- `pnpm -r typecheck` and `pnpm -r lint` green. `go test -race ./internal/api/` green.
- `docs_check --strict`: 0 errors, 0 warnings.
- Headless pages: /settings, /settings/audit, /settings/updates, /settings/signin, /settings/look and /settings/memory, in Radar, Terminal and Bulletin at 360, 393 and 1300 px (54 shots). None scrolls sideways and none logs a console error of its own. The only error left is `404 /api/v1/doctor/runs`: the Doctor area's shell fetch, which the e2e fixtures do not answer.
- Side-by-side parity: `scripts/design/parity` run with PARITY_PAGES `^settings` for Radar (every preset), Terminal and Bulletin at 1300 and 393 px gives 90 pairs, all `ok`. The default-preset pairs are in `shots/` (prototype left, console right).
- e2e: I built the binary and ran the 13 Settings-related specs locally, both on this branch and on the base `CRSP744-integration`. The base already fails 36 tests; they use old `/setup/...` addresses, which are not in my area. This branch broke 3 more tests, and all 3 are fixed in `specs.patch`:
  - `exports-stop.spec.ts`: the Audit log is now a table.
  - `update-window-time.spec.ts`: at phone width the time picker is now the prototype's button that opens the sheet.
  - New `settings-prototype.spec.ts`: 5 tests.
  After the fixes, all of them pass locally. Spec files are not committed; `git apply docs/work/CRSP747/specs.patch` adds them.

## Parity difference list (prototype vs console, same preset, 1300 and 393 px)
1. Look, Users, Viewers, Sign-in address, Notices, Network ports, CLI tokens, Metrics, Tray links are rows that open their page (`Change ›`), not a select, text box or switch in place. The API holds them as lists, channels or restarts, not as one value each. Viewers is part of the Users page. **Owner question 2.**
2. Backups: the prototype has a choice (Daily keep 7 / keep 30 / Off). The API has keep days (any number) and a time, and no Off, so the console shows a number box. **Owner question 2.**
3. The `More settings` fold under Advanced is not in the prototype. It holds console settings that the prototype moved to Setup (Memory, CPU, Public repositories, Job timeout, Queue order, Cloud overflow) or does not list. Setup in the console does not hold them yet, and Setup is not my area. The link `Machines > Default settings` opens `/pool/machines` because the console has no Default settings tab. **Owner question 3.**
4. `/settings/updates`: the prototype opens Settings at the Updates pane. The console keeps its Updates page, because restart, import installers and remove crsp have no other place. **Owner question 4.**
5. Audit log sort marks: the prototype's headers show `↕`. That comes from the prototype's newer `packages/ui` Table (TableSort; the prototype branch's packages/ui differs in 313 files), which is a shared part all areas use. **Orchestrator: shared-part port.**
6. The data differs (version 1.4.0 vs v0.1.71, "Today 08:02:10" vs a dated time, the number of audit rows). These are fixture values, not page differences.
7. The frame differs (header status line, crumb, footer keys). This is the console shell, not in my area.

## Owner questions
1. The States page (prototype Review app "Examples") shows demo-clock examples. Is it meant to stay a review aid outside the console? My assumption: yes, and it is not ported.
2. The settings that are page rows (list 1 and 2 above): should they get in-place controls? That needs an API field per value (for example a viewers list, `metrics_enabled`, `tray_links_enabled`, `cli_token_days`, backups Off).
3. When Setup gets Machines > Default settings and the Pool values, should the `More settings` rows move there and their `/settings/<key>` addresses redirect, as in the prototype?
4. The Updates page (check, restart, import installers, remove crsp): where should it live once `/settings/updates` opens the Updates pane?

## Shared parts touched
- packages/ui: `PickerSheet`, `TimeSheet` and `TimeOfDayPicker` are new. `SettingRow.locked` is a new prop. `TimePicker` gets the prototype's phone branch, so at phone width every TimePicker in the console is now one button that opens the sheet (run 1). Orchestrator: another area that moves PickerSheet or TimeSheet will conflict.
- API: `GET /api/v1/audit` takes `kind=all`.
