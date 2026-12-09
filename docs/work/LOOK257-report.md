# LOOK257 report: Terminal-style topbar for Bulletin, Pixel and Radar (prototype)

Branch `LOOK257-topbars` from `origin/LOOK240-themes-css`. Prototype in the Review app only (Themes as CSS page):
no PR, no CI. Terminal and every other layout are unchanged.

## Status: READY

- [x] Step 0: toolchain per agent-common.md (Node 24 in /tmp, `core.hooksPath .githooks`, gitleaks 8.30.1 and
      golangci-lint 2.15.0 (go1.27.4) in ~/bin, Playwright on the installed Chromium); branch pushed first
- [x] Bulletin: the Terminal console topbar drawn in CSS
- [x] Pixel and Radar: the same structure in their own palette and character
- [x] Screenshots 1300 / 393 px (Terminal, Bulletin, Pixel, Radar) in `docs/work/LOOK257/`
- [x] Checks (see below)

## How it is drawn

One new stylesheet, `apps/ci-run-prototype/src/themes-css/themes/topbar.css` (imported from `themes/index.css`),
keyed on `:root:is([data-layout='bulletin'], [data-layout='pixel'], [data-layout='radar'])`. **No DOM change**: the
shared header already had every hook (`.ds-header`, `.ds-header__frame`, the two groups, product, state, Commands,
login = version link + user menu + role). No new words, no JS, no per-layout element.

| Part of the target | Drawn with |
|---|---|
| Row of 16 colour blocks across the very top | `.ds-header::before`: one `linear-gradient` with 16 hard stops (`--tb-s1..16`, optional gap per block) |
| Big pixel-block CRSP logo at the left | `.ds-header__frame::before`, a grid item spanning the header's rows: a data-URI SVG used as a **mask** (C R S P as 5x7 bitmap letters, squares or dots only, no text), painted by a 3-band `linear-gradient` (rows 1-2, 3-5, 6-7). Mask + gradient keeps colours in the scheme tokens. |
| Double-line framed box to its right | `.ds-header__frame::after`, a grid item behind the words (`z-index: -1`) over the box's columns; `border: var(--tb-box-edge)` |
| 'CI RUNNERS SHARED POOL' bold, yellow, mono caps | `.ds-header__product`: mono, bold, `text-transform: uppercase`, `--tb-title` |
| Version link (underlined), person glyph + name, status dot, bordered 'Commands Ctrl+K' | Header groups set to `display: contents`; the frame is a CSS grid (logo, gap, box padding, three fact columns, padding, room). Login (version link + user) in column 1, the state with a dot `::before` in column 2, Commands in column 3. The user button gets the `☻` glyph (`content: '☻ ' / ''`, as main's Bulletin; no letters). |
| Dithered/checkered blue bar under the header | `.ds-header::after`: `repeating-conic-gradient` checker of two tones |
| Phone (< 600 px) | Logo cell 4 px (92 x 28), smaller title; box rows: title, then version + user + dot, then Commands (key hint hidden on phones by the shared rule). |

Per layout (only `--tb-*` values and a few character rules):

| Layout | Character |
|---|---|
| **Bulletin** | The screenshot: ANSI 16 blocks (bright half = the scheme's tokens; dark half = the same tokens mixed 48% into the page; navy = primary), fine logo (each letter pixel 2 x 2 small squares) in cyan / pink / yellow bands (`note`, `accent`, `warm`), 4 px double-line box, yellow title, blue checker bar (`primary` / primary sunk into the page). |
| **Pixel** | Chunky blocks with a 4 px gap, chunky-square logo (one square a pixel) in the cartridge colours (`primary`, `done`, `warm`) with a hard drop shadow, 2 px solid box with a 4 px hard shadow, square status dot, Commands with a hard shadow, 8 px divider checker. Replaces the walking bot that stood before the product. |
| **Radar** | Thin 6 px stripe as a sweep (the scope colour rising in 8 steps, then the note colour falling in 8), dot-matrix logo (round lamps) with a phosphor glow, thin double box with a lit edge and faint glow, glowing title, pulsing status lamp (stilled under reduced motion), fine 2 px scan checker. Replaces the small scope mark before the product. |

Removed from the old per-layout CSS (now the topbar's job): Bulletin's frame-top ANSI strip, block-shadow product,
header box and the dithered rule over the menu (the one over the key hints stays); Pixel's header checker and the
CSS bot; Radar's header rule and scope mark.

Notes:
- Visual order in the box is version, user, dot, Commands (as the screenshot); keyboard order stays the shared DOM
  order (Commands, version, user). Focus ring: 2 px `--ds-color-focus` outline, offset 2 px, on every header control.
- The CRSP letters are a picture (mask of squares), not text: they are not read out and are not in any `content:`.
  LOOK240 listed Pixel's bitmap product word as "words"; the owner's request (09 Dec) and this brief allow the logo
  as a data-URI SVG in CSS.
- At 360/393 px the Jobs page itself scrolls sideways (doc width 894-1132 px) in every layout including Terminal;
  that is the page body (view row), as before this task. The topbar stays inside the viewport at 360, 393 and 1300
  (checked: no header element past the edge, frame scrollWidth = clientWidth).

## Screenshots (`docs/work/LOOK257/`, device scale 2, page Pool > Jobs)

`terminal-topbar-1300.png`, `bulletin-topbar-1300.png`, `pixel-topbar-1300.png`, `radar-topbar-1300.png`, and the
same at `-393.png`. Each layout in its own palette; Terminal unchanged for comparison.

## Checks

- `pnpm --filter ci-run-prototype typecheck`: clean.
- `pnpm --filter ci-run-prototype build` (tsc + both vite passes): clean.
- `pnpm --filter ci-run-prototype themes-guard`: `PASS: 1470 theme checks (7 routes x 10 layouts x every scheme), no content with letters` (same DOM text and tree in every Theme).
- Layout check (Playwright, `/` and `/jobs`, 360 / 393 / 1300 px, all four layouts): no header element past the viewport edge; header frame does not scroll; Commands focus ring visible (2 px focus colour).
- `docs_check.py --strict`: 0 errors, 0 warnings. Pre-push hook (secret scan, guards, lint, typecheck): passed on every push.

READY.
