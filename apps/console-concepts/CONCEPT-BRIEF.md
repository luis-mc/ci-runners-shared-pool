# LOOK76: brief for a concept agent

Round three (LOOK78) overrides this file where they differ: read `V3-BRIEF.md` first (nine layouts, themes, Settings > UX).

You build ONE of ten console design concepts. Your prompt names your slot (`cNN`) and your direction. Ten agents run at once, each in its own folder.

## Why

Owner, 29 Nov: make the CRSP console "look great while still keeping the Terminal console vibe". The owner picks one of the ten. The owner's complaints about today's console, all four: it looks flat or boxy (too many equal borders and boxes); it is hard to scan (weak hierarchy, hard to see what needs action); it is too dense or too empty (spacing and use of width); colour and type do not feel premium. Your concept must visibly answer these, most of all the one your direction attacks hardest.

Owner, 29 Nov, second round, after browsing the first ten: be creative and innovative; new, cool, intuitive designs, ranging from serious to fun, always within the terminal approach. "The goal is for the user to feel he is using a modern design app, but still get that emotion from using a terminal shell, ranging from vintage to modern-cool look." The first round was too timid and too alike. This round each concept must be unmistakable at a glance, and must still be an app a person would enjoy working in all day. Read `REAL-CONSOLE.md` first: it describes the shipped console screen by screen and lists what is weak today.

## Setup

- Node 24 from https://nodejs.org/dist/latest-v24.x/ (linux-x64 tar.xz) into /tmp/node24, its bin first on PATH, `corepack enable --install-directory /tmp/node24/bin`; `export GOTOOLCHAIN=go1.27.4`; `git config core.hooksPath .githooks`; gitleaks 8.30.1 linux_x64 into ~/bin (sha256 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb), ~/bin first on PATH; `GOTOOLCHAIN=go1.27.4 GOBIN=$HOME/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`.
- Before the first push: `GOTOOLCHAIN=go1.27.4 GOBIN=$HOME/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`, and push with `PATH=/tmp/node24/bin:$HOME/bin:$PATH GOTOOLCHAIN=go1.27.4`. The hook lines `G1 5 breaks` and `G4 5 breaks` are known output, not the failure; the failing step is the line that says FAIL.
- The pull request body is passed as text (`-f body="$(cat body.md)"`), not as a file path (`@body.md` sends the path). CI on these pull requests is expected red on a design guard that scans the prototype shell: do not act on it.
- `git fetch origin LOOK76-console-concepts`; `git checkout -b LOOK76-cNN-<slug> origin/LOOK76-console-concepts`; `pnpm install --frozen-lockfile`.
- Read `AGENTS.md`, then `apps/console-concepts/README.md` (the rules for a concept), `src/screens.ts`, `src/data.ts`, `src/pages.ts` (the page data), `src/baseline/Screens.tsx` (how the eight screens read the data), your stub `src/concepts/cNN/` (it shows the baseline through `src/concepts/Stub.tsx`).
- For how the real console looks and names things: `apps/controller-console/src/screens`, `packages/ui`, `docs/design-system/v4/tokens.md`.

## Navigation (the real menu)

The first prototypes showed an invented flat menu. The owner's review: none showed the actual menu of the app, and only one kept the top bar of the current console. Now every concept renders the real navigation from `nav` (`ConceptProps.nav`, built from `data.nav`, read from `apps/controller-console`): the seven areas in the real order (Overview, Setup, Pool, Doctor, Analytics, Settings, Help) and the sub-pages of the current area (Setup: Summary, Machines, Runners, Images and caches, Size and backends, Pool setup; Pool: Overview, Live, Queue Analysis, Jobs, Machines; Analytics: Suggestions, Insights, Savings, Compare, Charts, Run elsewhere; Settings: Access, Repositories, Themes, Networking, Updates, Data, Audit log).

- Render every item of `nav.areas` and `nav.sub`. An item with `href: null` has no prototype page: show it, inert, with `aria-disabled="true"`, never hide it.
- Concepts 1 to 8 keep it as a TOP menu with the sub-page row under it. They may restyle it, never move it to a side bar, never rename, reorder or drop an item.
- Concepts 9 and 10 (range free) may present navigation their own way, but must show the same seven area names and the same sub-page names, and say in their report why their form beats the top menu.
- On a phone every concept offers the real items behind one Menu button or an equal pattern (the real console: one Menu button that opens the list).
- Header words come from `nav.header` (product, pool status, live state, user). `nav.trail` is the breadcrumb the real page shows (Machines, then the machine; Machines, then Add a machine). `nav.place` says which real page the screen stands for; the review bar and the gallery show it.
- Screen to real page: overview = Overview `/`; machines = Setup > Machines `/setup/machines`; machine = Setup > Machines > one machine `/setup/machines/:id` (nine sections: Facts, Uptime, Service, When it works, Backends, Budget and slots, Disk, Pool size, Remove crsp); pool = Pool > Overview `/pool`; jobs = Pool > Jobs `/pool/jobs`; repositories = Setup > Pool setup `/setup/pool`; suggestions = Analytics > Suggestions `/analytics`; add-machine = Setup > Machines > Add a machine `/setup/machines/add` (four states: first-run, running, done, failed).
- Each screen shows the sections of its real page, with the real labels, columns and sentences (`data.pages`, `data.overview`, `data.machinesList`, `data.machinePage`, `data.pool`, `data.jobsList`, `data.repoSetup`, `data.suggestions`). Redesign the presentation, not the content: never invent a label the real page has, and never drop a section. The demo pool shows the hard cases: an over-budget machine, an offline one, one not taking jobs, every job state, queued jobs that need you (no runner has the label), a repository that is off or needs repair.
- `nav.keys` (the key hints), `nav.commands` (the command palette) and `cli` strings (the read-only crsp command that reads the same thing, on a screen, a section, a chip or a menu item; absent where the command line has none) are yours to make visible.
- A reference of the plain shell is at `/baseline/<screen>`.

## What to build

- Replace `apps/console-concepts/src/concepts/cNN/index.tsx` and `style.css` (more files inside your folder are fine). Touch nothing outside your folder: not the registry, not `data.ts`, not the kit, not the baseline, not another concept, no lockfile, no docs.
- A working mini-console: its own frame (the real navigation from `nav`, see Navigation below; header; page area) and all eight screens: `overview`, `machines`, `machine`, `pool`, `jobs`, `repositories`, `suggestions`, `add-machine`, with real navigation between them through `href()` / `go()`. The wizard shows all four states from `wizardState` (first-run, running, done, failed).
- Use the whole demo pool: every job state, the over-budget machine, the offline and the drained machine, the needs-you items, the doctor findings, the repository that is off. A screen that hides the hard cases does not help the owner choose.
- Commit to your direction. It must be told apart from the other nine in two seconds. Bold inside your range tag: `look only` keeps the console's menu and page structure and changes only styling; `look and layout` keeps the menu and may change page layouts; `free` may present navigation its own way within the Navigation rule below.
- It must feel like a terminal shell AND like a modern app: monospace for data, glyphs with meaning, keyboard first, and modern craft (clear hierarchy, generous rhythm, crisp states, responsive). Where your direction is vintage, the vintage is the costume; the usability is today's.
- Terminal emotion is more than a font. Use what your direction calls for: a prompt, a visible command line, key hints that are part of the design, box-drawing, block meters, status lines, a caret. The real console's key-hint bar and command palette are yours to make prominent (`nav.keys`, `nav.commands`, and the `cli` strings, when the data has them).
- Words: only from `ui` and the data in `src/data.ts` and `src/pages.ts` (reached through `data`); the no-copy scan fails the build on any other visible word. Glyphs and numbers are fine. If a word you need does not exist, compose from existing words or leave it out, and list it in your report.
- Colour: start from the `--ds-*` tokens. If your idea is its palette or its surface steps, define your own `--cNN-*` variables under `.cNN` for dark and for light (the shell sets the mode on the document; read how `src/kit` marks it). AA contrast in both: 4.5:1 text, 3:1 control edges and graphics. A state is never colour alone: always a word and a glyph.
- Keyboard: every control reachable, visible focus ring, sensible order, a skip link target. Real `table`, `th scope`, headings in order, `aria-current` on the current place, buttons are buttons.
- Sizes (owner, 29 Nov: every proposal must work well on desktop, tablet and phone): 360 and 393 px (phone), 768 px (tablet upright), 1024 px (tablet on its side), 1300, 1600 and 1920 px (desktop). Design each of the three classes on purpose: a tablet is neither a stretched phone nor a squeezed desktop (two columns, touch targets 44 px, the menu still visible if it fits). On wide windows the content must use the width or sit in a deliberate measure: a grid column that collapses to a few characters at 1600 px (it happened in round one) fails the concept. No sideways scroll of the page. No native scroll bar inside a page (fold, wrap or restack; a wide table restacks on a phone). Touch targets 44 px on phones.
- Motion: only where it says something (a running job, a live number), under 200 ms or a slow pulse, and off under `prefers-reduced-motion`.
- No new dependency. No inline `style=` for layout or colour except a CSS variable that carries a data value (a load percent).
- Light and fast: no images, no icon fonts; CSS and text glyphs only.

## Checks before you push

- `pnpm --filter console-concepts typecheck` and `pnpm --filter console-concepts build` green (the build runs the no-copy scan). `pnpm exec prettier --write apps/console-concepts/src/concepts/cNN`.
- Look at your own work: start `pnpm --filter console-concepts dev` (port 4180), and with Playwright (`pnpm exec playwright install chromium` is fine in this sandbox) open your eight screens and the four wizard states at 390, 768, 1024, 1300 and 1920 px, dark and light (key `m` or the review bar switch). Read the screenshots. Fix what looks broken, cramped, empty or unreadable. Assert no horizontal overflow and no console error. Stop the server by its process id.
- Do not commit screenshots or any e2e spec file.

## Rules

- Commits: `LOOK76: cNN <what>` with a line `Docs: none, review prototype only`. NO Co-Authored-By or any AI attribution (the commit-msg hook refuses them). Never `--no-verify`. Never touch `.gitleaksignore` or `.gitleaks.toml`, any test, guard or known list.
- Push `git push -u origin LOOK76-cNN-<slug>` after each working step; the pre-push hook takes about 3 minutes; fix what it reports in your own files only. If it fails on something outside your folder, stop and report it.
- Open ONE draft pull request with base `LOOK76-console-concepts` (never main): `gh api repos/luis-mc/ci-runners-shared-pool/pulls -f title='LOOK76: cNN <name>' -f head=LOOK76-cNN-<slug> -f base=LOOK76-console-concepts -F draft=true -f body="$(cat body.md)"` (GraphQL is blocked). Never mark it ready, never merge, never comment, never open an issue.
- The body is your report: what the concept bets on; what you did for each of the four complaints; what you changed against the console's structure; design-system rules or tokens the real console would need changed if this is picked; words you missed; checks with results; what you did not check. Plain and honest: say what failed.
- Never use pkill or kill by name; stop only process ids you started.
- Final message: READY or NOT READY, branch, head sha, pull request number, checks with results, open points.

## Design-system facts

Design-system facts that bound the directions (read from `docs/design-system/v4/tokens.md` and `ux-rules.md`):

- Core principles CORE-1 to CORE-7 (consistent, reused components, clear, intuitive, assertive with one primary action, guided, boxed sections consistent and in one grid with equal sizes). CORE-7 and UX-10 ask for cards in an equal grid; directions that drop cards (below) need a rule change in `next-version` first.
- Dark default page `#0a0e0d`, surface `#111816`; light page `#f3f6f4`, surface `#ffffff`. Tones: Done green, Needs you amber, Problem red, Note cyan, each with a tint background; a tone always has a word and a glyph.
- One border token (`#62766d` dark) for control borders and one divider token; radius 2 px for buttons and cards; card shadow none; only the focused control glows (UX-59); six named colour themes already exist (Phosphor, Tokyo Night, Catppuccin, Gruvbox, Solarized, Nord). Dracula is not among them.
- All text is system monospace at six sizes (12 to 28 px) and three weights (400, 600, 700); spacing 4 to 48 px; touch target 44 px (UX-16).
- Motion today: a 1000 ms block caret and a focus scanline, both off under reduced motion.

## Ten directions (round two)

All ten: the real top menu and sub-page row (restyled freely) unless tagged free; dark and light; WCAG AA (4.5:1 text, 3:1 control edges and graphics; a state is never colour alone); motion only for live things or state changes and off under reduced motion; every screen and every hard case of the demo pool. The scale runs from serious to fun and from vintage to modern-cool; your slot says where you sit. Go all the way to your end of it.

### 1. Night Shift (serious, modern-cool)

- **Bet:** the calm premium tool. Tonal surfaces instead of boxes, hairlines only where they separate data, one accent, big quiet numerals.
- **Terminal emotion:** a thin status line under the header that reads like a shell prompt for the current place (`pool / jobs`), a caret on the live number, key hints as small keycaps.
- **Layout:** header, area menu and sub-page row merge into one compact bar (about 96 px in all instead of 280). Overview leads with what needs the user, then numbers, then the chart at a third of today's height.
- **Reference feel:** Linear, Vercel dashboard, Raycast.

### 2. Prompt (modern-cool, a little playful)

- **Bet:** the page is a shell session. The place is a prompt line (`crsp pool jobs ❯`); every section is the output of a command shown above it in dim text (from the `cli` strings in the data); the command line at the top is always visible and is the palette.
- **Terminal emotion:** prompt, command echo, exit-status glyphs (`✓ 0`, `✗ 1`) for section states, a blinking caret in the command line only.
- **Layout:** outputs are modern: aligned tables, soft surfaces, clear headings. Not a fake scrollback: sections stay scannable and sticky.
- **Reference feel:** Warp, Fig, starship prompt.

### 3. Phosphor (serious, vintage)

- **Bet:** a single-colour CRT done with taste. One phosphor hue per mode (amber in dark, deep green ink in light) in five brightness steps; state by brightness, inversion, glyph and word.
- **Terminal emotion:** inverse-video title bars, block caret, box-drawing frames, a faint scanline and glow on headings only (off under reduced motion), function-key legend at the bottom (`F1 Help  F2 Setup`).
- **Layout:** today's structure, tightened: 80-column feeling on wide screens with two or three columns of frames.
- **Reference feel:** VT220, IBM 3270, cool-retro-term.

### 4. Multiplexer (modern, keyboard heavy; free)

- **Bet:** tmux for the pool. The page is tiled panes with titles in their borders; one pane is active (bright border); the areas live in a status line at the bottom like tmux windows (`0:overview* 1:setup 2:pool`), the sub-pages at its right; the top is only a thin title.
- **Terminal emotion:** status line, pane numbers, active pane, a clock and pool state in the status line right side.
- **Layout:** each screen picks a tiling that fits (overview: needs-you pane wide left, numbers and machines right, chart along the bottom). On a phone panes stack and the status line becomes the Menu button.
- **Say in your report** why the bottom status line beats the top menu, or where it does not.
- **Reference feel:** tmux, zellij, lazygit.

### 5. Bulletin Board (fun, vintage)

- **Bet:** a 1990s BBS with today's usability. ANSI 16-colour palette tuned to AA, double-line box drawing, a block-letter header built from characters, numbered menu items (`[1] Overview  [2] Setup`) that also work as shortcuts.
- **Terminal emotion:** ANSI colour bars, shaded blocks (`░▒▓`) for meters and dividers, a sysop-style status row.
- **Layout:** today's structure with the top menu as the numbered row. Tables keep modern alignment and spacing. Playful, never a joke: the data is still the star.
- **Reference feel:** ANSI art boards, Norton Commander.

### 6. Neon (fun, modern-cool)

- **Bet:** Dracula turned up. Deep violet-black, neon pink, cyan and green with a soft glow on live things only, large numerals with a gradient, rounded modern cards, generous space.
- **Terminal emotion:** mono everywhere, glowing caret, sparklines in block characters, state chips that look like lit keys.
- **Layout:** Overview as a hero: one big sentence of state, the count tiles as a lit strip, machines as glowing meters.
- **Reference feel:** synthwave, Hyper terminal themes, Arc.

### 7. Monitor (serious to fun, modern TUI)

- **Bet:** a system monitor you can click. Dense, alive, everything a meter: block and braille-style bars, sparklines, percentages; hotkey letters highlighted in every menu item and button (`[O]verview`).
- **Terminal emotion:** btop-style frames with titles and values in the border, a footer key legend, colour ramps on meters (green to amber to red, plus the word).
- **Layout:** Overview and machine pages become one-screen dashboards (no six-screen scroll): sections as a grid of meters with detail on demand.
- **Reference feel:** btop, k9s, htop.

### 8. Teletype (vintage, light first)

- **Bet:** a line printer. Light mode is the lead: warm paper, green-bar stripes on tables, ink black and one red; dark mode is carbon paper. Typewriter-like mono weight, rules made of dashes and equals signs.
- **Terminal emotion:** form-feed dividers, a print-head caret on live lines, column rulers above tables, perforation edge on the page (CSS only).
- **Layout:** today's structure as report pages: a title block, then ruled sections; the chart as a printed plot of characters.
- **Reference feel:** DEC LA36 printouts, mainframe reports, receipt printers.

### 9. Blocks (modern-cool)

- **Bet:** every section is a block, as in a modern terminal: a header line (title, count, state badge, the action), a body, and a collapsed form of one line. Needs-you blocks float to the top and are open; healthy ones collapse to a line. A long machine page becomes a list of one-line blocks you open.
- **Terminal emotion:** block gutters with a status colour bar and glyph, a command bar at the bottom of the window with the key hints inside it, timestamps in dim text.
- **Layout:** top menu kept; a sticky block index at the right on wide screens to jump between blocks.
- **Reference feel:** Warp blocks, Jupyter cells, GitHub Actions log groups.

### 10. Mission Control (serious, modern, big)

- **Bet:** a control room. One status sentence across the top in large type says the state of the pool and the one thing to do; under it a wall of telemetry: counters with tiny trend lines, machines as panels with lamps, the queue as a countdown list.
- **Terminal emotion:** lamps with words (the data's state words), segmented-display numerals made of mono characters, a mission clock, thin console lines.
- **Layout:** widest use of a wide screen (1920 px shows everything without scrolling on Overview and Pool); on a phone the status sentence and the action come first.
- **Reference feel:** flight consoles, Grafana at its best, launch overlays.

## Map concepts (slots 11 to 15)

Slots 11 Tree, 12 Gate Board, 13 Switchboard, 14 Orbit and 15 Rack show the pool as a map. All other sections of this brief apply to them; this section adds to it.

- Read `POOL-GRAPH.md` first: the model, the research and the five directions. The eleven points under "What this means for the console" are binding.
- The map leads Overview and Pool > Overview. Every other screen shows the local piece of the map for its subject (a machine page shows its branch with slots and tickets, the repository page shows repositories to labels to runners, Suggestions marks where each change would act, the wizard shows the new machine joining the tree).
- Three equal views of the same data: map, tree, table, with one switch whose choice is remembered. The tree follows the tree view keyboard pattern (rule 10 of the research).
- A pause control with a lasting PAUSED mark; events queue while paused and a count shows how many.
- A side pane for the chosen node on desktop and tablet (the map stays); a full sheet on a phone. The phone defaults to the tree.
- Show the folded form with `graph.big` (120 machines over three systems, about 300 jobs): fold with the worst state showing.
- Data: `ConceptProps.graph` (the same as `data.graph`): typed `nodes` and `edges` (contains, carries, wants, holds, needs, ticket), `graph.gates` (the seven gates with their words, the gate and reason that stop each queued job, the reason words), `graph.events` (a 60-second looped script of live events) and `graph.big`. `src/graph.ts` has the pure helpers (`graphAt`, `indexGraph`, `applyEvent`). `ConceptProps.useGraphClock(graph)` is the looped clock as a hook: `t`, `live` (the graph state now), `fresh` (the events of the last tick, for one token to travel), `paused`, `held`, `toggle`. Under reduced motion time stands still at a fixed moment. The plain reference of the data is at the foot of `/baseline/overview` and `/baseline/pool`.
- A node never changes its place when an event arrives; order is by identity (system, then name).
- Edit only your own `src/concepts/cNN/` folder.
