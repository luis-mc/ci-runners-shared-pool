# LOOK286 / LOOK287 report (RELEASE-153)

Status: in progress (code, unit tests, docs done; e2e and gate running).

Branch `LOOK286-look-settings-fix`, from `origin/OPS107-push-check-matches-ci` (OPS107, PR #990).

## LOOK286: the scheme sticks; a layout brings its own scheme

- `packages/ui/src/layouts/registry.ts`: each layout's `theme` is its own `<slug>-default` (`defaultThemeAlias`);
  Terminal's `current-default` paints Terminal Dracula (D469). `resolveLook` paints the layout's own scheme for
  `default`, a missing or an unknown value; a picked scheme paints under every layout.
- `apps/controller-console/src/shell/lookPreferences.ts`: saves go out one after another (a promise queue), so a later
  pick never loses to an earlier save; a layout picked without a scheme brings its own and saves both; `loadLook` has a
  stale-fetch guard (a GET that started before a pick, or while a save is on its way, is not shown).
- `apps/controller-console/public/theme-init.js`: the first paint uses the same rule (no scheme: the layout's own).
- `LookSettings`: a layout pick sends `{layout, theme: <slug>-default}`.

## LOOK287 (console part): one scheme list

- One Colour scheme list of 21 (no *Default colours* entry; the three group words are gone).
- The Terminal palettes are named Green, Amber, Ice, btop, Dracula, Mocha (`SCHEME_CHOICES`, swatch names too).
- `scripts/design/themes.ts` + regenerated `packages/ui/src/tokens.css` (and `layouts/current/current.css`):
  `.ds-theme-swatch` added beside `.ds-theme-preview` in every Terminal palette rule, so a swatch draws its own palette.
- Words: design system `next-version` content.md (Look picker words), components.md 94-96, CHANGES C344.

## Docs

- `docs/features/web-console/spec.md`: Theme section, Colour scheme row, WC-D13 row.
- Change notes `changes/LOOK286.md`, `changes/LOOK287.md` (docs_fold.py note); index rebuilt; docs_check --strict 0/0.

## Tests

- ui (vitest): 142 files, 1356 passed.
- console (vitest): 186 files, 1955 passed.
- e2e (Chromium): look-picker, default-theme, terminal-palettes specs (results below when done).

## Open for the owner

- A layout palette swatch (`<slug>-default`) still draws the colours of the page in force, not its own: those colours
  live in each layout's own `*.tokens.css`, scoped to `:root.layout-<slug>` and loaded only with that layout (WC-D15).
  Out of this brief (tokens.css only); a follow-up would scope them to `.ds-theme-swatch` too.
