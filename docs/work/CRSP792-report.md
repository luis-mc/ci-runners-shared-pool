# CRSP792 report: layout topbars (RELEASE-140)

Status: fixes done, unit tests and the new e2e topbar check green locally; branch gate next.

Branch: CRSP792-layout-headers (from origin/main), draft PR #967 to main.

## Owner rules (09 Dec)
- A. Topbar names the product CRSP only; no visible "CI Runners Shared Pool".
- B. Version link, user, Commands: left-aligned, one row, version first; user and Commands same top/bottom (1 px).
- C. Logo not smaller than the original design's title.
- D. Nothing below or over the header rule at any width; on phones the row wraps as one group.

## Differences found (before: main at 1050 px; original: prototype LOOK145-review-1207)
| Layout | A long name visible | B order / placement | C original title | D | Layout character |
|---|---|---|---|---|---|
| Terminal | yes, 13.6 px | Commands first, far right, version stacked over user | 13.6 px | user box below version | none (plain text) |
| Bulletin | yes, in the sysop box | Commands left of user (row-reverse) | banner 14 px / 73 px tall | ok | strong (the reference) |
| Gate Board | yes, rail brand `▦ CI Runners Shared Pool` | version and user stacked in the rail foot, Commands wide at right | 13.6 px | ok | rail only, no logo |
| Mission Control | yes, rail brand `◈ ...` | own hand-made bar: Commands before login, far right | 13.6 px | ok | no logo |
| Neon | yes, small line with two dashes | Commands first, user pill lower than Commands | 13.6 px | user under row | tube colours only |
| Phosphor | yes, amber highlight bar | Commands first, far right, version over user | 13.6 px | user under row | no logo |
| Pixel | yes, offset below-right of a small pixel CRSP band | Commands first, far right, user box drops below the rule | 13.6 px + 48 px mark | user below rule | small separate band |
| Prompt | yes, 14 px with a bar | Commands first, far right | 14 px | ok | no logo |
| Radar | yes, `◎ ...` own top | Commands first, far right | 15 px | ok | no logo |
| Sheet | yes, 11 px | Commands first, far right, all tiny | 11 px | ok | no logo |

## What changed
- Shared `Header` (packages/ui Shell.tsx): the product span is the layout's logo (`FrameExtras.logo`, the word CRSP
  without one) with `role="img"` and the long name as its accessible name only; the controls group is the version,
  the user menu, then Commands. Base CSS (components.css) left-aligns the groups and gives the user and Commands one
  height; on a phone the row wraps under the logo as one group.
- Every layout passes its own logo and styles the row in its look:
  - Terminal: `❯ CRSP▊`, a prompt glyph, a 28 px bold name and a blinking block cursor over a thin rule.
  - Bulletin: the block banner is now the header's logo; the double-ruled sysop box holds only the row.
  - Gate Board: CRSP on four split-flap departure tiles; the header is the board strip over the column (rail keeps the menu).
  - Mission Control: a HUD patch: corner brackets, a pulsing status lamp and spaced CRSP; the rail keeps clock and lamps.
  - Neon: a lit pink-to-cyan CRSP sign with its two mounting clips; pills level.
  - Phosphor: an amber CRT `[CRSP_]` with glow, scanlines and a caret.
  - Pixel: the pixel CRSP (scale 5) with the idle bot on a cartridge label, under a HUD pip strip; the separate band is gone.
  - Prompt: CRSP as a 28 px powerline segment with an arrow tail and a block caret.
  - Radar: a sweeping radar scope beside spaced CRSP over faint range rings.
  - Sheet: CRSP as four cells, the last one selected with the fill handle, 22 px.
- Animations stop under prefers-reduced-motion. No new visible word (CRSP is already in content).

## Tests
- New e2e: `e2e/tests/web-console/topbar.spec.ts`: every layout at 360, 393, 1050, 1300 px (40 tests): every header
  item inside the header box; no visible long name; product aria-label; version < user < Commands; user and Commands
  top/bottom within 1 px; row starts left of the header middle at >= 1050 px; logo font >= original (Bulletin and Pixel
  also logo height >= the original drawn mark). 40/40 passed against the dev console.
- Spec changes from the owner (not loosening), each now asserting the new rule:
  - `apps/controller-console/src/shell/header.test.tsx`: was "getByText('CI Runners Shared Pool')"; now the logo img
    is named with the long name, its letters are CRSP, no visible long name, version < user < Commands.
  - `packages/ui/src/components/link-frame.test.tsx`: the phone header grid (status beside Commands) became the
    wrapping group: the status still wraps in its box (min-inline-size 0, overflow-wrap anywhere) and the row wraps
    left-aligned.
  - `bulletin.test.tsx`: the banner is inside the header as its logo, before the boxed controls; no long name; no row-reverse.
  - `pixel.test.tsx`: the cartridge band test now asserts there is no separate band (the logo is in the header).
  - `mission.test.tsx`, `radar/frame.test.tsx`: the old brand / own bar order replaced by the shared header: CRSP logo,
    no long name, one user menu and one Commands, user before Commands.
- vitest packages/ui 1351/1351, apps/controller-console 1942/1942; tsc and eslint clean.

## Screenshots
Per layout in docs/work/CRSP792/<layout>.png: original prototype (1050), before (main, 1050), after at 1300, 1050, 393, 360.

## Design-system checklist
- [x] Core UX Principles checked: CORE-1 to CORE-7 (one frame, readable name, obvious next action).
- [x] Design-system v5 followed: ux-rules UX-16 (44 px targets kept), UX-69 (one frame, edges), content (no new word).
- [ ] Wizard: not applicable (no wizard touched).
- [x] Shared parts used: `Header`, `UserMenu`, `TextLink`, `TopMenu`, `FrameExtras`.
- [x] No app CSS, no `style=`; layout CSS only under packages/ui/src/layouts.
- [x] Enforcement: new topbar e2e at 360, 393, 1050, 1300; no known-list entry added.
- [x] No new visible word.
- [ ] No rule, token or component definition changed in the design system (no next-version change needed).
