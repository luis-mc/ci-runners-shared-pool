# CRSP769 report: Audit log page and phone time picker (RELEASE-131)

Status: gate running (see PR). Base CRSP753-ui-sync, from CRSP747 (D416) only the Audit log and the phone time picker.

## Taken from CRSP747
- /settings/audit: AuditLog.tsx, AuditLog.test.tsx, auditWords.ts (shared Table + FilterBar, Details fold, Export, Load more, live refresh). `ConfigExportSettings` export kept (settingRows imports it).
- API `GET /audit?kind=all` (openapi, generated Go and TS, handler, Go test): the All chip needs it.
- packages/ui: TimeOfDayPicker (+test, time-of-day.css, index export, ui.css import), SettingRow `locked` test.
- Docs: content.md Audit log words, CHANGES C34, observability R5.27a, web-console Audit log row, change notes CRSP769 (written by hand: docs_fold.py is not on this machine).

## Already in CRSP753 (kept, identical to CRSP747, no second copy)
PickerSheet, PickerSheet test, TimeSheet, picker-sheet.css, TimePicker phone-sheet branch, SettingRow `locked`.

## Not taken
SettingsPage, panes, in-place rows, Updates pane, SettingsList, settingsWords, review-fixtures, parity presets, CRSP747 shots, e2e spec patch.

## Checks
- vitest controller-console src/screens/settings: 21 files, 205 tests green. packages/ui pickers + SettingRow: 61 green.
- go test -race ./internal/api/ green. pnpm -r typecheck and lint green (Node 24.23).
## Not done
- docs_check (luismc-docs scripts not present here).
- 360/393/1300 px visual check against the prototype: not run here.
