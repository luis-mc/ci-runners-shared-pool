# console-concepts

LOOK76 review prototypes: ten console design concepts that show the same demo pool through eight screens, each standing for one real page. Review only, never shipped. A plain client-rendered Vite + React 19 app, modelled on `apps/web-concepts` of CRSP429.

## Run it

```
pnpm install
pnpm --filter console-concepts dev        # http://localhost:4180 (strict port)
pnpm --filter console-concepts typecheck
pnpm --filter console-concepts build      # tsc, the no-copy lint, then vite build
```

- Round three (LOOK78, see `V3-BRIEF.md`): `/` is the gallery of nine layouts; `/l/<layout>/<screen>` is a layout on a screen. Layouts: `classic`, `bulletin`, `mission`, `phosphor`, `radar`, `poolmap`, `pulse`, `neon`, `gates`, each in `src/layouts/<slug>/` with `index.tsx` and `theme.ts` (its default theme). Screens: the eight below and `ux` (Settings > UX, key 9), where layout, theme (the layout's own and the twelve console themes, `src/themes.ts`), mode, graphs and text size are chosen and saved at once. The shell sets the theme as the `--t-*` variables (and the console's `--ds-color-*` tokens, derived from them) on the page root. The older text below describes round two and is kept for the data layer.
- `/` (round two): ten cards with name, bet and range.
- `/c/NN/<screen>` (round two, gone) was a concept on a screen. Screens: `overview`, `machines`, `machine`, `pool`, `jobs`, `repositories`, `suggestions`, `add-machine`. The wizard shows a state with `?state=first-run|running|done|failed`.
- A fixed review bar (bottom centre) holds previous and next concept (same screen), the eight screens, the gallery and a Dark / Light switch. Keys: `[` and `]` change concept, `g` gallery, `1` to `8` screens, `m` dark or light.
- The theme is Terminal Dracula, dark by default, with its own light mode. The tokens come from `@crsp/ui` (`ui.css`, `applyThemeChoice`); the choice survives a reload.

## The real menu

The shell shows the real console navigation, read from `apps/controller-console` (`Shell.tsx`, `SetupLayout.tsx`, `PoolSection.tsx`, `App.tsx`) and held as data in `src/data.ts` (`nav`). A concept gets it as `ConceptProps.nav`: seven areas (Overview, Setup, Pool, Doctor, Analytics, Settings, Help), the sub-pages of the current area (Setup, Pool, Analytics and Settings have a second row), the real breadcrumb, the header words, `nav.keys` (the key hints of the real bar: `/ search`, `Enter open`, `? keys`, `j / k Move`), `nav.commands` (the command palette: the areas, Add a machine, Add runners, Turn on the pool) and `nav.subLabel`. Pages the prototype lacks are shown inert (`href: null`, `aria-disabled`).

| Screen         | Real page                                              |
| -------------- | ------------------------------------------------------ |
| `overview`     | Overview `/`                                           |
| `machines`     | Setup > Machines `/setup/machines`                     |
| `machine`      | Setup > Machines > one machine `/setup/machines/:id`   |
| `pool`         | Pool > Overview `/pool`                                |
| `jobs`         | Pool > Jobs `/pool/jobs`                               |
| `repositories` | Setup > Pool setup `/setup/pool`                       |
| `suggestions`  | Analytics > Suggestions `/analytics`                   |
| `add-machine`  | Setup > Machines > Add a machine `/setup/machines/add` |

Each screen mirrors its real page section by section: titles, table columns, buttons and sentences were copied from `apps/controller-console/src/screens` (`REAL-CONSOLE.md` describes the pages). The page data is `data.pages`, `data.overview` (with the slot chart `timeline`), `data.machinesList`, `data.machinePage` (nine sections), `data.pool`, `data.jobsList`, `data.repoSetup`, `data.suggestions` and `data.wizard` (types in `src/pages.ts`). Nothing in a page is invented: a label the real page has is used as is.

`cli` strings: where the crsp command line has an equal read-only command, a screen (`data.pages[screen].cli`), a section (`SectionHead.cli`, a chip's `cli`) or a menu item (`NavSubItem.cli`) carries it (`crsp machine list`, `crsp job list`, `crsp job list --state queued`, `crsp job list --state running`, `crsp history`, `crsp repo list`, `crsp repo list --pool on`, `crsp repo list --pool off`, `crsp runner list`, `crsp doctor`). It is left out where the command line has none (Overview, Machine, Analytics). A concept may show it as the command that produced a section.

Concepts 1 to 8 keep it as a top menu with the sub-page row under it; 9 and 10 may present it their own way but show the same names (CONCEPT-BRIEF.md). The gallery and the review bar show each screen's real place and path. `/baseline/<screen>` is the plain shell.

## Files

| File                                      | Holds                                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/data.ts`                             | The one typed data and words layer: the demo pool, `ui` words, `fmt` helpers, all types.         |
| `src/pages.ts`                            | The page data of the eight screens (types and builder), over the demo pool.                      |
| `src/screens.ts`                          | `SCREEN_IDS`, `SCREENS`, `ScreenId`, `ConceptProps` (with `nav`), `buildNav`.                    |
| `src/concepts/registry.ts`                | Ten slots `c01` to `c10`: `{ id, num, name, bet, range, load }`.                                 |
| `src/concepts/cNN/index.tsx`, `style.css` | One concept. Today a stub (`src/concepts/Stub.tsx`) over the shared plain baseline.              |
| `src/baseline/`                           | The plain baseline every stub shows, all eight screens in the real shell. Never edited.          |
| `src/kit/`                                | Only what all ten share: the theme switch, fonts, focus ring, skip link, reset. No visual parts. |
| `scripts/no-copy.mjs`                     | Fails the build when a concept holds visible words.                                              |

## Rules for a concept

1. Replace only your own `src/concepts/cNN/index.tsx` and `style.css` (more files inside your folder are fine). Edit nothing else, not even the registry.
2. Render all eight screens from `ConceptProps`: `overview`, `machines`, `machine`, `pool`, `jobs`, `repositories`, `suggestions`, `add-machine`, every section of each (read `/baseline/<screen>`), with real headings, tables and links. Show every wizard state from `wizardState`.
3. Words come only from `src/data.ts` (`ui`, and the data itself). The no-copy scan fails on any other visible word.
4. Dark and light both work. Start from the `--ds-*` tokens. A concept whose idea is its palette or its surface steps may define its own `--cNN-*` variables in its `style.css`, for dark and for light, under its root class.
5. Text and controls reach AA contrast in both modes.
6. Everything is reachable by keyboard with a visible focus ring.
7. No sideways scroll of the page at 360, 393 and 1300 px.
8. No native scroll bar inside a page: hide it and draw your own, or fold the content.
9. Motion is subtle and off under `prefers-reduced-motion`.
10. No new dependency. Fonts are Inter and JetBrains Mono, loaded by the kit.
11. The root is `.cNN`: put every selector under it.
