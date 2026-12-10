# LOOK260 report: Themes as CSS port, group G0 (shared contracts)

Branch `LOOK260-contracts` (from `origin/LOOK240-integration`), draft PR #971 to main. Plan: LOOK259 section 4 G0.

## Done (steps 1-6)
1. `layouts/registry.ts`: every `LAYOUTS` entry = shared frame (`layouts/sharedFrame.tsx`: Terminal frame, `headerFacts` + `listBoard`, no `commandLines`, no `logo`), `numberKeys`, `statTile`, `headerNeeds` on; no `screens`, no Jobs flags (D467, D474); one default scheme `terminal-dracula` for every layout; Preview is the only lazy part (`layouts/lazyPreview.tsx`). `LAYOUTS` in the prototype order (`LAYOUT_ORDER`); `LAYOUT_SLUGS` keeps the server's order (the Go test compares it). `// G3` marker left where `OVERVIEW_ONLY` was. Deprecated fields stay in `LayoutInfo` for G1/G3 to delete. `themes.ts`: `SCHEME_CHOICES` (21) + `default` = 22 ids, `SchemeId`, `resolveSchemeId`, `DEFAULT_SCHEME_ID`. `visuals.ts`: `PICTURE_IDS`/`PictureId` (key type only; `VISUALS` still keyed by slug). `FrameExtras.tsx`: `HeaderLive` context + provider + hook.
2. Shared CSS copied verbatim from LOOK258 `themes/` (view-vars, topbar-logos, topbar-rules, topbar, rail, spacing, page-start, motion) and `ui.css` import order. `scripts/design/topbar-logos.py` regenerates `topbar-logos.css` byte for byte (header path only differs; the Bulletin banner shape is kept as a constant in the script because the prototype's CSS had it hand-added).
3. Words: `TAB_WORDS` +11 view names. Spec 4.0, 4.6, 4.9a, 10 (D442, D458-D461, D466-D475); design-system next-version UX-120..122, components 139 + amendments, tokens, content ("Look picker words", "Pool view words"), CHANGES C332-C341 (C331 is main's); ADR 0009; change note `features/web-console/changes/LOOK260.md`.
4. Parity scope `themes` (presets.ts, run.ts, parity.yml input text and prototype pin LOOK258 203692ea, parity.spec.ts new case, parity-presets.test.ts).

## Owner-changed assertions (replaced by equally strict ones)
D442/D467/D474: registry.test.ts (new: same Frame for all, flags, order), lazy.test.tsx registry case, bulletin/gates/pixel.test.tsx registry-flag cases, Shell.test.tsx (numbered menu in every layout), radarScreens.test.tsx (shared frame, `.radar-top` absent), bundle-size.test.ts + vite.config.ts (layout chunk = Preview). D461/D469: registry.test.ts and ThemeApplier.test.ts (`terminal-dracula` for any layout, no saved scheme), Settings.test.tsx (picker order).

## Not done on purpose (other groups)
- `DEFAULT_LAYOUT_SLUG` stays `radar` (G4 flips it with Go default and migration).
- Frame files, `lazy.tsx`, `lazyLayout` stay (G1). Terminal frame still injects its React logo (G1 removes `logo`).
- D471 (layout CSS in per-layout chunks) is not built: CSS is still one stylesheet (`cssCodeSplit: false`). Needs an owner group.
- `D475` text is not in this repo (decisions.json stops at D80); the spec records it by number only.
- Branch gate (incl. full e2e) PASS; themes parity workflow run left for the orchestrator at the join.

## Correction (gate on a tree with current CSS, 10 Dec)
The first gate pass was on an embedded console built before the CSS reached it. A re-run on the merged tree failed `pool-jobs.spec.ts` (Pool > History, 360/393/1300): the DOM-layout guard saw uneven gaps in `.ds-page` (16, 12, 32). Cause: two prototype rules in `spacing.css`: `.ds-page { row-gap: var(--sp-gap) }` (default 32 px) and the 12 px between page tabs and view tabs. They are left out of G0 (a comment in the file says why) and go to G2a with the guard's rhythm rule; no assertion or known list was touched. UX-122 and the spec keep the target rhythm (8, 16, 16, 12). The other spacing rules (menu to tabs, main start, Sheet ruler) stay.

## State vs main (10 Dec, 19:35)
The branch is NOT merged with the newest main: main's new `images/persistent_spin_test.go` takes 16 s here and the gate's unit step allows 10 s, so it fails on main itself in this sandbox and no gate can pass on a tree that holds it. The branch conflicts with main on generated docs only (`docs/index.html`, `llms.txt`, `features/index.md`, `architecture/decisions.md`); resolve by taking main's file and running `docs_index.py build` at the pin in `dev-standards.yml`. `docs/design-system/next-version/CHANGES.md` also conflicts if main added C332 or later: renumber mine (C332 to C341 now).
