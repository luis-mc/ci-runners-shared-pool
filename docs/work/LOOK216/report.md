# LOOK216 report: Machines, Runners and Jobs tabs

Branch LOOK216-machines-jobs-tabs, draft PR #900 to LOOK145-prototype-review.

## Done (owner feedback 07 Dec, items 1-5)
1. **Setup > Machines** (MachinesScreen, pool11.tsx): shared `Tabs` via `PageTabs` (pagetabs.tsx, wraps the shared
   Tabs, reads the tab from the address). Tabs: List `/pool/machines` (default: FilterBar + All machines + Add a
   machine), Default settings `/pool/machines/defaults`, Issues N `/pool/machines/issues` (problem tone above 0).
   Links: no link in the prototype pointed at the defaults or issues of this page (Doctor "Where" opens the machine
   page; CRSP overview opens /pool/machines). None changed; the new addresses are ready for them.
2. **Stat cards removed** from Machines and Runners (Jobs had none). The page lead is the one summary
   ("5 machines, all taking jobs, 2 setup issues."), plus the Live line.
3. **No selected-row fill** in the shared Table (packages/ui): reverse-video focus/focus-within fill, ticked-row
   `data-selected` fill + attribute, dead `tr[data-active]` rules and all terminal-palette copies removed. A row keeps:
   open (aria-expanded start bar), found (search tint). Keyboard focus = focus ring (`:focus-visible`,
   `--ds-color-focus`); a mouse click paints nothing (checked: Default settings row bg stays transparent after a click
   into its select). Radar split-list `tr:focus-within` tint removed. Grep: no prototype CSS sets a row selection
   style. `current`/`onSelect` props kept: the console's SearchTable (JobsHome) drives its side panel with them; no
   prototype table passes them. NOTE: packages/ui is shared, so console tables lose the fill too.
4. **Jobs** (reporting11.tsx): one `JobsScreen` with tabs Live `/jobs`, History `/jobs/history`, Issues N
   `/jobs/issues`. Old addresses unchanged (they are now the tab addresses), so no redirect needed. Live/History
   segmented switch replaced by the tabs (Runs and Repositories keep theirs). Issues applies: it holds **Stuck jobs**
   (waiting with a wait reason other than free_slot: no runner with the labels, machine draining, memory) and
   **Failed in the last hour** (failed + timed out), plus a link to History filtered to failed. Why: these are the
   jobs that need the owner; a free_slot wait is the normal queue. Lead leads with stuck jobs.
5. **Setup > Runners**: tabs List `/pool/runners` and Issues N `/pool/runners/issues` (runner-owned problems; the
   demo always has at least one). No Default settings tab: runners have no defaults of their own.
- Shared `Tabs` gains `tone: 'problem'` (✕ sign + problem colour; not colour alone, UX-58).
- New words in words.ts `TAB_WORDS` and content.md "List page tabs words, LOOK216"; design-system next-version
  components.md 3/15/41 + CHANGES; change note features/web-console LOOK216.

## Checks
- Prototype typecheck + build green; `pnpm -r typecheck` 0 errors; @crsp/ui lint green.
- `@crsp/ui` tests: 1342 pass, 4 fail, all 4 pre-existing on origin/LOOK145-prototype-review (TableExpand x2,
  SearchTable x2), unrelated.
- Playwright (dev server): 8 routes x 360/393/1300 px x 4 sim moments (empty t=255, normal t=40, many t=520,
  problem t=690) = 96 renders: right tab selected, no stat cards, no sideways scroll, no data-selected, no console
  errors. Other layouts (classic, bulletin, sheet, prompt) render /jobs/issues. Viewer role: the prototype has none,
  not checked. Zero-issue state: the demo always has issues; the plain tab is covered by a unit test.
- docs_check --strict 0/0.

## Merge notes
- pool11.tsx and main.tsx are LF (LOOK214/215 already moved them from CRLF to LF); links.tsx and Controls.tsx stay
  CRLF. Join with `-X ignore-cr-at-eol` if a conflict shows on line endings. pool11 edits are inside MachinesScreen,
  RunnersScreen and the imports (StatGrid/StatTile import removed).

## Left
- Owner eye check: the tab row reads as one frame with its siblings; Jobs > Issues at 360 px folds the job rows as
  the Live list does (pre-existing column fold).

## CI (draft comment, not posted: repo rule keeps comments as files)
`checks` is red on every head of PR #900, from the first one (6c09c17, start note only: base + one docs/work file).
Failing test: `scripts/design/action-bar.test.ts` "no new primary outside the action bar": 8 entries, all in
prototype files this branch does not touch (analytics6, research, runs7, screens, setup6, setup8, ui6). So the red is
inherited from LOOK145-prototype-review, not from LOOK216. Fix belongs on the base (move those primaries into
ActionBar, or the owner decides on the list); I did not add entries to the known list (rule).
- Own CI fix: 88afea15 failed docs_check G1 (decisions.md stale): generated docs were built with dev-standards
  7f582c8 (2.32.1, from the common notes); CI pins db9a623 (2.38.0). Rebuilt with db9a623; docs_check --strict 0/0.
