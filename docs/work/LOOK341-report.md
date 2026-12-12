# LOOK341 report (A1 layout and frame parts, Release LOOK340)

Status: work pushed; see the final message for the verdict.

## Ported (snapshot vs packages/ui/src/components)
- layout.tsx: Cluster `fixed`, `ActionSlot reserve`, `TopLiveMark` (D508; PageHeader's own `live` kept, the real code is newer: LOOK258 HeaderLive).
- FilterBar.tsx: `kind: 'toggle'`, `group`, `visibleCount`; prop `dedupeCount` (opt-in, see deviations). Real code kept its session-storage open memory and `openKey` (newer than the snapshot).
- Controls.tsx (Chip): `toggle` prop and `data-toggle` mark (small additive change outside my list; the toggle needs it).
- Pane.tsx: `plain`. SettingRow.tsx: no "Same as default" (LOOK330).
- New: ViewFrame.tsx (`fullScreen`), SideFrame.tsx, InfoPanel.tsx.
- Identical to the snapshot already, no change: ExpandAll, HeaderParts, Button, ActionBar (LOOK333 idle status), Fields.
- FrameExtras: real file is a superset of the snapshot (it dropped `headerFacts`, added HeaderLive); nothing to port.
- CSS inside the LOOK341 markers: fixed cluster, action slot, pane plain, chip toggle mark, filter-bar count (old block deleted from its place: `.ds-filter-bar__count`), info panel, view frame, side frame.

## Deviations
- `visibleCount` is exported but applied only with `dedupeCount`: applying it by default hid counts on Analytics screens and broke 3 existing tests (nothing visible may change in Release A).
- Snapshot `--ds-size-caption` written as `--ds-size-1` (same value) because parts-live-css.test.ts requires digit size tokens in the tail of components.css.
- Not ported (not mine): chip wrap CSS (LOOK276), `.ds-pane-columns[data-align]`, `.ds-chips__label`, theme pane rules, `.ds-header__live` top-bar CSS.
- Visible change, ordered by the task: SettingRow no longer says "Same as default" (Setup > Pool configuration, Images profiles); two console tests updated to the new behaviour.
- `.ds-view-frame__crt` has no CSS in the snapshot components.css either (the overlay lives in the layout CSS).

## API gaps
None found: the parts take data only.
