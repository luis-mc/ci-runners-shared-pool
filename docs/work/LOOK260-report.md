# LOOK260 report: Themes as CSS port, group G0 (shared contracts)

Branch `LOOK260-contracts` (from `origin/LOOK240-integration`), draft PR #971 to main. Plan: LOOK259 section 4 G0.

## Done (steps 1-6)
1. `layouts/registry.ts`: every `LAYOUTS` entry = shared frame (`layouts/sharedFrame.tsx`: Terminal frame, `headerFacts` + `listBoard`, no `commandLines`, no `logo`), `numberKeys`, `statTile`, `headerNeeds` on; no `screens`, no Jobs flags (D467, D474); one default scheme `terminal-dracula` for every layout; Preview is the only lazy part (`layouts/lazyPreview.tsx`). `LAYOUTS` in the prototype order (`LAYOUT_ORDER`); `LAYOUT_SLUGS` keeps the server's order (the Go test compares it). `// G3` marker left where `OVERVIEW_ONLY` was. Deprecated fields stay in `LayoutInfo` for G1/G3 to delete. `themes.ts`: `SCHEME_CHOICES` (21) + `default` = 22 ids, `SchemeId`, `resolveSchemeId`, `DEFAULT_SCHEME_ID`. `visuals.ts`: `PICTURE_IDS`/`PictureId` (key type only; `VISUALS` still keyed by slug). `FrameExtras.tsx`: `HeaderLive` context + provider + hook.
2. Shared CSS copied verbatim from LOOK258 `themes/` (view-vars, topbar-logos, topbar-rules, topbar, rail, spacing, page-start, motion) and `ui.css` import order. `scripts/design/topbar-logos.py` regenerates `topbar-logos.css` byte for byte (header path only differs; the Bulletin banner shape is kept as a constant in the script because the prototype's CSS had it hand-added).
3. Words: `TAB_WORDS` +11 view names. Spec 4.0, 4.6, 4.9a, 10 (D442, D458-D461, D466-D475); design-system next-version UX-120..122, components 139 + amendments, tokens, content ("Look picker words", "Pool view words"), CHANGES C331-C340; ADR 0009; change note `features/web-console/changes/LOOK260.md`.
4. Parity scope `themes` (presets.ts, run.ts, parity.yml input text and prototype pin LOOK258 203692ea, parity.spec.ts new case, parity-presets.test.ts).

## Owner-changed assertions (replaced by equally strict ones)
D442/D467/D474: registry.test.ts (new: same Frame for all, flags, order), lazy.test.tsx registry case, bulletin/gates/pixel.test.tsx registry-flag cases, Shell.test.tsx (numbered menu in every layout), radarScreens.test.tsx (shared frame, `.radar-top` absent), bundle-size.test.ts + vite.config.ts (layout chunk = Preview). D461/D469: registry.test.ts and ThemeApplier.test.ts (`terminal-dracula` for any layout, no saved scheme), Settings.test.tsx (picker order).

## Not done on purpose (other groups)
- `DEFAULT_LAYOUT_SLUG` stays `radar` (G4 flips it with Go default and migration).
- Frame files, `lazy.tsx`, `lazyLayout` stay (G1). Terminal frame still injects its React logo (G1 removes `logo`).
- D471 (layout CSS in per-layout chunks) is not built: CSS is still one stylesheet (`cssCodeSplit: false`). Needs an owner group.
- `D475` text is not in this repo (decisions.json stops at D80); the spec records it by number only.
- The `themes` parity run (`gh workflow run parity.yml -f scope=themes`) not run yet; report.mjs unchanged (pixel diff / DOM box diff are the plan's section 6, to check at the join).
