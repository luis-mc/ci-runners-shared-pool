Takes only the Audit log page and the phone time picker from the Settings port CRSP747 (owner D416). Not taken: the /settings rework, panes, in-place rows, Updates pane.

- `/settings/audit`: shared Table + FilterBar (search, From chips, Who), Details fold, Export, Load more, live refresh.
- API `GET /audit?kind=all` (contract, generated Go and TS, handler, Go test) for the All chip.
- packages/ui: `TimeOfDayPicker` (+ test, css, export) and the `SettingRow` `locked` test. `PickerSheet`, `TimeSheet`, the TimePicker phone-sheet branch and `SettingRow.locked` were already in CRSP753 and are identical: one copy kept.
- Docs: content.md Audit log words, CHANGES C34, observability R5.27a, web-console Audit log row, change notes.

## Design system checklist
- [x] Core UX Principles checked: CORE-1, CORE-5.
- [x] Design-system version: next-version; sections `components`, `content` (UX-38, UX-112).
- [ ] Wizard: not a wizard, n/a.
- [x] Shared parts used: Table, FilterBar, Section, ExportButton, PickerSheet, TimeSheet, TimeOfDayPicker.
- [x] No hand-made button, bar, table, tab row, empty box or scroll box; no stylesheet or `style=` in the page.
- [ ] Enforcement kit (DOM layout at 360, 393, 1300 px) not run here; left to CI.
- [x] New words are in `content.md`.
- [x] Change went into `next-version` first, with CHANGES C34.

Human checks still open: the 360/393/1300 px look against the prototype.
