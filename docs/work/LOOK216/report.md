# LOOK216 report: Machines, Runners and Jobs tabs

Branch LOOK216-machines-jobs-tabs, draft PR #900 to LOOK145-prototype-review.

## Done
- Step 0: setup (Node 24.23.0, gitleaks 8.30.1 sha ok, golangci-lint 2.15.0 go1.27.4, hooksPath, pnpm install). Draft PR #900 open.
- Item 3 (no selected-row fill): shared Table (packages/ui). Removed the reverse-video focus/focus-within fill, the
  ticked-row `data-selected` fill and attribute, the dead `tr[data-active]` rules, and the terminal palette copies.
  Row keeps: open (aria-expanded bar) and found (search tint). Keyboard focus: focus ring (`:focus-visible` outline,
  `--ds-color-focus`), so a mouse click paints nothing. Radar split-list `tr:focus-within` tint removed.
  `current`/`onSelect` props kept: SearchTable in the console (JobsHome) uses them to drive its side panel; no
  prototype table passes them.

## Tests
- `pnpm --filter @crsp/ui test`: 4 failures, all pre-existing on the base (TableExpand x2, SearchTable x2; same on
  origin/LOOK145-prototype-review without my change). Updated parts.test and Pane.test for the new row rule.

## Left
- Machines tabs, Runners tabs, Jobs tabs, docs, checks.
