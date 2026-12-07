# LOOK219 report

Branch `LOOK219-mobile-lists-menu`, draft PR to `LOOK145-prototype-review`. Review prototype only (D328). Base: `LOOK218-images-github-settings` at ad1945ba (its report: all Status boxes checked).

## Status
- [x] Step zero: setup, branch from LOOK218 (READY)
- [x] 1 Folded rows: one phone card layout in shared Table
- [x] 2 Phone menu in shared Shell + inner-page tab row
- [x] 4 Repository detail tabs
- [x] 4b Add runners from Runners page (one AddRunners)
- [x] 4c NameField (D356)
- [x] 4d action-bar scan green
- [x] 4e D350 Doctor suggestions line, D357 remove Hosted fallback
- [x] 4f D358 PickerSheet for TimePicker
- [x] 5 Design-system docs, words
- [x] Checks, screenshots

## Plan (launched 17:40 UTC)
Four agents by file ownership, each on its own branch, joined here:
- A `LOOK219-table`: item 1 (shared Table/Rows folded rows, page column lines)
- B `LOOK219-menu`: item 2 (shared Shell phone menu, inner-page tab row)
- C `LOOK219-setup`: 4d for setup6/setup8, 4 repository tabs, 4b Add runners, 4c NameField
- D `LOOK219-picker`: 4d for research/runs7/screens/ui6, 4e D350/D357, 4f PickerSheet

## Joined (18:12 UTC)
All four branches merged; conflicts only in append-only docs (CHANGES, content.md) and generated review-visuals (rebuilt). Controls.tsx: picker branch made it LF, menu branch kept CRLF; 3-way merged on normalised text (LF).

### 1 Folded rows (shared Table)
`Column.line` 1|2|3 + `Column.end`; `foldPlan(columns)` is the one place for defaults. `fold="lines"` at phone = one flex card: line 1 mark + name + key number at the end; line 2 muted facts joined by ' · ' (each fact nowrap + ellipsis, no mid-word break); line 3 long text and buttons; action last. Page column lines set in reporting11 (Jobs/Runs), elements9 (Repositories, now `fold="lines"`), services217 (Images). Desktop 1300 cell boxes unchanged.
Also fixed 4 red ui tests already red on the base (HScroll box was always a tab stop/region match): HScroll is a keyboard stop only while it scrolls.

### 2 Phone menu (shared Shell)
`PhoneMenu` on shared Dialog `size="menu"`: every area a disclosure with its pages, current open and marked, two taps to any page, Commands and version in the sheet; aria-expanded, focus in/trap/back, Escape. Page tab row under the Menu button (`Tabs scroll`, faded edge). Radar frame (owner's layout) and prototype AreaMenu use it; old Radar phone toggle removed. 29 destinations checked at 360/393.

### 4 / 4b / 4c (setup6, packages/ui NameField)
Repository page: tabs Overview, runs-on, Rules (one form, one Save), Runners, Advice (count), `?tab=`, problem mark. Add runners: primary in Runners page bar + empty state, route `/pool/runners/add`, machine picker first (free slots first); one `AddRunners` (machine page keeps its pane). NameField part (`packages/ui` NameField, names.ts, nameWords.ts; components.md 120) in Add a machine and AddRunners.

### 4d / 4e / 4f
Action-bar scan green (setup6, setup8, research, runs7, screens, ui6), no known-list entries. Doctor suggestions line (D350). Hosted fallback removed incl. per-repo check in checks.ts (D357). `PickerSheet` (UX-112) used by NumberField and new TimeSheet; TimePicker opens it at phone width (D358).

### Checks on the joined head
- prototype + ui typecheck: pass
- `@crsp/ui` vitest: 132 files, 1390 tests pass
- `scripts/design` vitest: 240 pass (action-bar green)
- docs_check --strict (CI pin db9a623): 0/0
- Headless 360/393/1300 on /jobs, /jobs/history, /runs, /runs/history, /pool/repositories, repository page each tab, /pool/machines, /pool/runners, /pool/runners/add, /doctor, /analytics, /pool/shared/images, /pool/shared/github, /settings: 0 console errors, 0 document or table sideways scroll, 0 overlapping cells in any row. Max phone row 100-148 px (148 = Repositories row with a problem note and two buttons).

### Known limits (for review)
- Runs: the title and `workflow #n` are one link, so line 1 can wrap to 2-3 lines at 393 px; a separate line-3 title needs a column split that would change desktop.
- A line-2 fact that wraps to a new line starts with ' · ' (cosmetic).
- Tables without `fold="lines"` keep the label/value stack (unlabelled facts would be ambiguous).
- Phone breakpoints differ: PickerSheet 40rem, PhoneMenu 699px.
- Rail menu layouts (Gates, Mission, Pulse) keep their own phone toggle; owner layout Radar uses the new menu.
- SelectField (native select) unchanged; no custom many-option list picker existed to move to PickerSheet.
- Machine default name: the demo has no agent-reported computer name; SSH host label, 'This PC' gives 'Studio Mac', else `<system>-<n>`.
- Added runners do not show in the Runners table (as before).
- No e2e spec files.

Screenshots: docs/work/LOOK219/*.png (jobs-393, runs-393, menu-393, jobs-1300, time-sheet-393, repo-*, add-runners-*, add-machine-*, runners-*).
