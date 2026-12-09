# LOOK240 report: Themes as CSS (prototype, owner decision D442, 09 Dec)

Branch `LOOK240-themes-css` from `origin/LOOK145-review-1207`. Prototype in the Review app only: no PR, no CI, main,
`apps/controller-console` and `packages/ui` untouched.

## Status: READY (part 2, D444: every layout)

Part 1: READY (Radar, Bulletin, Phosphor, Neon, Terminal). Part 2: READY (Gate Board, Prompt, Mission Control, Pixel, Worksheet).

## Part 2 (D444): Gate Board, Prompt, Mission Control, Pixel, Worksheet

Every layout folder of `packages/ui/src/layouts` on main is now a Theme: `current` (Terminal), `radar`, `bulletin`,
`phosphor`, `neon` (part 1) and `gates`, `prompt`, `mission`, `pixel`, `sheet` (part 2). Same rule: one DOM; the
Layout select writes `data-layout` + the root class only; per-layout stylesheets in `src/themes-css/themes/` keyed on
`:root[data-layout=…]`; main's own layout CSS (already in the snapshot, under `.layout-<x>`) applies to the shared
parts; colours only from `--ds-color-*`; no letters in `content:` (glyph marks and CSS counters of digits only).

- [x] Five layouts as CSS (`rail.css`, `gates.css`, `prompt.css`, `mission.css`, `pixel.css`, `sheet.css`), in the Layout select (`themeRoot.ts`, each opens in its own palette) and in the guard's layout list
- [x] Screenshots (30 more), tsc, vite build, guard: see Checks (part 2 run: `PASS: 1470 theme checks (7 routes x 10 layouts x every scheme)`)

| Layout | Same DOM; CSS adds |
|---|---|
| **Gate Board** (`gates-*`) | From 1100 px the frame is two columns by CSS grid (`rail.css`): header across the top, the shared menu as a left rail on the steel surface with a signal-blue edge on the open area, boxed gate numbers; a board mark (CSS squares) before the product; mono status and crumb; upper-case mono table heads. Main's `gates.css` gives the square steel panes, plain focus ring, mono data. Under 1100 px: the shared top menu / phone Menu. |
| **Prompt** (`prompt-*`) | The shared breadcrumb becomes the prompt line: full-width band, each step a coloured segment (violet, sky, amber, green, pink) cut to an arrow, then a blinking block caret; `#` mark before pane titles. Main's `prompt.css` gives `./name` menu entries with `❯` on the open one, the product's block caret, mono type, the key hints in the flow. The action bar is pinned to the window foot (main's Prompt hints are in the flow). |
| **Mission Control** (`mission-*`) | The rail (as Gate Board) of numbered key caps, the open area filled with the accent; a lit accent line over the header and the key-hint legend; a diamond mark before the upper-case product; header statuses as round lamps with a halo, the live one pulsing; the crumb as a dim telemetry line. Main's `mission.css` gives the console frames with corner marks, mono face, boxed numbers. |
| **Pixel** (`pixel-*`) | The bot of main's cartridge strip drawn in CSS before the product (one cell, 8 by 8 pixels as box shadows, two walking frames); dithered rules under the header and over the key hints; stepped-corner panes; the crumb as a plate with a hard shadow; filled selected tabs. Main's `pixel.css` gives the tile menu with hard shadows, 2 px edges, no corners. |
| **Worksheet** (`sheet-*`) | The rail (as Gate Board), the menu numbers as its gutter cells, the open area as the selected cell; a ruler of column cells over the page; a gutter that numbers every block of the page with a CSS counter; the row holding the focus lit in the gutter (`:focus-within`); faint column lines under the page. Main's `sheet.css` gives the compact header, square cells, tabular figures. |

What could not be pure CSS in part 2 (listed; the DOM was not forked):

6. **The full-height rail of Gate Board and Mission Control with the product and pool status at its top** (main's `GatesFrame`/`MissionFrame` take the header apart into rail and bar): the header and the menu are two siblings; CSS grid can stack them in one column only by fixed heights, so the header runs across the top and the rail starts under it. Moving the header's parts (status to a bar, Commands and account to the rail foot) is moving nodes.
7. **Mission Control's clock and caution banner** (`MissionClock`, `MissionCaution`): a ticking clock and a big state sentence are content. The page's own banner slot and header status stay; CSS lights them as lamps.
8. **Pixel's product word in the 5 by 7 bitmap face** (`PixelText "CRSP"`): letters drawn as pixels are words. The bot is drawn in CSS; the product name stays text.
9. **Prompt's command field and its second menu row** (`PromptLine` `CommandLine`, the `prompt-submenu` `TopMenu`): a working search box is behaviour, an extra menu is structure. The shared Commands button and the section tabs stay.
10. **Worksheet's cursor bar and column letters** (`SheetGrid`: the address `B4`, `=`, the text under the cursor, the ruler letters A..L, the cursor's column tracked by JS): the bar's text is content and the column tracking is JS; letters in CSS are words. CSS draws the ruler cells, the row numbers (digits) and the lit row of the focus.
11. **Per-layout React forms of shared parts**: `TimelineFormContext` `lanes`, `MachineCardFormContext` `unit`, `MachineListFormContext` `actions`, `StateStripContext` (Gate Board, Mission Control): they pick a different component tree. One value for every Theme (the shared defaults).
12. **Screen-keyed rules of these layouts** (`data-screen` = `jobs`, `run`, `repositories`, `machines`, … in main's `gates.css`/`mission.css`): the shared frame names only `overview`, `pool`, `page`, so those page-body rules do not fire. If the owner wants them, the shared frame can name every screen (one attribute, the same for every Theme).

## Open it

`pnpm --filter ci-run-prototype dev`, then `http://127.0.0.1:5290/themes-css/`, or the Review bar tab.
Deep link: `/themes-css/?layout=bulletin&scheme=nord&page=/jobs?view=radar` (`page` is the console address).

## How it is built

| Part | Where | What |
|---|---|---|
| Own page | `apps/ci-run-prototype/themes-css/index.html`, `src/themes-css/main.tsx` | A second HTML page, built in its own pass (`vite.themes.config.ts`), so the other sections do not grow: the Review app page's eager JS is 1,963,161 B vs 1,964,143 B before. |
| Console snapshot | `src/themes-css/snap/{ui,console,contract}` | `git archive origin/main` of `packages/ui/src`, `apps/controller-console/src`, `packages/contract/ts`; imports rewritten to `@snap/*` (vite alias + tsconfig paths). Tests removed. `openapi-fetch` added to the prototype (the contract client). |
| Demo data | `src/themes-css/demo/*` | main's `e2e/tests/web-console/*fixtures*.ts` copied as they are; only `Mock.install` changed from Playwright routes to an in-browser `fetch` + `EventSource` shim. `api.ts` composes the console-review stack (`reviewApi(insightsApi(jobsAndDoctor(signedIn())))`) + `RUN` + a busier pool (3 machines, 4 running, 2 waiting) + the job log of the jobs-doctor spec. |
| Theme store | `src/themes-css/themeRoot.ts` | The only writer of the root: `class=layout-<x>`, `data-layout`, `data-scheme`, `data-theme-id`, `data-theme-name`, `data-pal`. Also from `?layout=&scheme=` and from the console's own Settings > Appearance (`lookPreferences.applyLook` now calls it). |
| One layout | `src/themes-css/sharedLayout.tsx` | The React tree always gets `SHARED_LAYOUT`: main's Terminal frame, with every per-layout feature ON for all: Bulletin's frame extras (header facts, command lines, list board), the numbered menu, Radar's stat-tile glyph + link line and the header "Needs you" count. `App.tsx` no longer picks a layout from the look; `ThemeApplier` no longer loads the saved look over the address. |
| Every view everywhere | `snap/console/screens/crsp/common/views.tsx`, `BoardVisual.tsx` | Jobs Live and Runs Live offer the same row in every Theme: **List, Timeline, Steps, Board, Radar, Tree, Table, Pool map, Gates, Telemetry, Yard, Session, Worksheet** (every picture of every main layout, plus Bulletin's lane Board). |
| Colour schemes | `snap/ui/layouts/*/*.tokens.css` | 21 schemes: main's 12 theme choices + the 9 layout palettes (`<slug>-default`), the latter freed from their layout (`:root.layout-x[data-theme-id=…]` -> `:root[data-theme-id=…]`). Colour only. |
| View CSS | `snap/ui/layouts/**/*.css` (re-keyed), `themes/view-vars.css` | Rules that style a layout's own picture parts (classes used only by its view components, not its Frame or a shared `ds-` part) are keyed on `:root` instead of `.layout-<x>` (1,048 selector parts), and the pictures' private sizes/fonts/glows are defaults at `:root`. So the Radar map, Board, Pool map etc. are drawn in every layout; each layout's look rules still win under its own root class. |
| Layout CSS | `src/themes-css/themes/*.css` | Per layout, keyed on `:root[data-layout=…]`, colours only from `--ds-color-*` tokens. Animations in CSS (`motion.css`), stilled under `prefers-reduced-motion`. |
| Guard | `apps/ci-run-prototype/scripts/themes-css-guard.mjs` (`pnpm --filter ci-run-prototype themes-guard`) | Starts its own Vite server; for 7 routes (`/`, `/jobs`, `/jobs?view=radar`, `/jobs?view=board`, `/runs/100`, `/pool/machines`, `/doctor`) loads each of the 5 layouts and switches through all 21 schemes with the section's own select; asserts the console's DOM text (digits and ticking durations folded), its element tree (tag, classes, role, selected/current) and the view-tab set are identical across all 105 Themes, that the root carries exactly the chosen layout + scheme, and that no stylesheet on the page has `content:` with a letter (escapes decoded). Result: `PASS: 735 theme checks`. |

Screens covered on demo data (all load with no error): CRSP overview `/`, Pool > Repositories `/repositories`, Runs
`/runs`, Jobs Live `/jobs` with every view, run page `/runs/100`, job page `/jobs/6`, Setup > Machines
`/pool/machines`, Doctor `/doctor`, Analytics `/analytics`, Settings `/settings`.

## Checks

- `pnpm --filter ci-run-prototype typecheck`: clean (part 1 and part 2).
- `pnpm --filter ci-run-prototype build` (tsc + both vite passes): clean in part 1 and part 2 (the >500 kB chunk notice is the Review app's own, as before).
- `pnpm --filter ci-run-prototype themes-guard`: part 1 PASS, 735 theme checks; part 2 (10 layouts) PASS, 1470 theme checks, no content with letters.
- Pre-push hook (secret scan, guards, lint, prettier, typecheck): passed on every push.

## Screenshots (`docs/work/LOOK240-shots/`)

`<layout>-<page>-<width>.png`, layouts `current` (Terminal), `radar`, `bulletin`, `phosphor`, `neon`; pages
`jobs-radar` (Pool > Jobs > Live, Radar view), `jobs-board` (Board view), `run` (run #100); widths 1300 and 393.
Each layout in its own palette. In all 30: the same words, the same view row of 13 tabs, the same panes and data.

- **Terminal** (`current-*`): same DOM; main's `current.css` is the whole layout (this frame was Terminal's already). Plain underlined tabs, flat panes.
- **Radar** (`radar-*`): same DOM; CSS adds the turning scope mark before the product name, glowing current menu item, the crumb as a dim prompt row with a CSS caret, faint radar rings behind the page (main's `radar.css`), uppercase product.
- **Bulletin** (`bulletin-*`): same DOM; CSS draws the 16-colour ANSI strip (frame background), the product name in block-shadow letters, dithered rules under the header and above the keys, boxed menu numbers, the crumb as the blue place bar, double-line panes, filled tabs, upper-case titles (main's `bulletin.css`).
- **Phosphor** (`phosphor-*`): same DOM; main's `phosphor.css` (inverse title bars, box frames, block caret) plus CSS scan lines, vignette and a slow flicker over the page, text glow.
- **Neon** (`neon-*`): same DOM; main's `neon.css` (horizon, lit keys, pill menu) plus breathing tube glow on panes and a glow on the current menu item and tab.

Part 2 (same pages and widths, each layout in its own palette; 30 more, 60 in all; all 60 show the same words and the same row of 13 view tabs):

- **Gate Board** (`gates-*`): same DOM; left rail of boxed gate numbers on steel with a blue open-area edge, board mark before the product, mono status and table heads.
- **Prompt** (`prompt-*`): same DOM; the crumb as coloured arrow segments with a blinking caret, `./name` menu with `❯` on the open area, `#` before pane titles.
- **Mission Control** (`mission-*`): same DOM; rail of key caps with the open area filled, accent line over the header and keys, diamond mark, lamp statuses, corner-marked console panes.
- **Pixel** (`pixel-*`): same DOM; the CSS-drawn walking bot before the product, dithered rules, tile menu with hard shadows, stepped-corner panes, plate crumb.
- **Worksheet** (`sheet-*`): same DOM; rail as the sheet's first column, ruler of column cells, numbered gutter rows with the focus row lit, faint column lines.

## What could not be pure CSS (listed, the DOM was not forked)

1. **Radar's command field in the top bar and its submenu row** (main's `RadarFrame` `Top`/`CommandLine`): a working text input with its own hits list is content and behaviour, not a look. The shared frame keeps the shared header's **Commands** button (same palette); if the owner wants the inline field, it becomes a shared frame part in every Theme.
2. **Bulletin's block-letter banner (C R S P drawn in █ glyphs)**: glyph art is content. Drawn instead as the product name's own text in large block-shadow letters. A CSS picture of the letters would be words in CSS, which D442 forbids.
3. **Bulletin's section row moved under the main menu** (`FrameExtras.sectionSlot`, a portal): moving nodes is structure; the shared frame keeps the section tabs in the page for every Theme (CSS boxes them in Bulletin).
4. **Each layout's own Overview arrangement** (`screens.overview` templates of Radar, Bulletin, Gates, Prompt, Pixel, Worksheet): a template is a different component tree. Every Theme shows the console's own Overview; the pictures those templates drew are available as views (Board, Radar/Tree/Table, Pool map, Gates, Yard, Session, Worksheet) on Jobs and Runs.
5. **Per-layout behaviour flags** (`jobsFirst` of Gates, `jobsBoard` of Pixel, `foldFilters`): they change what a list shows first; one value for all Themes (off), since a Theme may not change content.

## Notes for the owner

- The snapshot is main at `08c4da43`; re-run `git archive` + the `@crsp/` -> `@snap/` rewrite to refresh it.
- A Layout switch keeps the layout's own palette as the scheme (the select then offers all 21); any pairing works.
