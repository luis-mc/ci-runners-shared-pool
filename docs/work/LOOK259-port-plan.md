# LOOK259: port plan for LOOK240 (Themes as CSS) into the console

Status: in progress. Plan only, no product code.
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
  ALTER TABLE user_preferences ALTER COLUMN layout SET DEFAULT 'current';  -- only if the dialect allows; else skip
  -- +goose Down
  SELECT 1; -- the old choices are not kept; nothing to restore
  ```
  (SQLite and Postgres both? check `store` dialect at build; goose runs it once per database, so a reset happens once.)
- Go tests (`internal/auth/preferences_test.go`, `internal/store/authstore_test.go`): new cases "no record reads Terminal
  + default", "a record saved as bulletin/radar reads current/default after migration 00062", "mode/text size/graphs
  survive the migration". Existing cases that assert `bulletin` as the default are owner-changed by D461 (assertion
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
