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
