# LOOK240 report: Themes as CSS (prototype, owner decision D442, 09 Dec)

Branch `LOOK240-themes-css` from `origin/LOOK145-review-1207`. Prototype in the Review app only: no PR, no CI, main,
`apps/controller-console` and `packages/ui` untouched.

## Status: part 2 in progress (D444: every layout)

Part 1: READY (Radar, Bulletin, Phosphor, Neon, Terminal).

## Part 2 (D444): Pixel, Prompt, Mission, Sheet, Gates

- [ ] Five layouts as CSS, in the Layout select and the guard
- [ ] Screenshots, tsc, vite build, guard


- [x] Step 0 toolchain (Node 24.23.0 in /tmp, pnpm 10, gitleaks, golangci-lint for the pre-push hook)
- [x] Review bar: fourth section **Themes as CSS** after Examples, route **`/themes-css/`**
- [x] Snapshot of main's console + `packages/ui` + contract on main's e2e fixtures (no backend)
- [x] One DOM for every Theme; Layout and Colour scheme are root attributes + CSS only; switcher + deep link
- [x] Guard green: 735 theme checks, no `content:` with letters
- [x] `tsc` clean, `vite build` clean, 30 screenshots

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

- `pnpm --filter ci-run-prototype typecheck`: clean.
- `pnpm --filter ci-run-prototype build` (tsc + both vite passes): clean (the >500 kB chunk notice is the Review app's own, as before).
- `pnpm --filter ci-run-prototype themes-guard`: PASS, 735 theme checks, no content with letters.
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

## What could not be pure CSS (listed, the DOM was not forked)

1. **Radar's command field in the top bar and its submenu row** (main's `RadarFrame` `Top`/`CommandLine`): a working text input with its own hits list is content and behaviour, not a look. The shared frame keeps the shared header's **Commands** button (same palette); if the owner wants the inline field, it becomes a shared frame part in every Theme.
2. **Bulletin's block-letter banner (C R S P drawn in █ glyphs)**: glyph art is content. Drawn instead as the product name's own text in large block-shadow letters. A CSS picture of the letters would be words in CSS, which D442 forbids.
3. **Bulletin's section row moved under the main menu** (`FrameExtras.sectionSlot`, a portal): moving nodes is structure; the shared frame keeps the section tabs in the page for every Theme (CSS boxes them in Bulletin).
4. **Each layout's own Overview arrangement** (`screens.overview` templates of Radar, Bulletin, Gates, Prompt, Pixel, Worksheet): a template is a different component tree. Every Theme shows the console's own Overview; the pictures those templates drew are available as views (Board, Radar/Tree/Table, Pool map, Gates, Yard, Session, Worksheet) on Jobs and Runs.
5. **Per-layout behaviour flags** (`jobsFirst` of Gates, `jobsBoard` of Pixel, `foldFilters`): they change what a list shows first; one value for all Themes (off), since a Theme may not change content.

## Notes for the owner

- The snapshot is main at `08c4da43`; re-run `git archive` + the `@crsp/` -> `@snap/` rewrite to refresh it.
- A Layout switch keeps the layout's own palette as the scheme (the select then offers all 21); any pairing works.
