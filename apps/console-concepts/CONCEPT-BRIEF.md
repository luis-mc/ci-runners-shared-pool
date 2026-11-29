# LOOK76: brief for a concept agent

You build ONE of ten console design concepts. Your prompt names your slot (`cNN`) and your direction. Ten agents run at once, each in its own folder.

## Why

Owner, 29 Nov: make the CRSP console "look great while still keeping the Terminal console vibe". The owner picks one of the ten. The owner's complaints about today's console, all four: it looks flat or boxy (too many equal borders and boxes); it is hard to scan (weak hierarchy, hard to see what needs action); it is too dense or too empty (spacing and use of width); colour and type do not feel premium. Your concept must visibly answer these, most of all the one your direction attacks hardest.

## Setup

- Node 24 from https://nodejs.org/dist/latest-v24.x/ (linux-x64 tar.xz) into /tmp/node24, its bin first on PATH, `corepack enable --install-directory /tmp/node24/bin`; `export GOTOOLCHAIN=go1.27.4`; `git config core.hooksPath .githooks`; gitleaks 8.30.1 linux_x64 into ~/bin (sha256 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb), ~/bin first on PATH; `GOTOOLCHAIN=go1.27.4 GOBIN=$HOME/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`.
- Before the first push: `GOTOOLCHAIN=go1.27.4 GOBIN=$HOME/bin go install github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0`, and push with `PATH=/tmp/node24/bin:$HOME/bin:$PATH GOTOOLCHAIN=go1.27.4`. The hook lines `G1 5 breaks` and `G4 5 breaks` are known output, not the failure; the failing step is the line that says FAIL.
- The pull request body is passed as text (`-f body="$(cat body.md)"`), not as a file path (`@body.md` sends the path). CI on these pull requests is expected red on a design guard that scans the prototype shell: do not act on it.
- `git fetch origin LOOK76-console-concepts`; `git checkout -b LOOK76-cNN-<slug> origin/LOOK76-console-concepts`; `pnpm install --frozen-lockfile`.
- Read `AGENTS.md`, then `apps/console-concepts/README.md` (the rules for a concept), `src/screens.ts`, `src/data.ts`, `src/baseline/Baseline.tsx` (how the six screens read the data), your stub `src/concepts/cNN/`.
- For how the real console looks and names things: `apps/controller-console/src/screens`, `packages/ui`, `docs/design-system/v4/tokens.md`.

## Navigation (the real menu)

The first prototypes showed an invented flat menu. The owner's review: none showed the actual menu of the app, and only one kept the top bar of the current console. Now every concept renders the real navigation from `nav` (`ConceptProps.nav`, built from `data.nav`, read from `apps/controller-console`): the seven areas in the real order (Overview, Setup, Pool, Doctor, Analytics, Settings, Help) and the sub-pages of the current area (Setup: Summary, Machines, Runners, Images and caches, Size and backends, Pool setup; Pool: Overview, Live, Queue Analysis, Jobs, Machines).

- Render every item of `nav.areas` and `nav.sub`. An item with `href: null` has no prototype page: show it, inert, with `aria-disabled="true"`, never hide it.
- Concepts 1 to 8 keep it as a TOP menu with the sub-page row under it. They may restyle it, never move it to a side bar, never rename, reorder or drop an item.
- Concepts 9 and 10 (range free) may present navigation their own way, but must show the same seven area names and the same sub-page names, and say in their report why their form beats the top menu.
- On a phone every concept offers the real items behind one Menu button or an equal pattern (the real console: one Menu button that opens the list).
- Header words come from `nav.header` (product, pool status, live state, user). `nav.trail` is the breadcrumb the real page shows (Machines, then the machine; Machines, then Add a machine). `nav.place` says which real page the screen stands for; the review bar and the gallery show it.
- Screen to real page: overview = Overview `/`; machines = Setup > Machines `/setup/machines`; machine = Setup > Machines > one machine `/setup/machines/:id`; jobs = Pool > Jobs `/pool/jobs`; repositories = Setup > Pool setup `/setup/pool` (the real label is "Pool setup", the prototype heading stays "Repositories"); add-machine = Setup > Machines > Add a machine `/setup/machines/add`.
- A reference of the plain shell is at `/baseline/<screen>`.

## What to build

- Replace `apps/console-concepts/src/concepts/cNN/index.tsx` and `style.css` (more files inside your folder are fine). Touch nothing outside your folder: not the registry, not `data.ts`, not the kit, not the baseline, not another concept, no lockfile, no docs.
- A working mini-console: its own frame (the real navigation from `nav`, see Navigation below; header; page area) and all six screens: `overview`, `machines`, `machine`, `jobs`, `repositories`, `add-machine`, with real navigation between them through `href()` / `go()`. The wizard shows all four states from `wizardState` (first-run, running, done, failed).
- Use the whole demo pool: every job state, the over-budget machine, the offline and the drained machine, the needs-you items, the doctor findings, the repository that is off. A screen that hides the hard cases does not help the owner choose.
- Commit to your direction. It must be told apart from the other nine in two seconds. Bold inside your range tag: `look only` keeps the console's menu and page structure and changes only styling; `look and layout` keeps the menu and may change page layouts; `free` may present navigation its own way within the Navigation rule below.
- It must still feel like a terminal: monospace for data, glyphs with meaning, restraint. Premium, not retro.
- Words: only from `ui` and the data in `src/data.ts`; the no-copy scan fails the build on any other visible word. Glyphs and numbers are fine. If a word you need does not exist, compose from existing words or leave it out, and list it in your report.
- Colour: start from the `--ds-*` tokens. If your idea is its palette or its surface steps, define your own `--cNN-*` variables under `.cNN` for dark and for light (the shell sets the mode on the document; read how `src/kit` marks it). AA contrast in both: 4.5:1 text, 3:1 control edges and graphics. A state is never colour alone: always a word and a glyph.
- Keyboard: every control reachable, visible focus ring, sensible order, a skip link target. Real `table`, `th scope`, headings in order, `aria-current` on the current place, buttons are buttons.
- Sizes: 360, 393 and 1300 px. No sideways scroll of the page. No native scroll bar inside a page (fold, wrap or restack; a wide table restacks on a phone). Touch targets 44 px on phones.
- Motion: only where it says something (a running job, a live number), under 200 ms or a slow pulse, and off under `prefers-reduced-motion`.
- No new dependency. No inline `style=` for layout or colour except a CSS variable that carries a data value (a load percent).
- Light and fast: no images, no icon fonts; CSS and text glyphs only.

## Checks before you push

- `pnpm --filter console-concepts typecheck` and `pnpm --filter console-concepts build` green (the build runs the no-copy scan). `pnpm exec prettier --write apps/console-concepts/src/concepts/cNN`.
- Look at your own work: start `pnpm --filter console-concepts dev` (port 4180), and with Playwright (`pnpm exec playwright install chromium` is fine in this sandbox) open your six screens and the four wizard states at 1300 and 390 px, dark and light (key `m` or the review bar switch). Read the screenshots. Fix what looks broken, cramped, empty or unreadable. Assert no horizontal overflow and no console error. Stop the server by its process id.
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

## Ten directions

All ten keep monospace for data, work in dark (Dracula-like) and light, target WCAG AA (4.5:1 text, 3:1 control edges and graphics; tone never by colour alone), and use only subtle motion: under 200 ms, state changes and live data only, off under reduced motion.

### 1. Tonal Ledger (look only)

- **Bet:** surfaces, not borders. Three background steps (page, panel, raised) replace the equal-weight boxes; no card outline.
- **Attacks hardest:** looks flat or boxy.
- **Layout:** same menu and pages. **Type:** one mono, weights 400/600 only; titles in the brightest step, labels in a 900-step grey. **Colour:** a neutral ramp of ten steps (Geist roles) with one accent; tones at equal lightness. **Borders:** a hairline only on inputs and on a focused row; cards separate by tone. **Spacing:** 8 px grid, 24 px inside panels, 32 between. **Glyphs:** the existing tone glyphs only. **Motion:** 120 ms fade on hover tone.
- **Inspired by:** Linear redesign (elevation) and Vercel Geist colour steps.
- **Range tag:** look only.

### 2. Phosphor Mono Display (look only)

- **Bet:** type is the premium. A deliberate type pair: a mono display for titles and numbers at large size, a calm mono for the body, tabular figures everywhere.
- **Attacks hardest:** colour and type not premium.
- **Layout:** unchanged. **Type:** big page titles (36 to 40 px) with tight leading, numerals tabular and right-aligned, small caps-like 12 px labels with letter spacing in the muted colour. A bundled face is a design-system change; a system-only fallback must still look right. **Colour:** near-black green-tinted page, one phosphor green accent, amber and red used only for tones. **Borders:** thin dividers only. **Spacing:** generous 48 px page padding on wide screens. **Glyphs:** a `>` prompt before the page title. **Motion:** a one-time 150 ms caret blink on page title load.
- **Inspired by:** Vercel Geist (Mono plus Sans pair) and Warp's mono-led editorial look (inference from text).
- **Range tag:** look only.

### 3. Status Rail (look only)

- **Bet:** colour is rationed. Everything is neutral except a 3 px rail on the left edge of a row or card, plus a glyph and word, in the tone. What needs you is the only saturated thing on screen.
- **Attacks hardest:** hard to scan.
- **Layout:** unchanged. **Type:** state words in the tone colour, everything else in two greys. **Colour:** neutral base; amber and red filled tints only on Needs you and Problem; Done is quiet grey-green (no fill). **Borders:** none except the rail. **Spacing:** unchanged. **Glyphs:** `●` done, `▲` needs you, `✕` problem, `◌` waiting, `›` selected. **Motion:** the rail grows 4 to 6 px on hover, a slow 2 s pulse on a running job only.
- **Inspired by:** k9s status colours and lazygit's small colour legend.
- **Range tag:** look only.

### 4. Dracula Hairline (look only)

- **Bet:** a real Dracula palette (purple, pink, cyan, green, orange on a `#282a36`-style base) with 1 px gradient hairlines as the only decoration. It needs a Dracula theme added next to the six existing ones.
- **Attacks hardest:** colour and type not premium.
- **Layout:** unchanged. **Type:** system mono, titles in soft white, purple for section names. **Colour:** Dracula base with the five hues mapped to the four tones (green done, orange needs you, red problem, cyan note, purple accent); check each pair at 4.5:1 because Dracula grey comments (`#6272a4`) fail on its base for body text. **Borders:** a faint gradient line on the top edge of a panel only. **Spacing:** unchanged. **Glyphs:** thin box-drawing corners. **Motion:** the focus glow already in the system, 150 ms.
- **Inspired by:** Charm and Warp (themes as a first-class idea); btop (shareable theme files). Rule note: the current rule says "nothing else glows", so the gradient hairline needs a `next-version` rule.
- **Range tag:** look only.

### 5. Table Is The Page (look and layout)

- **Bet:** drop most cards; each section is a full-width dense table with a sticky header and sticky first column, and one summary strip above it.
- **Attacks hardest:** too dense or too empty (width use) and boxy.
- **Layout:** menu stays. Pages become: title, one line of filters (with a clear active-filter indicator), a table, a bottom action bar. Row height 32 px with a 40 px comfortable switch. **Type:** first column is the human name; numbers right-aligned tabular; 14 px. **Colour:** zebra at 3 percent tone; hover and selection reverse-video as today. **Borders:** header underline only. **Spacing:** tight, 12 px cell padding. **Glyphs:** `▲▼` on the sorted column only; tone glyph in a narrow first cell. **Motion:** none beyond hover. **Phone:** locked name column, cut-off column to hint at scroll, a column chooser.
- **Inspired by:** k9s column views and Carbon / Primer data tables, NN/g tables.
- **Range tag:** look and layout.

### 6. Needs-You First (look and layout)

- **Bet:** every page opens with a calm action queue ("3 need you") and everything healthy collapses below it.
- **Attacks hardest:** hard to scan (what needs action).
- **Layout:** menu stays; each page gets a top band listing items that need action, one line each with the one action button; below it, a quiet list and a counts row. Empty queue shows "Nothing needs you" with last-checked time. **Type:** the band in 16 px; the rest 14 px muted. **Colour:** amber and red appear only in the band; the rest neutral. **Borders:** the band has one outline; the rest none. **Spacing:** large gap under the band. **Glyphs:** `▲`, `✕`, numbered `[1] [2]` quick-keys. **Motion:** a row slides out in 150 ms when handled.
- **Inspired by:** Depot Insights (recommendations) and Linear's inbox-style notification grouping (inference from the redesign page).
- **Range tag:** look and layout.

### 7. Split Panes (look and layout)

- **Bet:** list on the left, detail on the right, like lazygit panels; selecting a row never leaves the page.
- **Attacks hardest:** too empty (width) and boxy.
- **Layout:** menu stays; at 1300 px a 40/60 split with a focused pane marked by a bright edge, the other dimmed; at 390 px the detail becomes a full-screen sheet with Back. **Type:** the pane title in 18 px; detail rows are label/value pairs, labels muted. **Colour:** the focused pane in the base surface, the other 4 percent darker. **Borders:** one vertical divider. **Spacing:** 16 px. **Glyphs:** `│` divider, `›` selected row. **Motion:** 120 ms slide of the detail on change.
- **Inspired by:** lazygit panels and k9s drill-down.
- **Range tag:** look and layout.

### 8. Pulse Strip (look and layout)

- **Bet:** each page begins with a live strip of big tabular numbers and tiny block-glyph sparklines (`▁▂▃▅▇`), then the lists; cost per repository is one number on the strip.
- **Attacks hardest:** hard to scan and not premium.
- **Layout:** menu stays; strip of 4 to 6 cells (running, queued, failed, cost today, runner health). **Type:** 28 px numerals, 12 px labels. **Colour:** one accent for the live line; tones only on thresholds. **Borders:** none; cells separated by space. **Spacing:** 24 px between cells, 32 below. **Glyphs:** block-element sparklines, `↑↓` deltas with a word. **Motion:** the sparkline shifts one step per update, 200 ms, off under reduced motion. Every sparkline has a text equivalent (UX-17).
- **Inspired by:** btop (block or braille graphs), Depot analytics summary, Blacksmith cost view.
- **Range tag:** look and layout.

### 9. Command Deck (free)

- **Bet:** navigation is a keyboard-first command line plus a narrow rail of single glyphs; the page is a stack of focus-able panels.
- **Attacks hardest:** hard to scan and too dense or too empty.
- **Layout:** the area names stay visible and unchanged (all seven, plus the sub-pages), shown as a 56 px rail (glyph plus short word on focus); `:` opens a palette ("machines", "runner 4", "doctor"), `/` filters the page, `?` lists keys; a breadcrumb line shows where you are (CORE-3). On phones a bottom bar with four items and a "more" sheet. **Type:** 14 px, the command line in 16 px. **Colour:** neutral; the prompt accent only. **Borders:** none; the focused panel gets the focus ring. **Spacing:** airy 24 px. **Glyphs:** `:` `/` `?` hints in a status line at the bottom like k9s. **Motion:** palette fades in, 100 ms. Needs a no-keyboard path for everything (UX-16).
- **Inspired by:** k9s (command mode, filter, hotkeys) and Linear.
- **Range tag:** free.

### 10. Pool Map (free)

- **Bet:** replace menu-of-lists with a map (the seven area names and the sub-page names still appear, see Navigation): machines as nodes, runners attached to each, jobs flowing in as small marks; click to drill into a list.
- **Attacks hardest:** boxy and hard to scan (the shape of the pool is visible).
- **Layout:** home is the map; the former pages become lenses (Machines, Runners, Jobs, Repositories, Doctor, Settings) in a top segmented bar. Each machine node shows name, runner count, load bar, tone glyph. The list lens is always one click away, and a text list equivalent of the map is always present for screen readers and phones (map becomes a stacked list at 390 px). **Type:** node names 14 px bold, numbers tabular. **Colour:** neutral nodes, tone only on state; thin connecting lines at 3:1. **Borders:** none on nodes, tonal fills. **Spacing:** a 12-column grid with equal node sizes (keeps CORE-7). **Glyphs:** `●` nodes, `─` `┬` `└` box-drawing connectors. **Motion:** a job mark moves along a connector, 300 ms, once per event, off under reduced motion.
- **Inspired by:** Railway's canvas (the docs page mentions a canvas and a screenshot; I could not see its look) and btop's box layout.
- **Range tag:** free.

Tag count: look only = 1, 2, 3, 4; look and layout = 5, 6, 7, 8; free = 9, 10.

How to tell them apart in two seconds: 1 no boxes, only tone steps; 2 giant mono titles and numerals; 3 grey screen with one coloured left rail; 4 purple and pink Dracula with gradient hairlines; 5 one wall-to-wall table; 6 an action queue on top; 7 two panes side by side; 8 a strip of big numbers and sparklines; 9 a command line and a glyph rail instead of a menu; 10 a node map as home.
