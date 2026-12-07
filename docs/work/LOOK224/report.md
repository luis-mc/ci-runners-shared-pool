# LOOK224 report: phone menu as a bottom tab bar (D367)

Branch `LOOK224-bottom-tab-bar` from `LOOK219-mobile-lists-menu`, draft PR #910 to `LOOK145-prototype-review`.

## What changed
- `PhoneMenu` (the ONE shared phone menu in `packages/ui/src/components/Shell.tsx`, used by the prototype's area menu and the Radar frame) is now a bottom tab bar under 700 px: fixed to the foot, safe-area padded, always visible; five slots CRSP, Pool, Setup, Doctor, More; icon over a short label; each slot >= 44 px; the open area `aria-current="page"` (primary, bold, top bar); More `aria-current="true"` while the page is Analytics, Settings or Help.
- More opens the shared `PickerSheet` (bottom sheet; `onDone` now optional, so a sheet of links has no Done): Analytics, Settings, Help, then Commands and the app version.
- The "Menu: Pool" button and the full-height list sheet are gone (`Dialog size="menu"` and its CSS removed). The open area's pages stay the scrolling tab row at the top of the page.
- `--ds-tabbar-space`: body bottom padding, so the last row clears the bar; action bar (both docks), key-hint bar and bottom panels (details, search-table side, terminal help) sit above it; dialogs and toasts are above it by z-index.
- New shared `Icon` (`packages/ui/src/components/Icon.tsx`, the icon set of component 33): home, pool, setup, doctor, analytics, more, dot. `NavItem.icon`.
- Prototype: `AREAS` carry icons; the phone menu gets Commands and the version link; `MENU_WORDS` words `more`/`title` = More.
- Desktop (1300) unchanged: the bar is only drawn by `PhoneMenu`, which is only used under 700 px.
- Docs: next-version components.md 2, 33, 37; ux-rules.md UX-68 note; content.md "Phone tab bar words, LOOK224"; CHANGES entry; review visuals regenerated.

## Checks
- `packages/ui`: typecheck OK; vitest 132 files, 1392 tests passed (Shell.test.tsx PhoneMenu rewritten for the bar; radar frame.test.tsx phone case updated).
- Prototype typecheck OK.
- `scripts/design`: 12 files, 240 tests passed.
- docs_check --strict (CI-pinned dev-standards db9a623): 0 errors, 0 warnings.
- Headless (Chromium) at 360, 393, 1300 on 20 routes reachable from the menu (every area and every inner page): no console errors; bar visible at the foot at 360/393, none at 1300; slots >= 44 px; one slot marked; no content and no action bar under the bar after scrolling to the end.
- One pre-existing finding, not from this change: `/analytics/failures` scrolls sideways at 360 (83 px) and 393 (61 px). The same numbers on `origin/LOOK219-mobile-lists-menu` without this change. Not in Shell navigation; left for the table/filter owners.

## Screenshots (docs/work/LOOK224/)
360/393: runs, pool-machines (top and bottom), analytics-savings, doctor, settings, more-sheet; 1300-runs.

## Routes to review
`/runs`, `/pool/machines`, `/doctor`, `/analytics/savings` (More marked), `/settings`, More sheet, at 360/393; any route at 1300.
