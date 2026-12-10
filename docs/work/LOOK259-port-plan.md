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
