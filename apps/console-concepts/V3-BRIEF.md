# Round three: Layouts and themes (LOOK78)

Owner decision, 30 Nov 2026. Rounds one and two are over. The owner picked the designs below. Round three turns them into **Layouts**, each of which takes **colour themes**, and adds the page **Settings > UX** where a person picks both.

`CONCEPT-BRIEF.md` still holds the setup, the push lessons, the rules (words only in `src/data.ts`, no attribution, draft pull requests, never `--no-verify`) and the checks. This file overrides it wherever they differ.

## The nine layouts

| Slug       | Name            | Comes from                                                                                                                     | Owner's words                                                                                                                  | To do                                                                   |
| ---------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `classic`  | Classic         | the shipped console (`REAL-CONSOLE.md`, `apps/controller-console`)                                                             | "the current layout of the CRSP console web app"                                                                               | Build it to look like the shipped console                               |
| `bulletin` | Bulletin        | round two c05                                                                                                                  | "retro UX"                                                                                                                     | Keep; fix faults                                                        |
| `mission`  | Mission Control | round two c10                                                                                                                  | "simple colourful UX"                                                                                                          | Keep; fix the phone banner (text squeezed to a few characters per line) |
| `phosphor` | Phosphor        | round two c03                                                                                                                  | "old terminal vibe"                                                                                                            | Keep; the key-hint bar must not cover content                           |
| `radar`    | Radar           | round two c14 (Orbit)                                                                                                          | "radar design"                                                                                                                 | Keep; bigger nodes, readable labels                                     |
| `poolmap`  | Pool Map        | round one c10 (git: `origin/LOOK76-c10-pool-map`)                                                                              | liked as is                                                                                                                    | Port onto the real menu and the eight real screens                      |
| `pulse`    | Pulse           | round one c08, "Pulse Strip" (git: `origin/LOOK76-console-concepts` history before commit 99e86d5c, folder `src/concepts/c08`) | liked as is                                                                                                                    | Port onto the real menu and the eight real screens                      |
| `neon`     | Neon            | round two c06                                                                                                                  | "a little less gradients in buttons and titles"                                                                                | Flat fills for buttons and titles; keep the glow as an accent only      |
| `gates`    | Gate Board      | round two c12                                                                                                                  | "very hard to use the layouts with this connected lines approach as it is hard to follow the lines; find ways to improve this" | See "Gate Board without wires"                                          |

The names are proposals; the owner may rename them. All other slots (c01, c02, c04, c07, c08, c09, c11, c13, c15 of round two) are removed.

## Rules for every layout (owner's general notes)

1. **Setup is for configuring the pool. Pool is for watching it.** Setup screens (Setup > Machines, the Add a machine wizard, sizes) show settings and the actions that change them: no live job activity, no queue, no map of running jobs. Pool screens (Pool > Overview, Jobs, Repositories, the machine's live page) show runs, jobs, waiting reasons and the map. Overview may summarise both. The map layouts of round two mixed these: correct it.
2. **Nothing is shown twice on one screen.** Setup > Machines showed a list of machines and then a card per machine with its pool size, the same machines twice. It is now ONE list: each row holds the machine, system, pool size as a small meter with its numbers, load budget, state, and the action "Change the pool size". The shell changes the screen data; no layout adds the cards back. The same rule holds on Overview: a layout with a map does not repeat the machine cards below it.
3. **Themeable.** A layout sets structure, type, spacing, shapes and decoration. Every colour comes from the theme variables the shell provides (see below). A layout never writes a colour literal outside its own default theme file. A decoration that needs extra colours (ANSI bars, glow) derives them from the theme variables (`color-mix`, opacity) so it changes with the theme.
4. Works at 360, 393, 768, 1024, 1300, 1600 and 1920 px, dark and light; tap targets at least 40 px high on a phone; text contrast at least 4.5 to 1 in every theme you screenshot.

## Layouts and themes model

- A **layout** has a slug, a name, a one-line description and a **default theme**: the colours it had in the prototypes. In lists the default theme is named `<Layout name> (Default)`.
- Every layout can also take each of the console's twelve existing themes (source of truth: `packages/ui/src/themes.ts` and `packages/ui/src/tokens.css`): Phosphor, Tokyo Night, Catppuccin, Gruvbox, Solarized, Nord, Terminal Green, Terminal Amber, Terminal Ice, Terminal btop, Terminal Dracula, Terminal Mocha, each with a dark and a light side. The theme named Phosphor and the layout named Phosphor are different things; the UX page must not confuse them (the layout's default is "Phosphor (Default)").
- Choices: layout, theme, mode (System, Dark, Light), and the existing Graphs and Text size. Each is saved at once (localStorage in the prototype) and applies to the whole app at once.

## Settings > UX (was Settings > Themes)

One new screen, slug `ux`, reached by Settings > UX. Sections, in order:

1. **Layout**: one card per layout with its name, description and a small live preview drawn with the current theme; the current one is marked. Choosing one switches the app to that layout and stays on Settings > UX.
2. **Theme**: first the current layout's own theme, `<Layout name> (Default)`, then the twelve themes, each as a dark and a light swatch pair like the shipped page. Choosing one recolours the app at once.
3. **Graphs**, **Text size**, **Mode**, as the shipped page has them.

Each layout draws this page in its own style, from shared data.

## Gate Board without wires

The owner likes the board and cannot follow the connecting lines. Remove free-running lines. Ways to show a connection instead (use several):

- **Select to trace.** Choosing a job, label, machine or slot lights every card on its route and dims the rest; a route strip appears above the board as one line of text chips in order: repository > workflow > job > label > gate (with the reason) > machine > slot. Each chip is a link to that card.
- **Shared tags instead of lines.** A waiting job card names its machine and place ("build-linux-01 #2"); the machine card lists its tickets by the same tag; the same short tag, glyph and tint appear at both ends, so the eye matches tags, not lines.
- **Alignment does the work.** Gates stay as fixed columns; a job sits in the column that stops it. Machines sit in a fixed column at the right, in a stable order. Nothing crosses.
- **If a line is drawn at all**, it is one line, for the selected item only, with right angles, in the gutter between columns, never crossing a card.
- **Movement**: when a job starts, its card moves from its gate column to its slot cell (under 600 ms, one at a time), so the route is seen as motion and needs no line. Reduced motion: a swap.
- Keep the tree and table views, Pause, and the side pane.

The same ideas apply to Radar and Pool Map wherever lines cross.

## Shell work (one agent, before the layouts)

Branch `LOOK78-shell` from `origin/LOOK76-console-concepts`, draft pull request to it.

1. Move from slots to layouts: `src/layouts/<slug>/`, routes `/l/<slug>/<screen>`; the gallery lists the nine layouts by name; the review bar shows the layout name and has a theme switch; on a phone the review bar is one short row (it covered a fifth of the screen). Carry over the round-two code of bulletin (c05), mission (c10), phosphor (c03), radar (c14), neon (c06), gates (c12) into their new folders unchanged; delete the other concept folders; `classic`, `poolmap` and `pulse` start as the plain baseline.
2. Themes: `src/themes.ts` with the twelve console themes (dark and light) copied from `packages/ui/src/themes.ts` / `tokens.css` as data, exposed as CSS variables on the app root (one documented set: background steps, text steps, border, accent, on-accent, and the state colours ok, waiting, problem, note, info). A layout's default theme is one more set of the same variables, in `src/layouts/<slug>/theme.ts`. The shell applies layout + theme + mode and remembers them.
3. Screens: add `ux` (Settings > UX) with its data and a plain baseline rendering that really switches layout, theme and mode. Change `machines` (Setup > Machines) to the single list of rule 2. Mark each screen in `src/pages.ts` as `setup`, `pool` or `overview` and give Setup screens no live job data (rule 1); move anything live that sat in a Setup screen's data to the Pool screens.
4. Checks as in the brief, plus: every layout folder builds; switching theme on the baseline changes its colours in dark and light.

## Layout agents (after the shell lands)

One agent per layout, branch `LOOK78-<slug>` from `origin/LOOK76-console-concepts`, touching only `src/layouts/<slug>/`. Each: follow the table and the rules above; replace colour literals with the theme variables and put the original colours in `theme.ts` as the default theme; draw all screens including `ux`; screenshot your layout in its default theme and in two other themes (one dark, one light) at 390, 768, 1300 and 1920 px before calling it ready. End with READY or NOT READY, head sha, pull request number, checks, open points.

## Shared parts: Pool tree and Step board (owner, 30 Nov, after seeing Tree)

Two parts are built once, in `src/parts/`, coloured only by the theme variables, and offered in **every** layout. A layout places them and may restyle their frame (borders, headings, spacing) but not their structure. One agent builds them after the shell lands and before the layout agents start (branch `LOOK78-parts`).

### Pool tree

The owner likes the two-tree component of round two Tree (`src/concepts/c11`, on Pool > Overview): the demand tree (repository > job, with state) on the left, the supply tree (pool > system > machine > slot, with the job it holds) on the right, and the gutter between them carrying the state word and the wire of the selected item. Lift it into `src/parts/PoolTree`. Keep: fold and unfold, the tree view keyboard pattern, select to light one route and dim the rest, the side pane, Pause. On a phone the two trees stack and the route of the selected item is shown as a line of chips. It belongs to Pool screens (rule 1). Each layout offers it on Pool > Overview as one of the views.

### Step board

The owner likes a board that shows what is in each step, and found the gate board confusing: seven gates, cards grouped by label, three lines of text per card. Simplify:

- **Six steps, in plain words**, always in this order, as fixed columns: `Queued` > `Finding a runner` (gates labels, machine) > `Waiting for room` (gates room, reservation, queue order, slot) > `Starting` (gate runner) > `Running` > `Finished`. The exact gate and reason stay available as the card's update line and in the side pane; they are not columns.
- **One card per job, two lines**: line one is the state glyph and the job name; line two is the single latest update ("waits for a slot on build-linux-01, place 2", "running 2 min 41 s on build-linux-01 slot 3", "failed after 1 min 12 s"). Nothing else on the card. The card moves to the next column when its step changes (under 600 ms; reduced motion: a swap), and the update line changes in place.
- **The board has a status line** for its subject, updated live ("Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting").
- **Four scopes, same part:**
  - **Run**: all jobs of the run, each in its step. New screen `run` (Pool > Jobs > a run).
  - **Machine**: one lane per runner of the machine; in each lane the runs and jobs on that runner, each in its step. On the machine's live page (a Pool screen).
  - **Runner**: the runs and jobs of that runner, each in its step. New screen `runner`.
  - **Overview**: the simplified form. One lane per repository (or per run when few), the six step columns, and in each cell small job chips (glyph and short name) or a count when there are more than about five ("+12"); the column heads carry the totals; only what waits or runs is shown, with finished as a count. Choosing a chip or a lane opens the run board. No label groups, no gate numbers.
- A lane that is empty is one thin line, not a box saying "none".
- Tree and table views of the same data remain one switch away.

The shell data gains what these need: runs with their jobs, the runner of each job, the step of each job (derived from the gate), the latest update line per job (words in `src/data.ts`), and events that move jobs between steps. The parts agent adds the `run` and `runner` screens with a plain baseline rendering and puts the parts on the baseline's Pool > Overview, machine page and Overview.

The Gate Board layout uses the Step board as its main view in place of its seven-gate board; "Gate Board without wires" above still applies to whatever else it draws.

### Using the parts (LOOK78)

Both parts live in `src/parts/` and are imported from `src/parts/index.ts`. A layout passes its own props as `env`; the part reads data, words, graph and the live clock from it. The first part on a page starts the clock; wrap several parts in `<PartsLive env={props}>` to put them on one clock. Each part loads its own CSS, coloured only by the `--t-*` variables (and `color-mix` of them). A layout may restyle the frame around a part, never its structure. Words live in `ui.steps` and `ui.graph` (`src/data.ts`); the step derivation, the runs, the runner of each job and the update lines live in `src/steps.ts`.

```tsx
import { PoolTree, StepBoard, PartsLive } from '../../parts/index.ts';
<PoolTree env={props} />
<StepBoard env={props} scope="overview" />
```

`PoolTree` props:

| Prop      | Type                                              | Meaning                                                    |
| --------- | ------------------------------------------------- | ---------------------------------------------------------- |
| `env`     | `PartEnv` (the layout's `LayoutProps`)            | data, ui, graph, `useGraphClock`, `href`                   |
| `scope`   | `{kind:'all'}` (default) or `{kind:'machine',id}` | all of the pool, or one machine and the jobs that touch it |
| `only`    | `'work'` or `'pool'`                              | draw one outline only                                      |
| `compact` | `boolean`                                         | a local piece: no gate chips, no side pane                 |
| `marks`   | `Record<nodeId, string>`                          | a mark after a row (a suggestion that acts there)          |
| `id`      | `string`                                          | prefix for element ids (default `pool-tree`)               |

It offers map, tree and table views (remembered), fold and unfold, the tree view keyboard pattern, select to light one route and dim the rest, a side pane (a sheet under 1100 px), Pause with a lasting mark, and on a phone the route of the selected item as a line of chips.

`StepBoard` props:

| Prop           | Type                                           | Meaning                                                                                                       |
| -------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `env`          | `PartEnv`                                      | as above                                                                                                      |
| `scope`        | `'run' \| 'machine' \| 'runner' \| 'overview'` | what the board is about                                                                                       |
| `subject`      | `string`                                       | run key (`r-4118`), machine id, runner id; none for `overview`; absent on `run` or `runner` picks the busiest |
| `id`           | `string`                                       | prefix for element ids; give each board on a page its own (default `step-board`)                              |
| `headingLevel` | `2 \| 3`                                       | level of the board title (default 2)                                                                          |
| `bare`         | `boolean`                                      | hide the title and the view switch                                                                            |

Choosing a chip or a lane heading goes to `href('run')?run=<key>` or `href('runner')?runner=<id>`; a layout's `run` and `runner` screens read those parameters (the baseline does it in `src/baseline/PartsBaseline.tsx`, which is also the example of every placement). Shared layer: `stepModel`, `jobViews`, `lanesFor`, `statusLine`, `stepOfGate` in `src/steps.ts`.

## Who designs and who codes (owner, 30 Nov 01:26)

The owner wants the UX design done by **Fable** agents and the coding by **Sonnet** agents. Every layout shows its credits in the gallery card and in the review bar: `Design: <model> · Code: <model>`.

| Layout                                                      | Design                                                             | Code       |
| ----------------------------------------------------------- | ------------------------------------------------------------------ | ---------- |
| Bulletin, Mission Control, Phosphor, Radar, Pool Map, Pulse | Sonnet 5.5 (rounds one and two; kept because the owner liked them) | Sonnet 5.5 |
| Classic, Neon, Gate Board                                   | Fable 5.2 (design sheet in round three)                            | Sonnet 5.5 |
| Eight new layouts                                           | Fable 5.2                                                          | Sonnet 5.5 |
| Settings > UX, Pool tree, Step board placement              | Fable 5.2, inside each layout's design sheet                       | Sonnet 5.5 |

The eight new layouts. Each has a placeholder folder `src/layouts/<slug>/` (the classic baseline and a copy of classic's theme), so its coding agent replaces only that folder. Its design sheet is `design/<slug>.md`.

| Slug       | Name       | One line                                                               | Design sheet           | Folder                    | Design    | Code       |
| ---------- | ---------- | ---------------------------------------------------------------------- | ---------------------- | ------------------------- | --------- | ---------- |
| blueprint  | Blueprint  | An engineering drawing: thin lines, dimensions, a title block.         | `design/blueprint.md`  | `src/layouts/blueprint/`  | Fable 5.2 | Sonnet 5.5 |
| broadsheet | Broadsheet | The pool as a newspaper: a front page, columns, headlines.             | `design/broadsheet.md` | `src/layouts/broadsheet/` | Fable 5.2 | Sonnet 5.5 |
| bento      | Bento      | A modern tile grid: one rounded tile for each thing that matters.      | `design/bento.md`      | `src/layouts/bento/`      | Fable 5.2 | Sonnet 5.5 |
| zen        | Zen        | Calm and minimal: few words, much space, one thing at a time.          | `design/zen.md`        | `src/layouts/zen/`        | Fable 5.2 | Sonnet 5.5 |
| pixel      | Pixel      | 8-bit and playful: chunky pixels, game-like badges and bars.           | `design/pixel.md`      | `src/layouts/pixel/`      | Fable 5.2 | Sonnet 5.5 |
| sheet      | Sheet      | A keyboard-first spreadsheet: rows, cells, and a cursor.               | `design/sheet.md`      | `src/layouts/sheet/`      | Fable 5.2 | Sonnet 5.5 |
| ledger     | Ledger     | A thermal receipt roll: a narrow strip of lines, newest at the bottom. | `design/ledger.md`     | `src/layouts/ledger/`     | Fable 5.2 | Sonnet 5.5 |
| greenhouse | Greenhouse | Machines as planters and runners as plants.                            | `design/greenhouse.md` | `src/layouts/greenhouse/` | Fable 5.2 | Sonnet 5.5 |

### Design sheets

A design agent writes, and does not code. Its output is one file per layout: `apps/console-concepts/design/<slug>.md`, plus optional small images it renders itself under `design/<slug>/`. The coding agent builds exactly what the sheet says; where the sheet is silent, the coding agent asks nothing and picks the plainest option.

A design sheet holds, in this order:

1. **Name, slug, one line**: what the person feels and why it is unmistakable at a glance. Where it sits on the owner's range: serious to fun, vintage to modern-cool. Never a copy of a known product.
2. **The frame**: header, menu, key hints, command line, status line; how each changes at 360, 768, 1024, 1300 and 1920 px. ASCII wireframes for phone and desktop.
3. **Every screen**: overview, machines, machine, pool, jobs, repositories, suggestions, add-machine (every wizard state), run, runner, ux. For each: what leads, the order of sections, which shared part sits where (Pool tree on Pool > Overview; Step board scopes on Overview, run, machine, runner), and an ASCII wireframe at desktop and phone. Obey "Rules for every layout": Setup configures and shows no live jobs, Pool monitors, nothing twice on a screen.
4. **Settings > UX in this layout**: how the layout cards, theme swatches and the three choices look.
5. **Type**: font stacks (monospace for data; a second face only if the sheet argues for it), sizes and weights as a scale, line heights, letter case rules.
6. **Space and shape**: spacing scale, borders and corners, box-drawing use, density, the measure on wide screens.
7. **Decoration and terminal feeling**: prompt, caret, key hints, block meters, scan lines, glow, ANSI bars, sounds of the eye; what is allowed and how much.
8. **Motion**: which events move what, durations, reduced-motion swaps.
9. **States**: running, waiting, problem, done, offline, paused, empty, loading, error; glyph, word and colour role for each (colour never alone).
10. **Default theme**: values for every `--t-*` variable (see the shell's pull request #566 or `src/themes.ts`) for dark and light, with contrast ratios of text on its background (at least 4.5 to 1). Decorations derive from the variables.
11. **What the coding agent must check by eye** before it calls the layout ready.

Design agents read: this file, `CONCEPT-BRIEF.md`, `REAL-CONSOLE.md`, `POOL-GRAPH.md`, `src/data.ts`, `src/screens.ts`, `src/themes.ts`, and they look at the running prototypes (`pnpm dev`, Playwright screenshots) of rounds one to three to stay distinct from them. Round one is in git history before commit 99e86d5c; round two at commit d36805e3.

## Owner answers (30 Nov 01:35)

- **Do not change what the owner liked.** Bulletin, Mission Control, Phosphor, Radar, Pool Map, Pulse and Tree keep their look exactly: layout, type, colours of their default theme, decoration, motion. Their coding agents only (a) move colours to the `--t-*` variables with the same default values, (b) draw Settings > UX in the layout's own style, (c) place the shared parts and the `run` and `runner` screens in the layout's own style, (d) apply the fixes listed in "The nine layouts" for that layout and nothing else. Screenshots before and after with the default theme must look the same apart from those points.
- **Tree is a tenth kept layout** (`tree`, round two c11 at commit d36805e3), unchanged, design Sonnet 5.5, code Sonnet 5.5. The two-tree view is also the shared Pool tree part in every layout.
- The eight new Fable layouts stand as started. The six step names stand. Layout names stand.
- Overnight, faults found at the join go back to a coding agent until the checks pass.
