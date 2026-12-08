# CRSP747 report: port Settings (RELEASE-131)

Status: run 2 in progress (08 Dec). Plan: (1) States page decision, (2) headless screenshots 360/393/1300 of every ported page, (3) side-by-side parity with the prototype at 1300 and 393 px, fix gaps, (4) Radar/Terminal/Bulletin check, (5) e2e specs.patch, (6) checks.

## Done
- packages/ui: `PickerSheet`, `TimeSheet`, `TimeOfDayPicker` (two-column time picker, sheet at phone width) moved from the prototype with tests; `TimePicker` phone-sheet branch; `SettingRow` gets `locked` (additive) with a test.
- /settings: four panes (Appearance and sign-in, Updates, Notices and history, Advanced) in the shared CardGrid. In-place rows saved at once through the real API: Stay signed in, Update window (+ From/Until pickers), Keep job history, Log retention, Backups kept, Backup time. Updates facts, Update now (opens the Review step), Back up now, Audit log button, Last change fact, viewer note and locked reason.
- Page-sized settings stay one row away (`/settings/<key>` pages kept).
- /settings/audit: shared Table + FilterBar (search, From chips, Who), Details fold, Export, Load more, live refresh.
- Docs: content.md words, CHANGES C30, components.md 133 and 138, web-console spec and change note. Tests: controller-console 174 files green, packages/ui 126 files green, scripts/design 13 files green, typecheck and lint green, docs_check 0/0.

## Not done / differences from the prototype (parity list)
1. States page (`/states`, "Examples"): not ported. It links to demo-clock examples of the review build; the console has no demo clock and must not show mock data. Owner question 1.
2. Rows Look, Users, Viewers, Notices, Sign-in address, Network ports, Metrics, CLI tokens are rows that open their page, not edited in place: the API needs lists, channels, restarts or confirmations, not one value. Owner question 2.
3. Prototype Backups choice (Daily keep 7 / keep 30 / Off): the API has keep days (any number) and a time, and no Off. Console shows the real values and defaults (history 90, logs 14, backup 14 days at 03:00; the prototype demo shows 30 and 7).
4. Prototype moves Memory, CPU, Public repositories, Job timeout, Queue order, Name and Cloud overflow to Setup. Setup in the console does not hold them yet (not in my area), so they stay as rows in Advanced; `/settings/<key>` is not redirected. Owner question 3.
5. Agent installers, Webhooks, GitHub App key, Budgets, Tray links, Config export are console features absent from the prototype Settings; kept as rows.
6. Updates page: `/settings/updates` still opens the Updates page (check, fleet, remove), not a scroll to the pane.
7. Not done: headless screenshots at 360, 393, 1300 px, side-by-side parity at 1300 and 393 px, e2e specs.patch (no e2e written), Radar/Terminal/Bulletin check.
8. Shared parts touched: SettingRow gets `locked`; TimePicker gets the prototype's phone branch (behaviour at phone width of the old picker changes: one button opening the sheet). Orchestrator: another area that also moves PickerSheet or TimeSheet will conflict.
