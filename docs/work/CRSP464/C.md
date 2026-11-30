# Layout port (Phase C): one layout onto the shared parts

Read `common.md` first (RELEASE-88 rules). This brief is the same for all 16 layouts; your routine names your layout (slug, name, task id, branch) and your notes.

Base `origin/CRSP464-integration` at the time you start (it holds the engine, the registry, Settings > Look and the shared parts B1 to B4). Branch `<task id>-layout-<slug>`. Draft PR base `CRSP464-integration`. Other layout agents run in parallel: you touch ONLY your own folder and the lines that register you, so the joins are clean.

## What you own
- `packages/ui/src/layouts/<slug>/` : `Frame.tsx` (the layout's frame built from the shared parts), `<slug>.css` (ONE css file, every rule scoped under your root class from the registry entry), `theme.ts` (your `<slug>-default` theme: colours only, text-on-state keys `on-ok`, `on-waiting`, `on-problem`, `on-note` included), `Preview.tsx` (the picker thumbnail), tests.
- DO NOT edit `packages/ui/src/layouts/registry.ts`, `packages/ui/src/layouts/index.ts`, `docs/features/web-console/spec.md`, `packages/ui/src/ui.css` or any other file the other 15 layout agents also touch: sixteen agents editing one line conflict at every join. Instead create `packages/ui/src/layouts/<slug>/index.ts` that exports your `LayoutInfo` as `<SLUG>_LAYOUT` (shape as `TERMINAL_LAYOUT` and `CLASSIC_LAYOUT` in `registry.ts`; look at `layouts/classic/` and `layouts/current/` merged on the integration branch for the pattern: Frame, Preview, theme data, CSS) plus whatever your folder needs. The orchestrator registers your entry in `registry.ts`, imports your CSS and writes the spec line at the join. Your tests build the list themselves: `layoutOf('<slug>', [TERMINAL_LAYOUT, <SLUG>_LAYOUT])`. If the CSS must be imported by something (`ui.css`), say which line in your PR body; do not edit it.
- Your change note `docs/features/web-console/changes/<task id>.md` (`docs_fold.py note`), no edit to the spec table or the spec text; put what the spec line should say in the PR body.
- Nothing else in `apps/`; layout CSS never goes outside `packages/ui/src/layouts/` (no-app-CSS scan).

## What to build
Port the layout from the review prototype, read-only: `git fetch origin LOOK76-console-concepts` then `git show origin/LOOK76-console-concepts:apps/console-concepts/src/layouts/<slug>/...` (all files in the folder; `git ls-tree -r --name-only origin/LOOK76-console-concepts apps/console-concepts/src/layouts/<slug>`), the design sheet `apps/console-concepts/design/<slug>.md` when it exists, the theme in `apps/console-concepts/src/themes.ts`, words in `src/data.ts`, shared parts in `src/parts/`. The owner liked these layouts: NEVER change their arrangement, decoration or look (D162: Pixel sprites and bitmap face, Greenhouse plants stay as they are). Port, do not redesign.
- Build every screen from the shared `@crsp/ui` parts (Pane, StatTile, Wizard, Timeline, StepBoard, PoolTree, NeedsYou, KeyHints, the rail menu and so on). Delete every hand-rolled copy the prototype made of a shared part, including its own text-size form: component 105 (Text size choice, Look settings) replaces it (D160).
- Layout-local pieces (a map view, a grid planner, sprites) stay in your folder and use `--ds-*` tokens and the type scale (UX-111) so the Text size choice moves them.
- All words come from `docs/design-system/next-version/content.md` / the console content; no new user-visible word outside content.md (add to next-version content.md and CHANGES.md at the END of those files if you need one).
- Your default theme carries the layout's current look (named `<Name> (Default)`); layouts Pulse, Radar and Pool Map keep their own look as their named default theme (D151).

## Acceptance (the same for each layout)
- `scripts/design/no-app-css.test.ts` green; the registry test counts your slug.
- DOM layout at 360, 393 and 1300 px on every route, dark and light, at 70 %, 100 % and 130 % text (the layout matrix spec: if `e2e/tests/web-console/layout-matrix.spec.ts` does not exist yet, add your slug to `e2e/tests/web-console/ux-routes.spec.ts` through its existing parameters and run it with the layout chosen via the preferences mock; do not create the matrix, task D1 does).
- `scripts/design/wizard-behaviour.test.ts` with your layout chosen.
- Contrast of your default theme, the text-on-state keys at 4.5:1: add a contrast test inside your own folder (`layouts/<slug>/<slug>.test.ts`) that reads your theme data (do not edit `scripts/design/contrast.test.ts`; the orchestrator adds your theme to the shared test at the join).
- Your own `@media (prefers-reduced-motion: reduce)` block (UX-106); Neon: `nn-strike` at most 500 ms.
- Your layout is not registered until the join, so the e2e with it chosen runs in task D1 (the matrix); you prove it with unit tests that render your `Frame` for every route's content in jsdom, plus the no-app-css scan and typecheck. The Terminal look (`ux-look.spec.ts`) must stay unchanged.
- Run locally only what is cheap (unit tests, the no-app-css scan, typecheck); rely on branch CI (`gh workflow run ci.yml --ref <branch>`) for the e2e.
- Report in the PR body: confirmed, changed (files), tests with results, the list of shared parts used by name, the AGENTS.md design checklist with rule IDs, what is layout-local, not done. Final answer: READY or NOT READY, PR number, head sha.

## Per-layout notes
- current (Terminal, task CRSP475): the default layout, already on `@crsp/ui`; make the registry entry's `Frame` the cleanup of today's shell onto the shared parts, theme `terminal-dracula`. Medium size. Do this FIRST; it proves the contract. Register it as the real entry (replace the placeholder).
- classic (Frames, CRSP476): closest to the shipped console.
- neon (Neon, CRSP477): built from its new code at `0b81634b`; shorten `nn-strike` to 500 ms (D157).
- gates (Gate Board, CRSP478): its rail moves onto the rail menu (D161); trace (Strip, Rack, Elbow) stays layout-local.
- prompt (Prompt, CRSP479), tree (Tree, CRSP480: a thin re-skin of the shared parts; medium).
- bulletin (CRSP481), phosphor (CRSP482), mission (Mission Control, CRSP483), pulse (CRSP484): text-art frames with rails or legends; use the `legend` key hints and the rail menu (mission, pulse). Pulse keeps its own named default theme (D151).
- pixel (CRSP485), sheet (CRSP486: moves onto the rail menu; its grid and column planner stay layout-local; this is two large tasks of work, so budget for it), ledger (CRSP487: its roll stays layout-local), greenhouse (CRSP488).
- radar (CRSP489), poolmap (Pool Map, CRSP490): their own map views (OrbitMap SVG, rail map) stay layout-local; each keeps its own look as its named default theme (D151).
