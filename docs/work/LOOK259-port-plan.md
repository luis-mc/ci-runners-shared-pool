# LOOK259: port plan for LOOK240 (Themes as CSS) into the console

Status: complete (sections 1-7). Plan only, no product code.
Base of every build branch: main (7d78eb26) **after RELEASE-140 merges** (ready PR #969, CRSP790-integration, which
carries CRSP792 "own topbar per layout"). If #969 is not merged when the build starts, branch from CRSP790-integration.
Prototype: LOOK258-topbars 203692ea, folder `apps/ci-run-prototype/src/themes-css/` (below: `P/`).
Release: ONE release for the whole port (D460), named RELEASE-n by the orchestrator when the join is pushed.

## 0. The shape of the port in five lines

1. Today every layout owns a React frame (`packages/ui/src/layouts/<x>/Frame.tsx`) and some own whole screens
   (`LayoutInfo.screens`, `visual.tsx`, `overview/`). The prototype mounts ONE frame (Terminal's frame with every
   `FrameExtras` switch on, `P/sharedLayout.tsx`) and draws all ten looks in CSS keyed on `:root[data-layout=<x>]`.
2. So the port deletes nine `Frame.tsx` files and the per-layout switches, makes the layout-only pictures shared views
   (D458), and moves every look into CSS files under `packages/ui/src/layouts/<x>/` keyed on the root attribute.
3. The Theme is two ids on the root: `data-layout` and the scheme (`data-theme-id` + `data-theme-name` + `data-pal`),
   written by ONE function (prototype `applyThemeRoot`, console `applyLookRoot`).
4. Settings > Appearance becomes two pickers (Layout, Colour scheme) with live preview (D459); saved choices reset to
   Terminal + default colours once on update (D461).
5. LOOK258's owner requests (top bar, title mark, spacing rhythm, no description/command line under titles) land with it.

## 1. Inventory: every prototype change -> console file

Prototype edits are only in commits LOOK240 (488b6b46..24aafe21), LOOK257 (c8af3526) and LOOK258 (4249a720..203692ea).
Everything else under `P/snap/` is the old main snapshot and is NOT ported (main moved on). `P/demo/*`, `P/main.tsx`,
`P/ThemesPage.tsx` (Review bar + switcher) and `P/themes/switcher.css` are prototype-only.

### 1.1 Theme root and model (LOOK240)
| Prototype | What it does | Console target |
|---|---|---|
| `P/themeRoot.ts` `THEME_LAYOUTS` (10 ids, names, root classes) | layout list in one place | `packages/ui/src/layouts/registry.ts` (keep `LayoutSlug`, `rootClass`; drop `Frame`, `screens`, `jobsView/jobsFirst/jobsBoard`, `statTile`, `headerNeeds`, `numberKeys` per layout) |
| `THEME_SCHEMES` = 12 `THEME_CHOICES` + 9 `<slug>-default` palettes named "<Layout> palette" | a palette is free of its layout | `packages/ui/src/themes.ts` (new `SCHEME_CHOICES`), words in content |
| `DEFAULT_SCHEME` per layout | switching layout in the prototype also switches scheme | NOT ported as behaviour: D461 default is Terminal + default colours; the picker keeps the scheme when the layout changes (Q7.4) |
| `applyThemeRoot` | writes class, `data-layout`, `data-scheme`, `data-theme-id`, `data-theme-name`, `data-pal` | `packages/ui/src/layouts/index.ts` `applyLookRoot` (already writes the same set; add `data-scheme` only if a CSS file keys on it, the prototype CSS does not) and `apps/controller-console/public/theme-init.js` (first paint) |
| `setThemeFromLook`, `?layout=&scheme=` address | review-app only | not ported |
| `P/sharedLayout.tsx` `SharedFrame` + `SHARED_LAYOUT` (`headerFacts`, `commandLines`, `listBoard` on; `numberKeys`, `statTile.glyph/linkLine`, `headerNeeds` on) | one frame for all | `packages/ui/src/layouts/current/Frame.tsx` becomes THE frame (`packages/ui/src/components/Shell.tsx` default); switches become defaults, the props/fields are deleted. `commandLines` is NOT turned on: LOOK258 removed the command line under titles (see 1.4) |

### 1.2 Layout CSS (LOOK240 cf628c3c + bbc1226d + 24aafe21)
| Prototype | Console target |
|---|---|
| `P/snap/ui/layouts/*/**/*.css` re-keyed `.layout-<x> .view` -> `:root .view` (view CSS works in every layout): bulletin/overview, bulletin/pool, gates/gates.css, gates/overview, mission/mission.css, pixel/overview, pixel/parts.css, pixel/pixel.css, prompt/overview, radar/frame.css, radar/overview.css, radar/sections.css, sheet/sheet.css, sheet/sheet.rows.css | the same files in `packages/ui/src/layouts/...` get the same re-key **for view selectors only** (frame selectors stay `.layout-<x>`). Re-do the re-key on main's current text (scripted: the selector list comes from the prototype diff), never copy the snap file |
| `P/themes/view-vars.css` (each layout's private picture vars at `:root`) | new `packages/ui/src/layouts/view-vars.css`, imported by `packages/ui/src/ui.css` before the layout files |
| `P/themes/radar.css`, `bulletin.css`, `phosphor.css`, `neon.css`, `gates.css`, `prompt.css`, `mission.css`, `pixel.css`, `sheet.css`, `terminal.css` (the look of each layout over the shared DOM) | appended to that layout's own CSS: `layouts/radar/frame.css`, `layouts/bulletin/bulletin.css`, `layouts/phosphor/phosphor.css`, `layouts/neon/neon.css`, `layouts/gates/gates.css`, `layouts/prompt/prompt.css`, `layouts/mission/mission.css`, `layouts/pixel/pixel.css`, `layouts/sheet/sheet.css`, `layouts/current/current.css`; then the selectors of the deleted Frame.tsx DOM (`.bb-*`, `.rdr-top*`, `.ms-bar*`, `.px-band*`, `.sh-frame*`, `.pr-frame*`, `.gb-rail*`) are removed as dead CSS |
| `P/themes/rail.css` (Gate Board, Mission, Worksheet menu as a left rail >= 1050 px over the shared frame) | new `packages/ui/src/layouts/rail.css` (shared by three layouts; one file, not three copies) |
| `P/themes/motion.css` (animations + one reduced-motion rule) | new `packages/ui/src/layouts/motion.css` |
| `P/themes/index.css` import order | `packages/ui/src/ui.css` import order: view-vars, logos, topbar-rules, layouts..., topbar, terminal, spacing, page-start, motion |

### 1.3 Top bar (LOOK257 c8af3526, LOOK258 4249a720..4c640df6, e13c1791, d6785de1)
| Prototype | Console target | vs RELEASE-140 (CRSP792) |
|---|---|---|
| `P/themes/topbar-logos.css` (GENERATED by `scripts/topbar-logos.py`: CRSP wordmarks as SVG masks, per style) | port the generator to `scripts/design/topbar-logos.py` and its output to `packages/ui/src/layouts/topbar-logos.css` (generated header kept) | replaces CRSP792's `FrameExtras.logo` ReactNodes (`layouts/*/parts.tsx`, `Frame.tsx` logos): a React logo per layout is a per-layout DOM, against D442 |
| `P/themes/topbar-rules.css` rules A-D (mask logo in `.ds-header__frame::before`, long name visually hidden, control heights, focus ring) | new `packages/ui/src/layouts/topbar-rules.css` | CRSP792 rule A kept (CRSP only); rule B changes, see next row |
| `P/themes/topbar.css` LOOK257 boxed top bar (Bulletin, Pixel, Radar) + LOOK258 controls right | new `packages/ui/src/layouts/topbar.css` | **conflict**: CRSP792 put version, user, Commands LEFT in that order; owner 09 Dec (LOOK258, later) wants the controls box right-aligned, order version, Commands, account last. `e2e/tests/web-console/topbar.spec.ts:159-164` and `apps/controller-console/src/shell/header.test.tsx` assert CRSP792's order: they get the owner's new rule (assertions replaced by equally strict ones: Commands < account, controls box right edge within 1 px of header right). Needs owner OK (Q7.1) |
| `P/themes/{gates,mission,neon,phosphor,prompt,sheet,terminal}.css` "topbar" blocks (LOOK258 per-layout top bar for all 10) | into each layout CSS file (row above) | CRSP792's per-layout header CSS in the same files is replaced, not merged |
| `P/snap/ui/components/Shell.tsx` UserMenu: person icon (inline svg) before login; dot shown whenever `githubSignIn` exists, `data-github=active/ended`, label "Signed in to GitHub" / "GitHub sign-in ended"; Header drops `role` text | `packages/ui/src/components/Shell.tsx` (`UserMenu`, `Header`): icon from the shared `Icon` set (add `person` to `packages/ui/src/components/Icon.tsx` if missing; no inline svg in Shell), `role` prop and `.ds-header__role` deleted | header.test.tsx role assertions (if any) replaced by "no role text" |
| `P/snap/ui/components.css` `.ds-usermenu__dot[data-github='active']` = done colour | `packages/ui/src/components.css` | - |
| Terminal: blinking cursor after CRSP (`terminal.css`) | `layouts/current/current.css` (cursor as `::after` of the mask logo, reduced motion stills it) | CRSP792 had `❯ CRSP▊` as React text; becomes CSS |
| e13c1791 Bulletin as the console (solid banner, shaded rule, `[n]` menu, compact section/inner tabs, view switcher wraps) | `layouts/bulletin/bulletin.css` | - |
| `P/snap/ui/components/FrameCrumb.tsx` crumb only when `trail.length >= 3` (no CRSP-only / area crumb) | `packages/ui/src/components/FrameCrumb.tsx` | unit test `oneBreadcrumb.test.tsx` gets a case for 1 and 2 steps (none) and 3 (shown) |

### 1.4 Page start, spacing, live mark (LOOK258 6f1dc5c9..203692ea)
| Prototype | Console target |
|---|---|
| `P/themes/page-start.css`: title mark = `.ds-h1::before` (4 px, primary ink, `text-box: trim-both cap alphabetic`, tails padded), Bulletin three ANSI bands, Mission tick rule, per-layout paint; old header borders off; lines under title start at the letters | new `packages/ui/src/layouts/page-start.css` (one file, per-layout paint as `--ps-paint`/`--ps-w` overrides in each layout's CSS) |
| d2c73a66 + 203692ea: no description line and no command line under page titles (CSS hides them; Help articles keep the lead) | **TSX, not CSS**: `packages/ui/src/components/layout.tsx` `PageHeader` stops drawing `lead`/`CommandLine` except with a new `article` flag that Help passes; app pages stop passing `lead` (`apps/controller-console/src/screens/**`). Hiding content by CSS would leave hidden words in the DOM for screen readers (Q7.3) |
| fb3537d6 live mark: `LiveDot` portals into `.ds-header .ds-header__live` via `querySelector` | `packages/ui/src/components/layout.tsx` + `Shell.tsx`: a `HeaderLiveSlot` context: the page publishes its `PageLive`, the Header draws it in `.ds-header__live` before the version, styled as the version chip. No `document.querySelector`, no portal |
| `P/themes/spacing.css`: rhythm menu->tabs 8, tabs->title 16, title->page tabs 16, page tabs->view tabs 12 (`--sp-gap`, `--sp-frame` per layout); menu numbers spaced from words; button words off borders; Phosphor menu one bar; `scrollbar-gutter: stable`; Bulletin keys gap 4 px at 838 px | new `packages/ui/src/layouts/spacing.css`; `scrollbar-gutter: stable` on `html` in `packages/ui/src/components.css` |

### 1.6 Console TSX edits inside the prototype snapshot (LOOK240, marked `LOOK240`/`D442` in `P/snap/console`)
| Prototype file | Change | Console target |
|---|---|---|
| `P/snap/console/App.tsx:170` | one layout for the React tree whatever the Theme | `apps/controller-console/src/App.tsx` (or the shell that picks `layoutOf(slug).Frame`): always the shared frame |
| `P/snap/console/shell/ThemeApplier.tsx`, `lookPreferences.ts:80` | the Theme of the review address owns the root | NOT ported (review-app only); the console keeps `applyLook` -> `applyLookRoot`, reworked in section 3 |
| `P/snap/console/screens/crsp/common/views.tsx` | `PICTURE_VIEWS`: every picture is a view in every Theme, fixed order | `apps/controller-console/src/screens/crsp/common/views.tsx` (section 2) |
| `P/snap/console/screens/crsp/common/BoardVisual.tsx` | Bulletin's board as a picture view | new `apps/controller-console/src/screens/crsp/common/BoardVisual.tsx` (section 2) |

### 1.5 Deleted (with the test fate)
- `packages/ui/src/layouts/{bulletin,gates,mission,neon,phosphor,pixel,prompt,radar,sheet}/Frame.tsx` and their
  frame-only helpers (`gates/parts.tsx` logo/rail, `mission/parts.tsx` bar/lamps, `pixel/Sprite.tsx` header use,
  `radar/Frame.tsx` own top). Kept: each `Preview.tsx` (picker picture), `theme.ts`, `themeData.ts`, `*.tokens.css`, fonts.
- `FrameExtras` fields `logo`, `sectionsInFrame`-style per-layout switches that become always-on; `LayoutInfo` fields
  listed in 1.1; `lazyLayout` loading of a Frame chunk (the layout CSS still splits per layout if size needs it, Q7.6).
- Per-layout frame tests (`bulletin.test.tsx`, `mission.test.tsx`, `radar/frame.test.tsx`, `pixel.test.tsx`,
  `gates.test.tsx`, `neon.test.tsx`, `phosphor.test.tsx`, `current.test.tsx` frame parts): each assertion is moved to
  the shared-frame test (`packages/ui/src/layouts/layouts.test.tsx`) as the same check run once on the one DOM, or to an
  e2e CSS check per layout (look) - never dropped. A test of a removed per-layout DOM path is deleted only with a line in
  the PR body naming the shared test that now covers the same promise (proof rule).
- Prototype-only: `P/demo/*`, `P/ThemesPage.tsx`, `P/main.tsx`, `P/themes/switcher.css`, `P/snap/**` text.

## 2. The layout-only views (D458)

Today (main): the Pool > Runs and Pool > Jobs view tab row (`apps/controller-console/src/screens/crsp/common/views.tsx:46-66`
`ViewTabs`) shows List, Timeline, then the CURRENT layout's picture only (`useLayoutVisual()` = `VISUALS[useLayout().slug]`,
`views.tsx:14-16`; `useView` forces `list` when the layout has none, `:32`). Six layouts also register an Overview
template (`registry.ts` `OVERVIEW_ONLY`, :352-382, wired in `lazy.tsx:75-92`), but no console code reads
`LayoutInfo.screens`: those six Overview templates are NOT on screen today (checked: no consumer in
`apps/controller-console/src`). Unit tests cover the pictures; no e2e spec opens a picture tab.

Target (prototype `P/snap/console/screens/crsp/common/views.tsx`): ONE fixed tab row on Runs and Jobs in every layout:
**List, Timeline, Steps, Board, Radar, Tree, Table, Pool map, Gates, Telemetry, Yard, Session, Worksheet** (13). Each picture
is one shared part, styled by every layout's CSS (its view CSS re-keyed to `:root`, section 1.2). The choice stays in the
address (`?view=<id>`), default List.

| # | View (tab label, `?view=`) | Today: only in | Shows | Shared part (after) | Pages | Specs that cover it (keep, run once) |
|---|---|---|---|---|---|---|
| 1 | Steps (`steps`) | Terminal, Neon, Phosphor (`plain`) | jobs as slots per step (StepBoard, SlotRow) | `packages/ui/src/layouts/plainVisual.tsx` `PlainVisual` | Runs, Jobs | `packages/ui/src/layouts/visuals.test.tsx:172-174,198` |
| 2 | Board (`board`) | Bulletin Overview template (unmounted) | each repository a lane, jobs as chips by step | `packages/ui/src/layouts/bulletin/overview/Board.tsx` `BulletinBoard` via new console `common/BoardVisual.tsx` | Runs, Jobs | `packages/ui/src/layouts/bulletin/overview/overview.test.tsx`, `bulletin.test.tsx` (board parts) |
| 3 | Radar (`radar`) | Radar | orbit map: machines as rings, jobs as blips | `layouts/radar/visual.tsx` -> `Workspace.tsx`, `OrbitMap.tsx` | Runs, Jobs | `radar/radar.test.tsx`, `orbitData.test.ts`, `sections.test.tsx`; `apps/controller-console/.../poolPages.test.tsx:17-28` |
| 4 | Tree (`tree`) | Radar | pool as a tree (machine > runner > job) | same `Workspace` inner `tree` | Runs, Jobs | `radar/poolTreeData.test.ts`, `poolPages.test.tsx` |
| 5 | Table (`table`) | Radar | pool as a dense table | same `Workspace` inner `table` | Runs, Jobs | `radar/radar.test.tsx`, `poolPages.test.tsx` |
| 6 | Pool map (`map`) | Bulletin | the pool drawn as an ANSI map | `layouts/bulletin/pool/BulletinPoolMap.tsx` | Runs, Jobs | `bulletin/pool/map.test.tsx`, `bulletin.test.tsx` |
| 7 | Gates (`gates`) | Gate Board | departure board + route trace (Elbow, Rack, RouteStrip) | `layouts/gates/overview/GatesOverview.tsx` `LiveView` + `gates/Trace.tsx` | Runs, Jobs | `gates/gates.test.tsx:181` "Gate Board trace parts", `gates/overview/overview.test.tsx` |
| 8 | Telemetry (`telemetry`) | Mission Control | segment numerals + timeline | `layouts/mission/visual.tsx` (Seg from `mission/parts.tsx`; Seg stays, the bar/lamp parts go with the frame) | Runs, Jobs | `mission/mission.test.tsx` (telemetry cases) |
| 9 | Yard (`yard`) | Pixel | rows, bays, sprites | `layouts/pixel/visual.tsx` (Yard, Bays, `Sprite.tsx`, `bitmaps.ts`) | Runs, Jobs | `pixel/pixel.test.tsx` (no Yard-only test today; G3 adds one) |
| 10 | Session (`session`) | Prompt | the pool as shell output | `layouts/prompt/visual.tsx` (`prompt/overview/parts.tsx`) | Runs, Jobs | `prompt/prompt.test.tsx`, `prompt/overview/overview.test.tsx` |
| 11 | Worksheet (`worksheet`) | Worksheet | rows/cells grid | `layouts/sheet/visual.tsx` (`rows.tsx`, `grid.ts`) | Runs, Jobs | `sheet/sheet.test.tsx`, `sheet/overview/SheetOverview.test.tsx` |

Plus List and Timeline (shared already). The six Overview templates (Bulletin, Radar `RadarOverview`, Gate Board, Pixel,
Prompt, Sheet) are not mounted today; the prototype does not mount them either. Their pictures reach the user through
rows 2-11. Proposal: keep their files only where a view above imports them (Board, GatesOverview `LiveView`), delete the
`OVERVIEW_ONLY` registry wiring and `lazy.tsx` screen wrapping, and keep their unit tests on the parts that stay. A
template file that nothing imports is deleted together with its own test only with the proof line (Q7.2 asks the owner
whether any Overview template should instead become a view of the Overview page).

How each becomes shared (all in group G3):
- `views.tsx`: replace `useLayoutVisual()` with `PICTURE_VIEWS` (prototype text, fixed order); `useView` accepts `list`,
  `timeline` or a picture id; an unknown id -> List (today's `?view=visual|tree|table` bookmarks fall back to List;
  `visual` mapped to `radar` so Radar users' links keep working).
- `packages/ui/src/layouts/visuals.ts`: `VISUALS` stays the registry of pictures, keyed by picture id instead of layout
  slug (rename the key type, keep entries); drop `plain:`; lazy chunks per picture stay (bundle size, R6.14).
- Every picture's CSS keyed on `:root` (section 1.2), so it draws in every layout; each layout CSS may restyle it.
- Words: tab labels move to `apps/controller-console/src/screens/crsp/common/words.ts` `TAB_WORDS` (Steps, Board, Radar,
  Tree, Table, Pool map, Gates, Telemetry, Yard, Session, Worksheet) and into design-system content (section 5).
- 13 tabs on a phone: the shared `Tabs` row wraps (prototype `bulletin.css` "the 13 views of Runs wraps inside the row");
  at 360 px that is 3-4 rows. Q7.5 asks whether the phone gets a select instead (the shared `Tabs` already has an overflow
  mode? to check in G3; if not, the row wraps as the prototype does).

Tests run once, not per layout:
- `packages/ui/src/layouts/visuals.test.tsx:178-196` today loops slug x light/dark x FACTS: becomes picture id x
  light/dark x FACTS (same number of cases or more, each picture once). The "exactly 3 plain" assertion (:172-174)
  becomes "Steps is one picture, in the fixed order".
- `poolPages.test.tsx:17-28` (List, Timeline, Radar, Tree, Table under Radar) becomes: the 13 tabs in the fixed order
  under ANY layout, run once with the default layout, plus one case with `radar` asserting the same row (proof that the
  layout does not change the row, D442).
- New e2e `e2e/tests/web-console/pool-views.spec.ts` (G3): opens each of the 13 views once on Runs and once on Jobs
  under the default layout (no per-layout loop), asserts the tab is selected, the picture's landmark renders, no
  console error; the per-layout look is the parity run's job (section 6).

## 3. Theme picker and the saved-choice reset (D459, D461)

### 3.1 Today (main, checked)
- Record: `GET/PUT /api/v1/me/preferences` (`packages/contract/openapi.yaml:10899` schema `Preferences`: layout, theme,
  mode, textSize, graphs). Go: `apps/controller/internal/api/handlers_auth.go:775-800`, service
  `apps/controller/internal/auth/preferences.go` (`LayoutSlugs`, `ThemeIDs` = "default" + 12 + 10 `<slug>-default`,
  `withoutRemovedChoices` read-time remap), store `internal/store/authstore.go:389`, queries `queries/auth.sql:46-50`,
  table `user_preferences` (columns `layout`, `theme_id`, `theme` = mode, `text_size`, `graphs`; migration 00055).
  Latest migration: `00061_run_number.sql`.
- Client: `apps/controller-console/src/shell/lookPreferences.ts` (mirror key `crsp.look` :22, `OLD_LOOK_KEYS` :25-32
  are SENT to the server once then removed, `loadLook` :189, `saveLook` :208); root writer
  `packages/ui/src/layouts/index.ts:66` `applyLookRoot`; first paint `apps/controller-console/public/theme-init.js`
  (fallback layout `radar` :64, theme `terminal-dracula` :71).
- Picker: `packages/ui/src/components/LookSettings.tsx:114` (component 96: Layout picker 94, Theme choice 42+95, Graphs,
  Text size, Mode) on `Settings.tsx:276` `LookPageSettings`.
- Defaults disagree today: server `DefaultPreferences.Layout = "bulletin"` (CRSP558), console `DEFAULT_LAYOUT_SLUG =
  'radar'` (D326, `registry.ts:30`), first paint `radar`, migration 00055 column default `current`. D461 settles it.

### 3.2 Data model (after)
- Theme = `{ layout: LayoutSlug, scheme: SchemeId }`. Wire names stay `layout` and `theme` (no contract rename; the
  field `theme` now means the colour scheme). Mode, text size and graphs unchanged.
- `LayoutSlug`: the same 10 ids (`current`=Terminal, `radar`, `bulletin`, `phosphor`, `neon`, `gates`=Gate Board,
  `prompt`, `mission`=Mission Control, `pixel`, `sheet`=Worksheet), in the prototype's order (Terminal first).
- `SchemeId`: `default` + the 12 `THEME_CHOICES` + the 9 layout palettes `<slug>-default` (not `current-default`: it
  is Terminal Dracula, already in the list) = 22 ids. `default` resolves to `terminal-dracula` (D461 "default colours";
  Q7.4). A scheme is free of its layout: changing the layout keeps the scheme.
- One list in TS (`packages/ui/src/themes.ts` `SCHEME_CHOICES`, `packages/ui/src/layouts/registry.ts` `LAYOUTS`) and one in
  Go (`LayoutSlugs`, `ThemeIDs`); the existing Go test that compares them with the TS lists is extended to the 9
  palettes (the Go list already has them, so the server needs no new id; `current-default` stays accepted on save and
  reads as `default`).

### 3.3 Storage, API, migration (Go side, group G4)
- No new endpoint, no new column, no openapi change (so no regenerated `api.gen.go`/`client.gen.go`).
- `preferences.go`: `DefaultPreferences = {Layout: "current", Theme: "default", ...}` (was bulletin); `withoutRemovedChoices`
  maps unknown layout to `current`. Comment cites D461.
- New migration `apps/controller/internal/store/migrations/00062_look_reset.sql` (number checked at build time: next
  free after the base's highest):
  ```sql
  -- +goose Up
  -- LOOK259 / D461: Themes as CSS (D442) give every layout every view; a look saved before it resets once to the
  -- default Theme (Terminal + default colours). Mode, text size and graphs are kept.
  UPDATE user_preferences SET layout = 'current', theme_id = 'default';
  -- +goose Down
  SELECT 1; -- the old choices are not kept; nothing to restore
  ```
  The store is SQLite (`goose.DialectSQLite3`): no column-default change (SQLite cannot alter a default; the service always
  writes `layout`, so the 00055 default `current` is already right). Goose runs it once per database: one reset.
- Go tests (`internal/auth/preferences_test.go`, `internal/store/authstore_test.go`): new cases "no record reads Terminal
  + default", "a record saved as bulletin/radar reads current/default after migration 00062", "mode/text size/graphs
  survive the migration". Existing cases that assert `bulletin` as the default (e.g. `preferences_test.go:73`) are owner-changed by D461 (assertion
  replaced by `current`, not loosened; PR body cites D461).

### 3.4 Browser side (group G4)
- `lookPreferences.ts`: the mirror record gains `v: 2`. A mirror without `v: 2` is dropped, never sent to the server
  (unlike `OLD_LOOK_KEYS`, which are sent once: those keys are removed without sending, too, since D461 resets them).
- `theme-init.js`: reads the mirror only when `v === 2`; fallback layout `current`, scheme `default` -> Terminal Dracula.
  `themeInit.test.ts` gets the old-mirror case (ignored) and the v2 case (painted).
- `registry.ts`: `DEFAULT_LAYOUT_SLUG = 'current'` (D461 over D326; Q7.4).
- `playwright.config.ts:91` injects `{ layout }` as `crsp.look`: becomes `{ v: 2, layout }` in the same group, so
  `E2E_LAYOUT=bulletin` runs keep their layout (check that `loadLook` with an empty server record keeps the injected
  mirror; if it does not today, nothing changes).
- `applyLookRoot` (`layouts/index.ts:66`) stays the one root writer: class `layout-<x>`, `data-layout`, `data-theme-id`,
  `data-theme-name`, `data-pal` (scheme mapping copied from prototype `applyThemeRoot`: `terminal-*` -> name terminal +
  pal; `<slug>-default` -> name terminal, no pal; else name = id).

### 3.5 The picker (D459, group G4)
- `LookSettings` (component 96) keeps its rows; the first two become **Layout** (component 94 Layout picker: list of the
  10 layouts with their `Preview` picture) and **Colour scheme** (component 95 theme choice list: 22 schemes, grouped
  "Colour themes", "Terminal palettes", "Layout palettes"). Each pick applies at once to the whole page (live preview =
  the real page, since a Theme is root attributes only) and saves; the existing "Saving / Saved / Could not save"
  line stays. No new component; built only from shared parts (`ChoiceList`/radio rows already used by 94/95, `Tabs` none).
- A small line under the two lists names the Theme: "Theme: Terminal · Dracula" (prototype `themeName`).
- Picking a layout does NOT change the scheme (prototype switcher did, review-only). Q7.4.
- One-time notice after the reset? D461 says reset, not tell. Proposal: none (CORE-5 calm); Q7.7.

### 3.6 Words for `content` (next-version content.md, "Look picker words (LOOK259)")
- Row titles: *Layout*, *Colour scheme*.
- Layout names: *Terminal, Radar, Bulletin, Phosphor, Neon, Gate Board, Prompt, Mission Control, Pixel, Worksheet*
  (existing words, listed once here).
- Scheme groups: *Colour themes*, *Terminal palettes*, *Layout palettes*; palette names *{Layout} palette* (e.g. *Radar
  palette*, *Phosphor CRT palette*), *Default colours* for `default`.
- Theme line: *Theme: {layout} · {scheme}*.
- Row hints: Layout *How the console is drawn. Every layout shows the same pages.*; Colour scheme *The colours. Any scheme
  works with any layout.*
- View tabs (section 2): *Steps, Board, Radar, Tree, Table, Pool map, Gates, Telemetry, Yard, Session, Worksheet*.
- Account: *Signed in to GitHub*, *GitHub sign-in ended* (dot labels).

## 4. Build groups (parallel cloud agents)

Task ids are proposals (orchestrator assigns): G0 LOOK260, G1 LOOK261, G2a LOOK262, G2b LOOK263, G3 LOOK264, G4 LOOK265.
All branch from the integration branch AFTER G0 is committed there (DL-45). Every agent: Sonnet, effort medium, cloud;
setup per `docs/work/agent-common.md` (Node 24, gitleaks, pnpm install, docs scripts ~5 min).

**Files no group edits** (the orchestrator rebuilds them at the join): `docs/index.html`, `docs/llms.txt`,
`docs/features/index.md`, `docs/architecture/decisions.md`, `docs/docs-map.json`. Each group still runs `docs_index.py
build` before its pushes (pre-push needs it) but the join takes main's version and rebuilds once.
**One owner per shared list file**: `scripts/design/layout.known.json` and other `*.known.json` -> G2a only (others name
entries in their report). `packages/ui/src/ui.css` -> G0 only. `docs/design-system/next-version/*` -> G0 only (all
entries written up front, section 5); a group that needs a new word asks the orchestrator, never edits content.md.

### G0 Shared contracts (lands FIRST, alone) - LOOK260
Owns: `packages/ui/src/layouts/registry.ts` (LayoutInfo trimmed to slug, rootClass, Preview, theme; `LAYOUTS` in
prototype order; every layout's `Frame` = the Terminal frame with every `FrameExtras` switch on except `commandLines`
and `logo` - prototype `sharedLayout.tsx`, one line per layout; files are NOT deleted yet), `packages/ui/src/themes.ts`
(`SCHEME_CHOICES`, `SchemeId`), `packages/ui/src/layouts/visuals.ts` key type only (`PictureId` = the 11 ids; entries
unchanged), `packages/ui/src/ui.css` (import order, section 1.2), the new shared CSS files copied verbatim from the
prototype (`layouts/view-vars.css`, `topbar-logos.css`, `topbar-rules.css`, `topbar.css`, `rail.css`, `spacing.css`,
`page-start.css`, `motion.css`), `scripts/design/topbar-logos.py` (generator, from the prototype's), the `HeaderLive`
context type (`packages/ui/src/components/FrameExtras.tsx`: type + provider only), `TAB_WORDS` additions
(`apps/controller-console/src/screens/crsp/common/words.ts`), `docs/features/web-console/spec.md` (section 5),
`docs/design-system/next-version/*` (section 5), parity kit scope `themes` (`scripts/design/parity/presets.ts`,
`run.ts`, `.github/workflows/parity.yml` input text, `e2e/tests/web-console/parity.spec.ts` new test case only).
Steps: 1 registry + themes types; 2 frame switch; 3 CSS copies + ui.css; 4 words, spec, design-system next-version;
5 parity scope; 6 docs build/check, push.
Tests: `registry.test.ts` (new: every layout mounts the same Frame; LAYOUTS order), parity.spec new case (`themes` scope
= 10 layouts x every page x 360/393/1300). Existing registry tests that assert a layout's own Frame or `numberKeys`
flag are owner-changed by D442 (assertion replaced by "same frame for all", PR body cites D442).
Local checks: `pnpm --filter @crsp/ui test`, `pnpm --filter controller-console test`, tsc, eslint, docs_check --strict.
ETA: setup 5 + work 45 (registry/themes 10, frame switch 5, CSS copies + imports 10, words/spec/design-system 15,
parity scope 5) + checks 20 (two vitest suites ~8, tsc/eslint 4, docs 2, pre-push ~6) = **70 min**.

### G1 One frame and the top bar (TSX) - LOOK261 (after G0)
Owns: `packages/ui/src/components/Shell.tsx` (Header: controls right, order version, Commands, account; live slot
before version; no role; UserMenu icon + GitHub dot), `components/Icon.tsx` (`person`), `components/FrameCrumb.tsx`,
`components/layout.tsx` (PageHeader: live mark to the header slot, no lead/command line unless `article`),
`components/FrameExtras.tsx` (delete `logo`, `role` bits, provider wiring), `components/components.css` (dot colour,
`scrollbar-gutter`; the ONLY non-layout CSS this port touches), `layouts/current/Frame.tsx` (the one frame),
delete `layouts/{bulletin,gates,mission,neon,phosphor,pixel,prompt,radar,sheet}/Frame.tsx` and the frame-only exports of
`gates/parts.tsx`, `mission/parts.tsx` (KEEP `Seg`: G3's Telemetry imports it), `layouts/lazy.tsx` (no Frame chunk,
no `screens` wrapping), `layouts/index.ts`, every per-layout frame test `layouts/*/*.test.tsx` and `layouts.test.tsx`,
`oneBreadcrumb.test.tsx`, `components/link-frame.test.tsx`, `apps/controller-console/src/shell/**` (Shell, header.test),
`apps/controller-console/src/App.tsx`, Help article pages (pass `article`), `e2e/tests/web-console/topbar.spec.ts`,
new `e2e/tests/web-console/page-start.spec.ts`.
Steps: 1 Header/UserMenu/Icon; 2 live slot + PageHeader; 3 FrameCrumb; 4 delete frames, move frame assertions;
5 topbar.spec to the owner's 09 Dec rule; 6 page-start.spec; 7 push after each.
Tests to add/update: topbar.spec (still 10 layouts x 360/393/1050/1300, now: Commands left of account, controls box ends
at header right +-1 px, account has icon, dot `data-github`, no role text, no "CI Runners Shared Pool", logo height >=
original; CRSP792 order assertion replaced per owner, Q7.1); page-start.spec (every page header: one title mark, mark
inside the title box top/bottom +-1 px, no lead under a non-Help title, no command line, live chip inside header before
version; 10 layouts x 393/1300 over 6 pages); header.test (order, icon, no role); oneBreadcrumb (1-2 steps none, 3 shown).
Proof rule for each deleted per-layout frame test: PR body table "old test -> shared test that now covers it".
Local checks: ui + console vitest, tsc, eslint, `topbar.spec` + `page-start.spec` via the cloud e2e gate recipe.
ETA: setup 5 + work 130 (Header/UserMenu 20, live slot 20, FrameCrumb 5, delete 9 frames + move ~9 test files 50,
topbar.spec 15, page-start.spec 20) + checks 35 (vitest 10, tsc/eslint 5, branch gate with e2e ~15, pre-push 5) = **170 min**.

### G2a Looks, part A: Terminal, Radar, Bulletin, Phosphor, Neon + shared CSS - LOOK262 (after G0)
Owns: `layouts/current/{current,screens}.css`, `layouts/radar/*.css`, `layouts/bulletin/**/*.css`,
`layouts/phosphor/phosphor.css`, `layouts/neon/neon.css`, and after G0 the shared files `view-vars.css`,
`topbar-logos.css`, `topbar-rules.css`, `topbar.css`, `spacing.css`, `page-start.css`, `motion.css`;
`scripts/design/*.known.json`; `e2e/tests/design-layout.spec.ts`.
Steps per layout: 1 append the prototype's `themes/<x>.css` (LOOK240 look + LOOK258 topbar); 2 re-key that layout's view
selectors `.layout-<x> .view` -> `:root .view` (selector list from prototype commit cf628c3c, applied to main's text);
3 delete selectors of the removed Frame DOM (grep each class in `packages/ui/src` + `apps/`; a class with no TSX user
goes); 4 compare with the prototype at 360/393/1300 (section 6); push.
Tests: no-app-CSS scan, `design-layout.spec.ts` DOM layout at 360/393/1300 for the 5 layouts (E2E_LAYOUT loop in
the gate, not in the spec), contrast test (`scripts/design/contrast.test.ts`) for the 9 layout palettes under every
layout; no `*.known.json` entry added, fixed entries removed.
ETA: setup 5 + work 110 (5 layouts x 18 + shared files 20) + checks 25 (scans 5, DOM layout 3 widths x 5 layouts ~12,
pre-push 8) = **140 min**.

### G2b Looks, part B: Gate Board, Prompt, Mission Control, Pixel, Worksheet + rail - LOOK263 (after G0)
Owns: `layouts/gates/**/*.css`, `layouts/prompt/**/*.css`, `layouts/mission/{mission,font}.css`,
`layouts/pixel/**/*.css`, `layouts/sheet/*.css`, `layouts/rail.css`.
Steps, tests, checks: as G2a for its 5 layouts (+ rail at >= 1050 px for gates, mission, sheet). Known-list entries it
fixes or finds go in its report for G2a/orchestrator.
ETA: setup 5 + work 110 (5 x 18 + rail 20) + checks 25 = **140 min**.

### G3 Shared views (TSX) - LOOK264 (after G0)
Owns: `apps/controller-console/src/screens/crsp/common/{views.tsx,VisualBody.tsx,BoardVisual.tsx(new)}`,
`screens/crsp/pool/runs/RunsLivePage.tsx`, `screens/crsp/pool/jobs/JobsLivePage.tsx`, `poolPages.test.tsx`,
`packages/ui/src/layouts/visuals.ts` entries, `visuals.test.tsx`, `plainVisual.tsx`, every `layouts/<x>/visual.tsx`,
`layouts/<x>/overview/**/*.tsx`, `bulletin/pool/*.tsx`, `gates/Trace.tsx`, `pixel/{Sprite.tsx,bitmaps.ts}`,
`registry.ts` `OVERVIEW_ONLY` removal (one hunk; G0 leaves a `// G3` marker), new `layouts/pixel/yard.test.tsx`,
new `layouts/mission/telemetry.test.tsx`, new `e2e/tests/web-console/pool-views.spec.ts`.
Steps: 1 PICTURE_VIEWS + useView (old `?view=visual` -> radar); 2 BoardVisual; 3 visuals keyed by picture id;
4 Overview templates: keep what a view imports, delete the rest with proof; 5 tests; 6 spec.
Tests: section 2 list; nothing deleted without the proof line.
ETA: setup 5 + work 95 (views/useView 20, BoardVisual 10, visuals rekey 15, overview cleanup 20, unit tests 15, e2e
spec 15) + checks 30 (vitest 10, tsc/eslint 5, gate with pool-views.spec ~10, pre-push 5) = **130 min**.

### G4 Look picker, reset, Go - LOOK265 (after G0)
Owns: `apps/controller/internal/auth/preferences{,_test}.go`, `internal/store/migrations/00062_look_reset.sql`,
`internal/store/authstore_test.go` (new case), `apps/controller-console/src/shell/{lookPreferences.ts,ThemeApplier*}`,
`apps/controller-console/public/theme-init.js`, `src/themeInit.test.ts`, `screens/settings/{Settings.tsx,Settings.test.tsx}`,
`packages/ui/src/components/LookSettings.tsx`, `settings-shared.test.tsx`, `packages/ui/src/layouts/index.ts`
`applyLookRoot` (G4 edits only the body of `applyLookRoot`; G1 edits only the exports of `index.ts`), `playwright.config.ts:86-92`, `e2e/tests/web-console/{default-theme,
terminal-palettes}.spec.ts`, new `e2e/tests/web-console/look-picker.spec.ts`.
Steps: 1 Go default + migration + tests; 2 mirror v2 + theme-init; 3 applyLookRoot scheme mapping; 4 LookSettings two
pickers; 5 specs (look-picker: pick each layout keeps scheme, pick scheme keeps layout, reload keeps both, old mirror
ignored, Theme line words; default-theme: Terminal + Dracula for a new user - assertion changed per D461).
Local checks: `GOTOOLCHAIN=go1.27.4 go test -race ./apps/controller/internal/auth/... ./apps/controller/internal/store/...`,
golangci-lint on touched packages, vitest ui + console, e2e via gate.
ETA: setup 8 (Go toolchain) + work 85 (Go 25, mirror/theme-init 15, applyLookRoot 10, picker 20, specs 15) + checks 30
(go test -race 8, lint 5, vitest 8, gate e2e ~10) = **125 min**.

### Order and timeline (durations from the real start T of G0)
- T+0 G0 starts; T+70 G0 pushed to the integration branch (shared contracts committed, DL-45).
- T+75 G1, G2a, G2b, G3, G4 start together (5 cloud agents, disjoint files).
- T+245 slowest (G1, 170 min) done; G2a/G2b T+215, G3 T+205, G4 T+200.
- Join + orchestrator rebuild of generated docs + branch gate: ~30 min -> T+275.
- Parity pass (section 6, 10 layouts x pages x 3 widths) ~45 min -> T+320; fix waves budget 2 x 60 min (last port took 6
  waves; the parity kit now runs per wave, so the plan budgets 2 and reports the rest as they come) -> T+440.
- Ready PR (RELEASE-n), full CI ~25 min -> merge on green ~T+465. Shown to the owner as clock times when T is known.
Collisions to watch at the join: `registry.ts` (G0 then G3 hunk), `layouts/index.ts` (G1 exports, G4 body),
`mission/parts.tsx` (G1 keeps `Seg`), layout CSS classes G1 deletes from DOM vs G2 deletes from CSS (G2 greps after
G1's branch is visible; any leftover dead selector is a join fix, not a revert).

## 5. Spec and design-system changes (written by G0, before the build wave)

### 5.1 Feature spec `docs/features/web-console/spec.md`
- 4.0 The shell: one frame for every layout (D442); the top bar: CRSP logo (layout's mask), controls box at the right in
  the order version, Commands, account (icon + GitHub dot, no role text); the live mark in the top bar before the
  version, drawn like it; crumb only from the third step; menu -> section tabs 8 px, tabs -> title 16, title -> page tabs
  16, page tabs -> view tabs 12; scroll bar room always kept; every page title has the title mark; no description or
  command line under a page title (Help articles keep their lead).
- 4.6 Pool: Runs and Jobs show the same 13 view tabs in every layout (section 2 list and order), `?view=` keeps the choice.
- 4.9a Settings, Look: rewritten: "Theme = Layout + Colour scheme, both CSS only; a layout or scheme never changes page
  content" (D442); two pickers with live preview (D459); the 22 schemes; default Terminal + default colours (D461,
  replaces D326 Radar and CRSP558 Bulletin defaults); saved choices reset once on the update (D461).
- Change notes (one file per task, so groups never collide), e.g.
  `python3 $D/docs_fold.py note --doc features/web-console --task LOOK260 --change minor --text "Themes as CSS: one frame, every view in every layout, Layout + Colour scheme pickers, look reset to Terminal (D442, D458-D461)"`;
  LOOK261 (top bar, title mark, no lead under titles), LOOK264 (13 views), LOOK265 (pickers, reset). G2a/G2b: `Docs: none,
  CSS of the look already specified in LOOK260`.
- `docs/architecture/` ADR for D442 (Theme = root attributes, one frame): added by G0 as a decision record source
  (not the generated `decisions.md`).

### 5.2 Design system `docs/design-system/next-version/` (highest released: v5), each with a CHANGES entry
| Change | File | ID | Entry |
|---|---|---|---|
| Theme = Layout + Colour scheme, CSS only; a layout never changes content, DOM or words | ux-rules.md | **UX-120** (new) | C331 |
| Every page title carries the title mark (title box only, even, never clipping glyphs); no description/command line under a page title, Help article lead kept | ux-rules.md | **UX-121** (new) | C332 |
| Spacing rhythm menu->tabs 8, tabs->title 16, title->page tabs 16, page tabs->view tabs 12; scroll bar gutter always kept; words never touch a button border | ux-rules.md + tokens.md (`--sp-*` as tokens of the layout, not app values) | **UX-122** (new) | C333 |
| Top bar: CRSP mask logo, controls right (version, Commands, account last), live chip before version, no role text, crumb from step 3 | components.md 1 Header/Shell entry (existing number) + UX-69 note | update | C334 |
| Account button: person icon + GitHub sign-in dot (done colour when active, needs-you when ended) | components.md user menu entry | update | C335 |
| Live mark placement in the top bar | components.md 99 Live mark | update | C336 |
| View tabs: one fixed row of 13 on Runs and Jobs, same in every layout | components.md (view tab row entry) + new component **139 Picture views** (the list of shared pictures, each one part) | new 139 | C337 |
| Look settings: Layout picker (94) + Colour scheme list (95) with live preview; Theme line | components.md 96 (update), 94, 95 | update | C338 |
| Words: section 3.6 list | content.md "Look picker words (LOOK259)" + "Pool view words (LOOK259)" | content | C339 |
| Layout CSS rule: a layout file may key only on `:root[data-layout=<x>]` / `.layout-<x>` and shared classes; no layout DOM | ux-rules.md UX-120 note + guard idea (G2 adds a scan only if cheap; else "Guard: none yet") | with UX-120 | C331 |
IDs are the next free ones on the base (UX-119, component 138, C330 are the highest today); G0 re-checks them at build.
After editing next-version: `python3 $D/design_system.py visuals next-version --apply`.

## 6. Parity checklist (before READY; the last port needed 6 fix waves)

Tool: `scripts/design/parity/` (presets.ts table, run.ts, parity.run.ts, report.mjs, workflow `parity.yml`). G0 adds the
scope **`themes`**: prototype side = the LOOK258 prototype at `/themes-css/?layout=<x>&scheme=<default of D461>&page=<p>`
(pause/fixed clock as the kit requires; the themes-css demo uses fixtures, so `t` is fixed by the demo), console side =
the built console with the look set by the mirror `{v:2, layout:<x>, theme:'default'}`. Run: `gh workflow run parity.yml
--ref <join branch> -f scope=themes` (one run, CI), report = side-by-side PNG pairs + pixel diff % + DOM box diff.

Matrix: 10 layouts x every console page in the prototype's page list (Overview, Pool Runs/Jobs + each of the 13 views on
Runs, Run, Job, Repositories, Machines, Machine, Setup pages, Analytics pages, Doctor, Settings Look, Help index + one
article) x 360 / 393 / 1300 px. Sizes: ~10 x ~30 x 3 = ~900 pairs; the run shards by layout.

Compare per pair (pass = all true; any miss is a fix-wave item with the pair id):
1. Top bar: logo shape and height, controls box right-aligned, order version/live/Commands/account, one row at 1300,
   wraps as one group at 360/393, nothing outside the header box, focus ring.
2. Menu: numbers spaced from words, lit item, Phosphor single bar, Bulletin `[n]` menu fits one row at 838, rail at
   >= 1050 for Gate Board, Mission Control, Worksheet.
3. Page start: title mark position/size/colour, no lead or command line (except Help article), crumb only on 3+ steps.
4. Rhythm: the four gaps 8/16/16/12 +-1 px (DOM boxes, not pixels).
5. Views: the 13 tabs in order, the picture draws in that layout (not empty, no overflow past the page).
6. Colours: every pair uses the scheme tokens only (no hard colour: no-app-CSS scan + contrast test).
7. No horizontal scroll at 360; scroll gutter kept (menu wraps the same on a short and a long page).
8. Reduced motion: animations stilled (one pair per layout with `prefers-reduced-motion`).
Also a human pass (not testable): one frame with its siblings, words read as a person says them, next action obvious.

Exit rule: READY only when the `themes` scope shows 0 open items or each remaining item is an owner-accepted
difference listed in the PR body; the DOM-layout and wizard-free enforcement kit is green at 360/393/1300.

## 7. Risks and open questions for the owner

Questions (the orchestrator asks them all at once):
1. **Top bar order vs RELEASE-140.** CRSP792 (in #969) ships controls LEFT, order version, user, Commands, and its
   `topbar.spec.ts` asserts it. Your 09 Dec prototype requests: controls box RIGHT, order version, Commands, account last.
   The port changes those assertions to the newer rule. Confirm the prototype order wins?
2. **Overview templates.** Six layouts (Bulletin, Radar, Gate Board, Pixel, Prompt, Worksheet) have an Overview template
   that is not on screen today and is not in the prototype. Delete them (their pictures live on as Runs/Jobs views), or
   make any of them a view of the Overview page?
3. **Words under page titles.** The prototype hides the description and the command line with CSS. The port removes them
   from the page (no hidden words for screen readers). Any page besides Help articles that keeps its lead?
4. **Defaults.** "Default colours" = Terminal Dracula (today's Terminal default)? Does D461 also change the default for new
   users from Radar (D326) to Terminal? Picking a layout keeps the current scheme (prototype switcher switched to the
   layout's own palette): OK?
5. **13 view tabs on a phone.** At 360 px the row wraps to 3-4 lines (as in the prototype). Keep the wrap, or a select
   on phones?
6. **Bundle size.** One frame means all ten layouts' CSS loads up front (~13.6k lines today, split per layout chunk).
   Keep per-layout CSS chunks (loaded on pick), or one CSS file?
7. **Reset notice.** After the reset, show a one-time line in Settings > Look ("Your look was reset to Terminal")
   or nothing?
8. **What the reset covers.** Only layout + colour scheme (plan), or also mode, text size and graphs?
9. **Per-layout Pool > Jobs behaviour.** Gate Board opens Jobs on the list of jobs (`jobsFirst`), Terminal has a
   Jobs/Runs choice (`jobsView`), others list runs. D442 makes it one behaviour: which one (prototype = Terminal's)?
10. **Release base.** Build on main after #969 merges (plan), or start now on CRSP790-integration?

Risks:
- R1 Conflict with RELEASE-140's topbar work: G1 replaces CRSP792's per-layout logos and order; if #969 is not merged
  first, the join has double conflicts. Mitigation: start the wave after #969 merges (Q10).
- R2 CSS specificity: layout CSS re-keyed to `:root` can now leak across layouts (a Bulletin view rule meant for
  Bulletin only). Mitigation: only view selectors re-keyed, frame selectors stay `.layout-<x>`; parity runs every
  layout x every view.
- R3 Dead CSS after deleting nine frames (~3-5k lines) left behind or deleted too eagerly. Mitigation: G2 greps every
  class against TSX after G1's branch is visible; coverage via DOM-layout spec.
- R4 Test count drops when per-layout frame tests go. Mitigation: proof table per deleted test; per-layout look checks
  move to e2e/parity; vitest total in each PR body (before/after).
- R5 `text-box: trim-both` (title mark) needs a recent Chromium; Playwright's cloud Chromium 1243 must support it, else
  the mark fallback (padding) must look the same. Check in G1.
- R6 The live chip via context instead of the prototype's portal: one more render path; covered by page-start.spec.
- R7 Server default mismatch today (server Bulletin vs console Radar) disappears with D461; old clients during rollout
  read `current` from the server; harmless.
- R8 Parity effort: ~900 pairs; fix waves may exceed the 2 budgeted (last port: 6). Shown as clock times per wave.
- R9 e2e `E2E_LAYOUT` injection key change (`v:2`) must land with G4 or every Bulletin guard shard runs as Terminal.
