# Greenhouse: design sheet (LOOK79)

Design: Fable 5.2 · Code: Sonnet 5.5. The coding agent builds what this sheet says in `src/layouts/greenhouse/`. Where the sheet is silent, pick the plainest option.

## 1. Name, slug, one line

- **Name:** Greenhouse. **Slug:** `greenhouse`.
- **One line:** the pool is a greenhouse bench: every machine is a planter, every runner a plant in it, a job is the plant growing and blooming, and waiting work lies in a seed tray; each plant carries a tag with the real state word.
- **Description for the gallery card (to add to `data.layouts`):** `Machines as planters, runners as plants, jobs as growth.`
- **What the person feels:** tending something alive. A glance down the bench tells which planters are full, which plants are halfway up, which one wilted. It is warm and a little funny, and it is never vague: beside every plant is its tag, and the tag says `running`, `waiting`, `failure`.
- **Unmistakable at a glance because:** it is the only layout whose main picture grows upward from a ground line. The other layouts draw bars that fill sideways, boxes, rings or wires. Here a running job is a stem whose height is its progress, and a finished one is a flower.
- **Range:** fun, modern-warm. Rounded tonal surfaces, terracotta as the one accent, generous space. The terminal is in the type, the prompt line, the keycaps and the fact that every plant is drawn with characters.
- **Not a copy of:** any gardening app, farm game or plant tracker; no mascot, no pixel art (that is the Pixel layout), no illustration, no image. Plants are three characters wide and made of text.

### The four rules of the metaphor (binding)

1. **The picture never speaks.** The interface prints no gardening word at all: not "seed", not "plant", not "bloom", not "soil". Every word on screen is a word of the real console from `src/data.ts`. The metaphor is shape, glyph and motion only. That is what keeps the real state words from being hidden: there is nothing else to read.
2. **Every plant has a tag.** A plant, a seed or an empty hole is always next to (or directly under) its tag: state glyph plus the real state word. A plant without a tag is a bug. The tag is the accessible name; the plant is `aria-hidden`.
3. **Setup is the potting shed, Pool is the greenhouse.** On Setup screens planters are empty pots: sizes, budgets, holes, no plants (rule 1 of the brief: Setup shows no live jobs). Plants and seeds exist only on Pool screens and on Overview.
4. **Growth is data.** Stem height is `job.progress`. A plant never grows, sways or blooms for decoration.

### The plant alphabet

A plant is drawn in a cell 5 characters wide and up to 5 rows high, bottom-aligned on the planter's ground line. Rows are text; the stem is the character `│` repeated. Height in stem rows comes from progress: 0 to 24% one row, 25 to 49% two, 50 to 74% three, 75 to 100% four.

```
 free     idle    starting   running   running   running   success   failure  timed out  cancelled   lost    offline
 hole    runner               10%       55%       90%
                                                   \│/        ✿         ✗         ◷
                                         \│/        │        \│/        │/        │
                              \│/         │         │         │         │         │          ⊘         ?
                     ,         │          │         │         │        _│         │          ╵         ╵        ×
  ◡        ·         ╵         │          │         │         │         │         │          ╵         ╵        ·
─────    ─────     ─────     ─────      ─────     ─────     ─────     ─────     ─────      ─────     ─────    ─────
 free     idle    starting   running    running   running   success   failure  timed out  cancelled   lost    offline     <- the tag word, from the data
```

- The head row (`\│/`, `✿`, `✗`, `◷`, `⊘`, `?`) carries the colour: leaves `--t-ok`; flower `--t-info`; failure and timed out `--t-problem`; cancelled and lost `--t-text-2`.
- Stem and ground line: `--t-text-2` and `--t-border`.
- A finished plant stays at full height in its hole until the next job takes the slot (the data decides; the layout only draws the current state).
- Waiting work is a seed: `•` in `--t-waiting`, never in a planter, always in a tray cell (see "Tray"). A reserved job is a seed with a ring: `◉`.
- If `✿`, `◷` or `⊘` render as colour emoji or as an empty box in the test browser, append the text variation selector (U+FE0E); if still wrong, use `*`, `o` and `x`. Check this first (section 11).

## 2. The frame

| Part        | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Size                |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Top bar     | Product, pool status (`4 of 5 machines online`), live state, `Commands Ctrl+K`, user. On `--t-bg-0`, a 1 px `--t-divider` line under it. No box.                                                                                                                                                                                                                                                                                                                  | 44 px               |
| Trellis     | The navigation, at the left on wide windows: one vertical line (`│` in `--t-border`) with the seven areas as nodes on it, in the real order. The current area's node is filled (`●` in `--t-accent`); its sub-pages branch from it as short twigs (`├─`), the current sub-page with `aria-current="page"`, bold, and a leaf mark `▸` in `--t-accent`. Other areas show only their node and name. Inert items: `--t-text-3`, `aria-disabled="true"`, never hidden. | 216 px wide         |
| Prompt line | First line of the page area: `crsp ❯ pool › overview ▌`. It is the breadcrumb (`nav.trail` when the page has one, else area and sub-page) written as a prompt, and it is the command line: pressing it or typing `/` opens the palette in place, where it accepts a node name.                                                                                                                                                                                    | 40 px               |
| Page        | Title (28 px), lead, then the sections. Scrolls.                                                                                                                                                                                                                                                                                                                                                                                                                  | rest                |
| Ground bar  | Fixed at the foot: left the key hints from `nav.keys` as keycaps; right the `cli` of the current screen with `Copy`. Its top edge is the ground line: 2 px `--t-border`. The page has bottom padding of the bar's height plus 16 px.                                                                                                                                                                                                                              | 36 px (phone 52 px) |

The trellis answers weakness 1 of the real console: the two menu rows cost no height at all on a desktop, and the sub-pages of the current area are visible without a second row.

### Widths

| Width   | Frame                                                                                                                                                                                                                                                             | Page                                                                                                                               |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 360/393 | Top bar: short product (`ui.product`), status glyph and count, user initial. No trellis. Ground bar 52 px: `Menu`, the prompt (shortened to the current page), `Needs you` count. `Menu` opens the trellis as a full sheet with every area open to its sub-pages. | One column, 16 px gutters. Planters stack. Tables restack as cards. Targets 44 px.                                                 |
| 768     | Top bar. The trellis lies down: the seven areas as one row of nodes on a horizontal line under the top bar (44 px), the sub-pages of the current area as a second row of twigs (40 px). Ground bar 40 px.                                                         | Two columns where the sheet says "side by side". Planters two per row.                                                             |
| 1024    | Standing trellis, 184 px. Full ground bar.                                                                                                                                                                                                                        | Page width 808 px: two columns. Planters two or three per row.                                                                     |
| 1300    | Standing trellis, 216 px.                                                                                                                                                                                                                                         | Page 1036 px in a 12-column grid, 24 px gaps. Planters three per row.                                                              |
| 1600    | As 1300, plus the detail pane (320 px) at the right when something is chosen; otherwise the page takes the width.                                                                                                                                                 | Planters four per row. Tray cells six per row.                                                                                     |
| 1920    | As 1600; the detail pane is always open (shows `Pick a node` when empty) on Pool screens.                                                                                                                                                                         | Max page width 1560 px, centred in what the trellis and pane leave. Planters five per row (the whole demo pool on one bench line). |

### Desktop frame (1300 px)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ CI Runners Shared Pool     ✓ 4 of 5 machines online   ● live updates        [Commands Ctrl+K]  demo-admin │
├───────────────────┬──────────────────────────────────────────────────────────────────────────────────────┤
│  │                │ crsp ❯ pool › overview ▌                                                             │ prompt line
│  ○ Overview       │                                                                                      │
│  │                │ Pool                                                                                 │ title
│  ○ Setup          │ lead sentence                                                                        │
│  │                │                                                                                      │
│  ● Pool           │ ╭──────────────────────────────────────────────────────────────────────────────────╮ │
│  ├─▸ Overview     │ │ section                                                                          │ │
│  ├─  Live         │ ╰──────────────────────────────────────────────────────────────────────────────────╯ │
│  ├─  Queue Anal.. │ ╭─────────────────────────╮ ╭─────────────────────────╮ ╭─────────────────────────╮ │
│  ├─  Jobs         │ │ section                 │ │ section                 │ │ section                 │ │
│  └─  Machines     │ ╰─────────────────────────╯ ╰─────────────────────────╯ ╰─────────────────────────╯ │
│  │                │                                                                                      │
│  ○ Doctor         │                                                                                      │
│  ○ Analytics      │                                                                                      │
│  ○ Settings       │                                                                                      │
│  ○ Help           │                                                                                      │
╞═══════════════════╧══════════════════════════════════════════════════════════════════════════════════════╡ ground line
│ [/] search  [Enter] open  [?] keys  [j k] Move                                    crsp job list   [Copy] │
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Long sub-page names never truncate with dots in the build: the trellis is wide enough at 216 px for `Size and backends`; at 184 px a name wraps to a second line.

### Phone frame (360 px)

```
┌──────────────────────────────────────┐
│ crsp        ✓ 4 of 5      ● live   d │
├──────────────────────────────────────┤
│ Pool                                 │
│ lead sentence                        │
│ ╭──────────────────────────────────╮ │
│ │ section                          │ │
│ ╰──────────────────────────────────╯ │
│ ╭──────────────────────────────────╮ │
│ │ section                          │ │
╞══════════════════════════════════════╡
│ [Menu]  ❯ pool › overview  [◷ 2]     │ 52 px
└──────────────────────────────────────┘
```

### The four surfaces

| Surface | Shape                                                                                                                                                                                                                      | Used for                                                               |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Planter | A card on `--t-bg-1` with a lip: a 4 px `--t-accent` bar across its top that overhangs the card by 6 px at each side; top corners square, bottom corners 14 px. Inside, at its foot, the ground line with the holes on it. | A machine, and only a machine.                                         |
| Tray    | A card on `--t-bg-1`, 10 px corners, no border, no lip. A tray that holds seeds is divided into cells by 1 px `--t-divider` lines.                                                                                         | Every other section.                                                   |
| Stake   | A tag with a point: `--t-<state>-bg` fill, 2 px left bar in the state colour, the left end cut to a point (`clip-path`), a small hole `○` near the point.                                                                  | A needs-you or problem item that asks for an action (with its button). |
| Tag     | A small pill, 6 px corners, 1 px border in the state colour, glyph + word. A tiny hole dot at its left.                                                                                                                    | Every state word, every routing label, every chip.                     |

The detail pane is a tray on `--t-bg-2` fixed at the right (bottom sheet under 1600 px, full sheet on a phone), titled `Details`, with `Open` and `Close`.

## 3. Every screen

Class of each screen: **setup** (potting shed, no plants, no seeds, no live figures) = machines, machine, repositories, add-machine; **pool** (plants and seeds) = pool, jobs, run, runner; **overview** = overview; suggestions and ux show no live jobs.

### 3.1 overview (Overview `/`)

Leads with: the stakes (what needs you), then the bench at work.

Order: 1 stakes `Needs you` · 2 reading strip (the six tiles) · 3 Step board, scope `overview` · 4 Machines (planters) beside 5 Next to start (a tray of three seeds) · 6 Best next change beside 7 Routing labels · 8 Jobs over time.

- **Reading strip:** one tray, six readings in a row parted by hairlines: label (12 px, `--t-text-2`) over the number (28 px). Not six boxes. Each reading is a link where its tile linked. Two rows of three at 768 px and on a phone.
- **Step board:** `<StepBoard scope="overview">` in a tray that spans the page. It leads the lower page because it is the truest picture of work in motion.
- **Machines:** one planter per machine, in identity order. Inside: name, state tag, one line `Load` as a block meter with its budget mark and numbers, then the holes on the ground line: one cell per slot with a plant, an idle dot or a free hole. Under each cell only the state word of the slot (`running`, `idle`, `free`), 11 px. No job names here (the board has them: nothing twice). An offline planter keeps its place, dimmed to `--t-text-2`, its holes `×`, its tag `Offline`. Link `Open in Pool > Machines` in the planter's foot.
- **Next to start:** three tray cells, numbered by place; each: seed, job name, the wait reason with its glyph, the forecast start at the right. Link to Queue Analysis.
- **Best next change:** a tray with the change sentence, the saving in 20 px, the link to Suggestions.
- **Routing labels:** tags in a wrapping row; a label no runner carries is a stake with the data's words.
- **Jobs over time:** one row per slot grouped by machine plus the waiting row, block characters; height at most 320 px, folds to two machines with `See all`; `Show as table` link.

```
 crsp ❯ overview ▌
 Overview
 The pool at a glance. Open a card for the detail.
 ◁○ ◷ Needs you  build-linux-03 is offline since 2026-11-28 22:14. Open it to bring it back.      [ Open ]
 ◁○ ◷ Needs you  octo/infra waits for a runner with the label pool-infra. Open the repository ... [ Open ]
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ Running      │ Starting     │ Queued       │ No runner fits │ Minutes saved today │ Money saved today │
 │ 8            │ 1            │ 11           │ 5              │ 1 384 min           │ $11.07 estimate   │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╭─ Step board, overview: status line · six step columns · one lane per repository ───────── [Pause] ───╮
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 Machines 5                                                                     Next to start
 ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀  ╭───────────────────────╮
 │ build-linux-01  ● Busy │  │ build-linux-02  ● Busy │  │ win-build-01         │  │ 1 • unit (node 24)    │
 │ Load ▓▓▓▓▓▓░░│░ 62/80% │  │ ✗ over its load budget │  │ ✓ Taking jobs        │  │   ◷ waits for a slot  │
 │           \│/          │  │ Load ▓▓▓▓▓▓▓│▓▓ 91/75% │  │ Load ▓▓▓░░░░░│░ 35%  │  │               14:36   │
 │  \│/  \│/  │   ,       │  │  \│/       \│/         │  │                      │  ├───────────────────────┤
 │   │    │   │   ╵  ◡  ◡ │  │   │   \│/   │   \│/    │  │  \│/                 │  │ 2 • build             │
 │ ──┴────┴───┴───┴──┴──┴─│  │ ──┴────┴────┴────┴──── │  │ ──┴────·────·─────── │  │   ◷ waits for a slot  │
 │ running ×3 starting free×2│ │ running ×4            │  │ running  idle  idle  │  ├───────────────────────┤
 ╰────────────────────────╯  ╰────────────────────────╯  ╰──────────────────────╯  │ 3 ◉ deploy  Reserved  │
 (mac-mini-01 ◌ Not taking jobs · build-linux-03 ○ Offline, dimmed)                 ╰───────────────────────╯
 ╭─ Best next change ───────────────────────────╮ ╭─ Routing labels ──────────────────────────────────────╮
 ╭─ Jobs over time ──────────────────────────────────────────────────────────────── Show as table ──────╮
```

In the build the word under each hole is one word per cell, not the grouped `running ×3` of the drawing.

Phone: the same order in one column; planters full width, one per row, each about 150 px high.

```
│ Overview                           │
│ ◁○ ◷ Needs you                     │
│   build-linux-03 is offline since… │
│   [ Open                         ] │
│ ╭────────────────────────────────╮ │
│ │ Running │ Starting │ Queued    │ │
│ │ 8       │ 1        │ 11        │ │
│ │ No runner fits │ Minutes … │ … │ │
│ ╰────────────────────────────────╯ │
│ (Step board, phone form)           │
│ ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀ │
│ │ build-linux-01        ● Busy   │ │
│ │ Load ▓▓▓▓▓▓░░│░ 62% of 80%     │ │
│ │  \│/  \│/  │   ,   ◡   ◡       │ │
│ │ ──┴────┴───┴───┴───┴───┴────── │ │
```

### 3.2 machines (Setup > Machines): setup, the potting shed

Leads with: the one list (rule 2). No planter cards, no plants: each machine is one row.

Order: tool row (search, the state chips `Online`, `Finishing jobs`, `Not taking jobs` as tags with counts, primary `Add a machine` at the right) · the list.

A row is a tray 64 px high holding, left to right: an empty-pot mark (`╰─╯`, `--t-accent`, `aria-hidden`), Machine (name, bold), System, Pool size (a small meter of `▓` and `░` cells with `8 CPU / 24 GiB` always printed; `not set` words from the data when null), Load budget (the budget number only), State (a tag), `Change the pool size` (outlined button). It is a real `table` with `th scope`; rows are separated by 8 px of page, not by lines. The row of a machine that needs attention has a 2 px left bar in its state colour.

```
 crsp ❯ setup › machines ▌
 Setup
 [/ Search machines      ]  (Online 3) (Finishing jobs 1) (Not taking jobs 1)                 [ Add a machine ]
 Machine           System          Pool size                   Load budget   State
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ ╰─╯ build-linux-01  Linux amd64    ▓▓▓▓░░░░  8 CPU / 24 GiB   80%          (● Busy)        [Change the pool size] │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 ▌ ╰─╯ build-linux-02  Linux amd64    ▓▓▓▓▓▓░░  6 CPU / 20 GiB   75%          (● Busy)        [Change the pool size] │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 │ ╰─╯ win-build-01    Windows amd64  ▓▓▓░░░░░  6 CPU / 16 GiB   80%          (✓ Taking jobs)  [Change the pool size] │
 │ ╰─╯ mac-mini-01     macOS arm64    not set                    80%          (◌ Not taking jobs) [Change …]        │
 ▌ ╰─╯ build-linux-03  Linux amd64    ▓▓░░░░░░  4 CPU / 12 GiB   80%          (○ Offline)      [Change the pool size] │
```

Phone: each row becomes a tray with labelled lines; the button full width.

```
│ ╭────────────────────────────────╮ │
│ │ ╰─╯ build-linux-02    (● Busy) │ │
│ │ System      Linux amd64        │ │
│ │ Pool size   ▓▓▓▓▓▓░░ 6 CPU/20 GiB│
│ │ Load budget 75%                │ │
│ │ [ Change the pool size       ] │ │
│ ╰────────────────────────────────╯ │
```

### 3.3 machine (Setup > Machines > one machine): setup, the potting shed

The real page is nine sections, six screens tall, with no way to jump. Here: a head, a jump row, and the nine sections as trays in two columns.

Order: head (machine name 28 px, System, state tag; link `Open in Pool > Machines`) · jump row: nine tags `1 Facts` … `9 Remove crsp`, each with the glyph of its section's worst state; sticky under the prompt line; on a phone it scrolls with wrap to two lines · the nine sections in the real order, filling two columns by reading order (one column under 1024 px).

- **Facts, Service, When it works, Backends:** label and value lines.
- **Uptime:** first eight rows of the table, then `See all` (opens the rest in place).
- **Budget and slots:** the load budget as a number and the slot count; settings only.
- **Disk:** block meter with numbers; a near-full cache shows a `● Note` tag and `Wipe`.
- **Pool size:** the one place the machine is drawn as a pot on this page: an empty planter, 280 px wide, the lip on top, inside it two level meters (CPUs of cores, memory of memory) and on the ground line one empty hole `◡` per slot. No plants. Under it `Change the pool size` (the page's primary).
- **Remove crsp:** a tray with a 2 px `--t-problem` left bar; button outlined in `--t-problem`.
- No Step board here: the machine board is live and sits on the `runner` screen (3.10), as the baseline places it.

```
 crsp ❯ setup › machines › build-linux-02 ▌
 build-linux-02    Linux amd64    (● Busy)                                        Open in Pool > Machines
 (1 Facts ✓)(2 Uptime ✓)(3 Service ✓)(4 When it works ✓)(5 Backends ✓)(6 Budget and slots ✗)(7 Disk ●)(8 Pool size ✓)(9 Remove crsp)
 ╭─ 1 Facts ─────────────────────────────────────╮  ╭─ 2 Uptime ──────────────────────────────────────╮
 │ CPU            Intel Xeon E-2388G             │  │ (eight rows)                                    │
 │ Cores          8                              │  │                                      See all    │
 │ Memory         32 GB                          │  ╰─────────────────────────────────────────────────╯
 ╰───────────────────────────────────────────────╯  ╭─ 4 When it works ───────────────────────────────╮
 ╭─ 3 Service ───────────────────────────────────╮  ╰─────────────────────────────────────────────────╯
 ╰───────────────────────────────────────────────╯   ... 5, 6, 7 ...
 ╭─ 8 Pool size ─────────────────────────────────╮  ╭─ 9 Remove crsp ─────────────────────────────────╮
 │  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀               │  ▌                                                 │
 │  │ CPU    ▓▓▓▓▓▓░░  6 of 8      │             │  ▌ [ Remove crsp ]                                 │
 │  │ Memory ▓▓▓▓▓░░░  20 of 32 GiB│             │  ╰─────────────────────────────────────────────────╯
 │  │   ◡    ◡    ◡    ◡           │             │
 │  │ ──┴────┴────┴────┴────────── │             │
 │  ╰────────────────────────────╯               │
 │  [ Change the pool size ]                     │
 ╰───────────────────────────────────────────────╯
```

Phone: head, jump row (two lines of tags), the nine trays in one column; a small `↑` button in the ground bar returns to the jump row.

### 3.4 pool (Pool > Overview): pool, the greenhouse

Leads with: the Pool tree. A view switch in the tray's head offers the two shared parts, one at a time: `The pool as a map` (Pool tree, the default) and the Step board, scope `overview` (words from `ui.graph` and `ui.steps`, as the baseline).

Order: count line (the four tiles as one line of tags: `Running 8` `Starting 1` `Queued 11` `No runner fits 5`) · Pool tree | Step board · Queue plan (the tray) · Running · Routing labels in use.

- **Queue plan is the seed tray.** An ordered list (`ol`) drawn as a tray of cells, in queue order left to right, top to bottom. Each cell, 4 lines: place number and seed with the job name; `Why it waits` with its glyph; `Start` time; `Machine and runner` (or `not placed yet`). A cell that needs you has `--t-waiting-bg` fill and the `◷ Needs you` tag. Cells per row: 1 (phone), 2 (768), 3 (1024), 4 (1300), 6 (1600 and up). Choosing a cell opens the detail pane. The tray is the only form of this section; its markup is the ordered list, each cell's four lines labelled for a screen reader by the real column names (`Job`, `Why it waits`, `Start`, `Machine and runner`).
- **Running:** a compact list: plant head glyph by progress stage, job name, machine and slot, time; when empty, the empty sentence in a tray with one empty hole drawn above it.
- **Routing labels in use:** the table as rows of tags: label, `carried by`, `wanted by`.

```
 crsp ❯ pool › overview ▌
 Pool      (▶ Running 8) (◔ Starting 1) (◷ Queued 11) (◷ No runner fits 5)
 ╭─ [The pool as a map] [Steps] ───────────────────────────────────────────────────────────── [Pause] ──╮
 │ Demand tree: what asks for work        │ state  │        Supply tree: what you own                   │
 │ ▾ octo/app                             │        │ ▾ Linux                                            │
 │    ▶ typecheck ─────────────────────── running ───────▸ build-linux-01 slot 3                       │
 │    ◷ unit (node 24)                    waiting         ▾ build-linux-02  ✗ over its load budget      │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 Queue plan 11
 ╭────────────────────────┬────────────────────────┬────────────────────────┬────────────────────────╮
 │ 1 • unit (node 24)     │ 2 • build              │ 3 ◉ deploy             │ 4 • lint               │
 │ ◷ waits for a slot     │ ◷ waits for a slot     │ ◷ reserved             │ ◷ machine load too high│
 │ Start 14:36            │ Start 14:38            │ Start 14:40            │ Start --               │
 │ build-linux-01 · r2    │ build-linux-01 · r4    │ build-linux-01 · r1    │ build-linux-02 · r1    │
 ├────────────────────────┼────────────────────────┼────────────────────────┼────────────────────────┤
 │ 5 • terraform plan     │ 6 • tflint             │ ...                    │                        │
 │ (◷ Needs you)          │ (◷ Needs you)          │                        │                        │
 │ no runner with its labels│ no runner with its labels│                    │                        │
 │ not placed yet         │ not placed yet         │                        │                        │
 ╰────────────────────────┴────────────────────────┴────────────────────────┴────────────────────────╯
 ╭─ Running ──────────────────────────────────────╮ ╭─ Routing labels in use ─────────────────────────╮
```

Phone: count tags wrap; the part in its phone form; the tray one cell per row; Running; Routing labels.

```
│ Pool                               │
│ (▶ Running 8) (◔ Starting 1)       │
│ (◷ Queued 11) (◷ No runner fits 5) │
│ [The pool as a map][Steps] [Pause] │
│ ▾ octo/app                         │
│    ▶ typecheck        running      │
│ Queue plan 11                      │
│ ╭────────────────────────────────╮ │
│ │ 1 • unit (node 24)      14:36  │ │
│ │ ◷ waits for a slot             │ │
│ │ build-linux-01 · r2            │ │
│ ├────────────────────────────────┤ │
│ │ 5 • terraform plan (◷ Needs you)│ │
```

### 3.5 jobs (Pool > Jobs): pool

Leads with: the table. The picture is small here: one glyph per row.

Order: view chips (`All`, `Queue`, `Running`, `Done`, `Runs` as tags with counts) · filter row (search, State, Repository, Machine) · the Jobs table in one tray (Job, Status, Machine, Start, Why) · detail pane on choice.

- Status cell: the plant head of the job's state at one row high (`•` waiting, `,` starting, `\│/` running, `✿` success, `✗` failure, `◷` timed out, `⊘` cancelled, `?` lost) followed by the state tag. The tag is the cell's text; the glyph is `aria-hidden`.
- A running row shows its progress as a thin 2 px line under the row in `--t-ok`, width = progress (a CSS variable).
- Rows 44 px; the head row sticky under the prompt line. Rows of a run link to `run`.
- Group rule: a hairline and the date when the day changes; nothing else between rows.

```
 crsp ❯ pool › jobs ▌
 Pool      (All 30) (Queue 11) (Running 8) (Done 11) (Runs)
 [/ Job, workflow or repository          ]  State [All ▾]  Repository [All ▾]  Machine [All ▾]
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ Job                 Status             Machine           Start    Why                                │
 │ typecheck           \│/ (▶ running)    build-linux-01    14:29                                       │
 │ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ 62%                                                │
 │ unit (node 24)       •  (◷ waiting)    not placed yet    14:36    waits for a slot                   │
 │ terraform plan       •  (◷ waiting)    not placed yet    --       no runner with its labels          │
 │ lint                 ✿  (✓ success)    build-linux-01    14:21                                       │
 │ e2e (chromium)       ✗  (✗ failure)    build-linux-02    14:02                                       │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone: each job a tray row of two lines; chips wrap; filters fold behind one `Sort` / filter button row.

```
│ ╭────────────────────────────────╮ │
│ │ \│/ typecheck      (▶ running) │ │
│ │ build-linux-01 · 14:29         │ │
│ │ ━━━━━━━━━━━━━━━━━━━ 62%        │ │
│ ├────────────────────────────────┤ │
│ │  •  terraform plan (◷ waiting) │ │
│ │ no runner with its labels      │ │
```

### 3.6 repositories (Setup > Pool setup): setup, the potting shed

Leads with: the stake for the repository that is off or needs repair.

Order: stakes `Needs you` · reading strip (four readings: Machines, Runners, GitHub App, Repositories) with the note of the real page as a `● Note` line under it · `Using the pool` beside `Not using the pool` (tick lists) · GitHub App beside `Switch to crsp runners`.

- Tick lists: each repository a 44 px row with a real checkbox, the full name, its labels as tags; a repository that left the installation is disabled with its reason.
- The action row (`Add a repository`, `Turn on`, `Turn off`) sticks above the ground bar while a box is ticked, with the count; otherwise it sits in the head of `Using the pool` (primary: `Add a repository`).
- No job counts, no waits (live figures: rule 1). No plants.

```
 crsp ❯ setup › pool setup ▌
 Setup
 ◁○ ◷ Needs you  octo/infra …                                                                    [ Open ]
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ Machines 5        │ Runners 14        │ GitHub App …        │ Repositories 8                         │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ● Note  …
 ╭─ Using the pool 7 ──────────── [Add a repository] ─╮  ╭─ Not using the pool 1 ───────────────────────╮
 │ [ ] octo/app      (linux) (pool-main)              │  │ [ ] octo/docs                                │
 │ [x] octo/api      (linux) (pool-main)              │  ╰──────────────────────────────────────────────╯
 │ [ ] octo/infra    (pool-infra)  ◷                  │  ╭─ GitHub App ─────────────────────────────────╮
 ╰────────────────────────────────────────────────────╯  ╰──────────────────────────────────────────────╯
 ╭─ Switch to crsp runners ───────────────────────────╮
 ╭───────────────────────────── 1  [ Turn on ] [ Turn off ] ────────────────────────────╮  <- sticks above the ground bar
```

Phone: one column, same order; the sticky action row full width above the ground bar.

### 3.7 suggestions (Analytics > Suggestions)

Leads with: the best change and what it saves.

Order: second switch (`Do next`, `Tests`, `Guardrails`) as a segmented row · repository chips as tags · lead tray: suggestion 1 with its fix sentence, `Sure?`, `Who decides`, the saving in 28 px at the right, primary `Review the first change` · the list `Suggestions, best first`: suggestions 2 and on as rows in one tray (#, Change with the fix sentence under it, Sure?, Saves a week, Who decides). Suggestion 1 is not repeated in the list.

- `Saves a week` in each row is also drawn as a short block meter relative to the largest saving, with the number always printed.
- No plants: this page is advice, not live work.

```
 crsp ❯ analytics › suggestions ▌
 Analytics      [Do next | Tests | Guardrails]      (All) (octo/app) (octo/api) …
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ 1  Jobs wait a median of 4 min for a slot on the linux pool (octo/app)            Saves a week       │
 │    fix sentence                                                                     190 min          │
 │    Sure?  High      Who decides  You                              [ Review the first change ]        │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 Suggestions, best first
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │ #   Change                                              Sure?    Saves a week        Who decides     │
 │ 2   …                                                   High     ▓▓▓▓▓░░░ 120 min    You             │
 │       fix sentence                                                                                   │
 │ 3   …                                                   Medium   ▓▓▓░░░░░  70 min    …               │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone: the lead tray stacks (saving above the button); each further suggestion a tray of labelled lines.

### 3.8 add-machine (the wizard): setup, the potting shed

Shape: a vine and a pot. At the left a vertical stem with the five steps as nodes on it; at the right one tray with the current step's body; at the far right (1300 px and up) an empty planter that fills as the join proceeds. The planter is the progress picture; the `Live progress` lines are the truth.

Shared wizard behaviour (data only from the page): later steps cannot be pressed; `Stop` exists only while `state.stop` is set; the button that starts work is disabled and shows its busy word while it runs.

Stem nodes by status: `✓` done (`--t-ok`, a leaf `╲` drawn on the stem beside it) · `▶` current (`--t-accent`, bold name) · `·` later (`--t-text-3`, `aria-disabled`) · `✗` failed (`--t-problem`). The stem line is solid up to the current node and dotted after it.

The planter beside the body shows the three `Live progress` steps as growth of one plant, each with its words printed under the pot: nothing in the pot (later); a seed `•` in the hole (`Waiting for the agent` done); a sprout `,` (`Agent connected` done); a full plant with `✿` (`Machine ready` done).

| State             | Stem                          | Body tray                                                                                                                                                        | Planter                                 | Buttons                                                          |
| ----------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | ---------------------------------------------------------------- |
| `first-run`       | step 1 current, rest later    | `System`: three large choice cards; `How to join`: three options; `Nothing has changed yet.` as a quiet line.                                                    | empty pot, hole `◡`                     | primary = the state's `primary`; no Stop                         |
| `running`         | `Joining the machine` current | `Command` in a framed box with `Copy`; `One-time join code` in 20 px spaced type; `Live progress`: three lines with `✓` / `▶` + caret / `·`; the state's `line`. | grows with the progress steps           | primary disabled, shows the busy word; `Stop` outlined beside it |
| paused            | as running                    | the active progress line loses its caret; a `⏸ PAUSED` tag at the head of `Live progress`.                                                                       | holds its stage; tag `⏸` under it       | as running                                                       |
| stopped           | current node becomes `■`      | progress lines frozen; `Nothing has changed yet.`; the state's `line`.                                                                                           | holds its stage, dimmed to `--t-text-2` | primary `Start again`                                            |
| `failed`          | current node `✗`              | the failed line `✗` in `--t-problem` with the state's `line` under it in a `--t-problem-bg` block.                                                               | stem with `✗` head, bent (`│/`)         | primary `Try again`; `Start again` as a link                     |
| `done`            | all `✓`                       | `What really happened.` then the result as label and value lines (machine, system, state tag `Taking jobs`).                                                     | full plant, `✿` (appears once, 300 ms)  | primary = the state's `primary` (to the machine)                 |
| done after reload | all `✓`                       | identical to done                                                                                                                                                | full plant, no motion                   | identical to done                                                |

```
 crsp ❯ setup › machines › add a machine ▌
 Add a machine
   │
   ✓ System            ╭──────────────────────────────────────────────────────╮      ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
   │╲                  │ Joining the machine                                  │      │                    │
   ✓ How to join       │ Command                                    [ Copy ]  │      │                    │
   │╲                  │ ┌──────────────────────────────────────────────────┐ │      │         ,          │
   ✓ Review            │ │ curl -fsSL … | sh -s -- --code …                 │ │      │         ╵          │
   │╲                  │ └──────────────────────────────────────────────────┘ │      │ ────────┴───────── │
   ▶ Joining the       │ One-time join code    7K42-QM9X                      │      ╰────────────────────╯
   ┊   machine         │ Live progress                                        │      ✓ Waiting for the agent
   ┊                   │ ✓ Waiting for the agent                              │      ▶ Agent connected
   · Done              │ ▶ Agent connected ▌                                  │      · Machine ready
                       │ · Machine ready                                      │
                       │ [ Waiting for the agent … ] (disabled)     [ Stop ]  │
                       ╰──────────────────────────────────────────────────────╯
```

Under 1300 px the planter moves into the body tray, above `Live progress`, 160 px wide; the progress words are then printed once (in the list), not again under the pot.

Phone: the stem lies down as five nodes on one line with `4 / 5` and the current step's name under it; the body tray full width; the planter 120 px, centred above `Live progress`; buttons full width, `Stop` under the primary; the command box wraps and `Copy` is a full-width button.

```
│ Add a machine                      │
│ ✓───✓───✓───▶┄┄┄·      4 / 5       │
│ Joining the machine                │
│ ╭────────────────────────────────╮ │
│ │ Command                        │ │
│ │ ┌────────────────────────────┐ │ │
│ │ │ curl -fsSL … | sh -s --    │ │ │
│ │ │   --code …                 │ │ │
│ │ └────────────────────────────┘ │ │
│ │ [ Copy                       ] │ │
│ │ One-time join code  7K42-QM9X  │ │
│ │            ,                   │ │
│ │          ──┴──                 │ │
│ │ ✓ Waiting for the agent        │ │
│ │ ▶ Agent connected ▌            │ │
│ │ · Machine ready                │ │
│ │ [ Waiting for the agent …    ] │ │
│ │ [ Stop                       ] │ │
```

### 3.9 run (Pool > Jobs > a run): pool

Leads with: the board's status line, as the page's lead sentence, 16 px, directly under the title.

Order: head (title `Run`, the run key, repository, workflow and branch as tags; trail back to Jobs in the prompt line) · `<StepBoard scope="run" subject={run}>` in a tray spanning the page.

Nothing else: the board's tree and table views are inside the part; a second list of the same jobs would show them twice. No plants are drawn here: the board's cards already carry glyph and update line, and plants beside them would be the same jobs again.

```
 crsp ❯ pool › jobs › run 4118 ▌
 Run 4118      (octo/api) (ci.yml) (main)
 Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting
 ╭──────────────────────────────────────────────────────────────────────────── [Board][Tree][Table] ───╮
 │ Queued      Finding a runner   Waiting for room   Starting      Running            Finished          │
 │             ╭──────────────╮   ╭──────────────╮                 ╭──────────────╮   ╭──────────────╮  │
 │             │◷ terraform   │   │◷ unit        │                 │▶ typecheck   │   │✓ lint        │  │
 │             │ no runner …  │   │ waits for …  │                 │ running 2 min│   │ success      │  │
 │             ╰──────────────╯   ╰──────────────╯                 ╰──────────────╯   ╰──────────────╯  │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

The layout rounds the tray around the part and sets its heading in the layout's type; the columns, cards and status line are the part's.

Phone: head, status line, the part in its phone form.

```
│ Run 4118                           │
│ (octo/api) (ci.yml) (main)         │
│ Run 4118 on octo/api: 3 of 7 jobs  │
│ finished, 2 running, 2 waiting     │
│ (Step board, phone form)           │
```

### 3.10 runner (a runner): pool, one plant

Leads with: the plant itself. This is the one screen where the metaphor is large: the runner is drawn as one plant, big, with its tag.

Order: head tray: at the left the big plant; at the right the runner's facts (name 28 px, machine as a link, backend, labels as tags, persistence, age, state tag) and, when it holds a job, the current job line (name, repository, the update line, progress in numbers) · `<StepBoard scope="runner" subject={runner}>` · `<StepBoard scope="machine" subject={machine}>` (one lane per runner; this runner's lane marked `You are here` with a 2 px `--t-accent` bar in the tray's left edge).

The big plant: the same alphabet at 3× (type 42 px, line height 1), in a pot 200 px wide. Stem rows from progress as in the alphabet; while `running` the head row sways (section 8). States: `idle` = pot with `·`; `starting` = `,`; `running` = stem and leaves; after `success` = `✿` until the next job; `failed` runner = `✗` bent; `offline` = `×`, dimmed. Its tag under the pot repeats the state word; the plant is `aria-hidden`.

Both boards share one clock (`PartsLive`); the Pause is on the first board's head; the second shows only the `PAUSED` mark.

```
 crsp ❯ setup › machines › build-linux-01 › build-linux-01-r2 ▌
 ╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
 │   ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀      build-linux-01-r2                                         (▶ busy)         │
 │   │      \│/       │      Machine     build-linux-01                                                 │
 │   │       │        │      Backend     Container        Kind  Ephemeral       Age  3 min 12 s         │
 │   │       │        │      Labels      (linux) (pool-main)                                            │
 │   │ ──────┴─────── │      Current job typecheck · octo/app                                           │
 │   ╰────────────────╯                  running 2 min 41 s on build-linux-01 slot 3 · 62%              │
 │        (▶ running)                                                                                   │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╭─ Runner build-linux-01-r2: 1 running, 1 waiting ───────────────────────────────────────── [Pause] ──╮
 │ Queued | Finding a runner | Waiting for room | Starting | Running | Finished                         │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
 ╭─ Machine build-linux-01 ────────────────────────────────────────────────────────────────────────────╮
 │ r1                                                                                                   │
 ▌ r2  You are here                                                                                     │
 │ r3 …                                                                                                 │
 ╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone: the plant (pot 140 px) centred with its tag, the facts under it, then the two boards.

```
│        ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀            │
│        │     \│/      │            │
│        │      │       │            │
│        │ ─────┴────── │            │
│        ╰──────────────╯            │
│          (▶ running)               │
│ build-linux-01-r2                  │
│ Machine   build-linux-01           │
│ Backend   Container                │
│ Labels    (linux) (pool-main)      │
│ (Step board, runner; then machine) │
```

### 3.11 ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

Choosing a look is choosing what to plant: layouts are packets on a rack, themes are pots of colour.

Order: **Layout** (full width) · **Theme** (full width) · **Graphs**, **Text size**, **Mode** side by side (three trays; one column on a phone).

- **Layout cards (packets):** a `radiogroup`; each card is a packet: a tray 220 px wide with a folded top (a 12 px band in `--t-bg-2` with a centred hanging hole `○`), then the layout name (16 px, bold), the live preview (the shell's shared preview, drawn with the current theme, 16:10, 6 px corners), the description (`--t-text-2`, three lines at most), and the credits line (12 px). The whole card is the radio. The current one has a 2 px `--t-accent` frame, the `✓` tag with the word the data gives for the current choice, and its top band in `--t-accent`. Cards per row: 2 (phone), 3 (768), 4 (1024 and 1300), 5 (1600), 6 (1920). Choosing one switches the app and stays here.
- **Theme swatches (pots):** a `radiogroup`. First the layout's own theme, `Greenhouse (Default)`, then the twelve. Each theme is one item: its name over a pair of small pots, dark at the left and light at the right. A pot is a mini planter 72 × 48 px: lip in that theme's `accent`, body in that theme's `bg-1`, `Aa` in that theme's `text`, a dot each in its `ok`, `waiting` and `problem`. Each pot is a radio named `<theme> Dark` / `<theme> Light`. The current pot has a 2 px `--t-focus` ring and a `✓` above its lip. Items per row: 2 (phone), 4 (768), 5 (1024 and 1300), 7 (1600 and up, two rows for thirteen). The theme named Phosphor is a pot here; the layout named Phosphor is a packet above; the default line always reads `<Layout name> (Default)`.
- **Graphs, Text size, Mode:** each a tray with one segmented `radiogroup` (Mode: `System`, `Dark`, `Light`), 44 px high segments, the current one filled `--t-accent`. Saved at once.

```
 crsp ❯ settings › ux ▌
 UX
 Layout
 ╭────○────╮ ╭────○────╮ ╭────○────╮ ╭────○────╮
 │▓▓▓▓▓▓▓▓▓│ │         │ │         │ │         │
 │Greenhouse│ │Classic  │ │Bulletin │ │Ledger   │   …
 │┌───────┐│ │┌───────┐│ │┌───────┐│ │┌───────┐│
 ││preview││ ││preview││ ││preview││ ││preview││
 │└───────┘│ │└───────┘│ │└───────┘│ │└───────┘│
 │Machines │ │descript.│ │descript.│ │descript.│
 │as plant…│ │         │ │         │ │         │
 │Design: …│ │Design: …│ │Design: …│ │Design: …│
 │ (✓ …)   │ │         │ │         │ │         │
 ╰─────────╯ ╰─────────╯ ╰─────────╯ ╰─────────╯
 Theme
 Greenhouse (Default)     Phosphor               Tokyo Night            Catppuccin             Gruvbox
    ✓
 ▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀      ▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀      ▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀      ▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀      ▀▀▀▀▀▀▀  ▀▀▀▀▀▀▀
 │Aa ●●●│  │Aa ●●●│      │Aa ●●●│  │Aa ●●●│      │Aa ●●●│  │Aa ●●●│      │Aa ●●●│  │Aa ●●●│      │Aa ●●●│  │Aa ●●●│
 ╰─────╯  ╰─────╯      ╰─────╯  ╰─────╯      ╰─────╯  ╰─────╯      ╰─────╯  ╰─────╯      ╰─────╯  ╰─────╯
 ╭─ Graphs ─────────────────╮ ╭─ Text size ──────────────╮ ╭─ Mode ───────────────────────╮
 │ [ … | … | … ]            │ │ [ … | … | … ]            │ │ [ System | Dark | Light ]    │
 ╰──────────────────────────╯ ╰──────────────────────────╯ ╰──────────────────────────────╯
```

Phone:

```
│ UX                                 │
│ Layout                             │
│ ╭──────○──────╮  ╭──────○──────╮   │
│ │ Greenhouse  │  │ Classic     │   │
│ │ ┌─────────┐ │  │ ┌─────────┐ │   │
│ │ │ preview │ │  │ │ preview │ │   │
│ │ └─────────┘ │  │ └─────────┘ │   │
│ │ (✓ …)       │  │             │   │
│ ╰─────────────╯  ╰─────────────╯   │
│ Theme                              │
│ Greenhouse (Default)   Phosphor    │
│ ▀▀▀▀▀▀ ▀▀▀▀▀▀         ▀▀▀▀▀▀ ▀▀▀▀▀▀│
│ │Aa●●●││Aa●●●│        │Aa●●●││Aa●●●││
│ ╰────╯ ╰────╯         ╰────╯ ╰────╯│
│ ╭─ Mode ───────────────────────╮   │
│ │ [ System | Dark | Light ]    │   │
```

## 5. Type

One face. A second face was weighed (a rounded or serif face for titles would add warmth) and refused: no web font may be loaded, the system faces that would do it differ on every platform, and plants are drawn in the text grid, so a title in another face would sit on a different rhythm from the picture under it. Warmth comes from colour, round shapes and space; the type stays a terminal.

- **Stack:** `ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace`; `font-variant-numeric: tabular-nums`; `font-variant-ligatures: none`.

| Step    | Size / line   | Weight | Use                                                                                                        |
| ------- | ------------- | ------ | ---------------------------------------------------------------------------------------------------------- |
| display | 28 px / 36 px | 600    | Page title, the numbers of the reading strip, the name on the runner and machine head                      |
| number  | 20 px / 28 px | 600    | A saving, the join code, a count in a section head                                                         |
| head    | 16 px / 24 px | 600    | Section titles, the lead sentence of `run`, planter names                                                  |
| body    | 14 px / 22 px | 400    | Text, table cells (the line is 22 px, looser than the console's 20: this layout breathes)                  |
| strong  | 14 px / 22 px | 600    | Names in rows, the current place                                                                           |
| small   | 12 px / 16 px | 400    | Labels over readings, tags, column heads, the word under a hole (11 px allowed there only), cli, key hints |
| plant   | 14 px / 14 px | 400    | The plant alphabet: line height equals font size so stems join (42 px / 42 px for the big plant)           |

- **Case:** sentence case as the data gives it. No upper-case transform anywhere (the calm of this layout depends on it); column heads are `small`, `--t-text-2`, not capitals. State words keep the data's case (`waiting`, `Not taking jobs`).
- **Numbers:** right-aligned in tables; in the reading strip left-aligned under their label.
- **Plant cells:** `white-space: pre`, a fixed width in `ch`, `line-height: 1`, `aria-hidden="true"`, `user-select: none`.
- Text size setting scales every step; plant cells scale with it.

## 6. Space and shape

- **Unit:** 4 px. Scale: 4, 8, 12, 16, 24, 32, 48. Section gap 24 px; inside a tray 16 px (phone 12 px); between a section title and its tray 8 px.
- **Corners:** trays 10 px; planters 0 at the top and 14 px at the bottom; tags 6 px; buttons 8 px; inputs 8 px; segmented controls 8 px with square inner joints; the detail pane 10 px at its page-side corners. Keycaps 4 px.
- **Borders:** trays have none: they are told from the page by tone (`--t-bg-1` on `--t-bg-0`). Lines only where they separate data: hairlines (`--t-divider`) between readings, tray cells and table rows; `--t-border` for controls, the trellis line, the ground line and plant stems. This answers "flat or boxy": there is no frame around a section.
- **Depth:** by tone only. No shadow, except the detail pane and sheets: `0 8px 24px color-mix(in srgb, var(--t-bg-0) 70%, transparent)`.
- **Box-drawing:** used for the trellis (`│ ├─ └─`), stems and ground lines (`│ ┴ ─`), and the command box of the wizard. Never as a frame around a section.
- **Density:** comfortable. Rows 44 px; a planter about 190 px high at 1300 px; at most seven sections on a screen before the fold matters.
- **Measure:** the page fills what the trellis and pane leave, up to 1560 px, on a 12-column grid. Text lines (leads, sentences in stakes) stop at 80 characters even in a wide tray. Planters and tray cells take more per row as width grows (the tables in section 2 and 3.4); they never stretch wider than 360 px each.
- **The ground line:** every planter's holes sit on one line 12 px above its bottom edge; in a row of planters those lines are at the same height, so the bench reads as one line across the page. Give planters in a row equal height.

## 7. Decoration and terminal feeling

| Decoration                                                   | Rule                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Plants                                                       | Only where section 3 places them: Overview Machines, Next to start and the Queue plan tray (seeds), Running and Jobs (one-row heads), the wizard planter, the runner's big plant. Never in the frame, never as a page ornament, never on a Setup list. |
| Planter lip                                                  | The 4 px `--t-accent` bar. The only filled accent shape besides primary buttons and the current place.                                                                                                                                                 |
| Soil                                                         | Below the ground line of a planter, a 12 px band of `color-mix(in srgb, var(--t-accent) 22%, var(--t-bg-1))`. No texture characters.                                                                                                                   |
| Prompt and caret                                             | The prompt line `crsp ❯ … ▌`: `crsp` in `--t-text-2`, `❯` in `--t-accent`, the place in `--t-text`, a block caret blinking at 1000 ms. One caret per screen, plus the active progress line of the wizard.                                              |
| Key hints                                                    | Keycaps in the ground bar (1 px `--t-border`, 4 px corners, 12 px). `Ctrl+K` on the top bar. A digit `1` to `7` beside each trellis node on hover or focus and always while `?` is held.                                                               |
| Cli                                                          | The screen's `cli` in the ground bar with `Copy`; a section's own `cli` as a `small` line at the right of its title.                                                                                                                                   |
| Block meters                                                 | `▓` and `░`, 8 or 10 cells, the budget mark `│` in the meter, numbers always printed. Fill `--t-ok` under budget, `--t-problem` over it (with the words `over its load budget`).                                                                       |
| Tags                                                         | The hole dot at the left of each tag is `--t-bg-0` (it shows the page through the tag).                                                                                                                                                                |
| Trellis twigs                                                | The current area's twigs may end in a small leaf `▸` for the current page only. No leaves on other items.                                                                                                                                              |
| Glasshouse panes, sun, rain, insects, pots with faces, emoji | Not allowed.                                                                                                                                                                                                                                           |
| Glow, gradients, scan lines, ANSI bars, textures             | Not allowed. Flat tonal fills only.                                                                                                                                                                                                                    |
| Colour of flowers                                            | `--t-info` always. One flower colour; it changes with the theme.                                                                                                                                                                                       |

Budget: on any screen the plant drawings together take less than a third of the first view; the rest is words and numbers. If a screen looks like a picture with captions, it is wrong: it must look like a console with a picture in it.

Terminal feeling comes from: the prompt line that is also the command line, the tree-drawn navigation, keycaps, block meters, monospace everywhere, and plants that are plainly typed characters on a text grid.

Every colour comes from the `--t-*` variables or a `color-mix` of them. No literal outside `theme.ts`.

## 8. Motion

| Event                                  | What moves                                                                                                                                                      | Time                     | Reduced motion |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | -------------- |
| Progress crosses a stage (25, 50, 75%) | The plant gains one stem row: the head row moves up one line and the new `│` appears under it.                                                                  | 240 ms, ease-out         | A swap         |
| A job starts in a slot                 | The hole's `◡` or `·` is swapped for `,`.                                                                                                                       | 150 ms cross-fade        | A swap         |
| A job succeeds                         | The head row swaps to `✿`, which scales from 0.6 to 1 once.                                                                                                     | 300 ms, ease-out         | A swap         |
| A job fails, times out, is cancelled   | The head row swaps to its glyph; the top stem row swaps to the bent form for failure. No shake.                                                                 | 150 ms                   | A swap         |
| A job is queued                        | Its cell appears at the end of the tray: opacity 0 to 1 and 4 px down to 0.                                                                                     | 200 ms                   | It appears     |
| A queued job leaves the tray           | Its cell fades; the cells after it move up by one place.                                                                                                        | 200 ms; the shift 240 ms | A swap         |
| Running, on the runner screen only     | The head row of the big plant sways ±2° about the stem top. One plant, one screen.                                                                              | 4 s loop, ease-in-out    | Still          |
| Step board, Pool tree                  | The parts' own motion. The layout adds nothing.                                                                                                                 | part                     | part           |
| A number in the reading strip changes  | A swap, then a 600 ms fade of a `--t-accent` underline.                                                                                                         | 600 ms                   | A swap         |
| Choosing a row or cell                 | The detail pane slides in 16 px with a fade.                                                                                                                    | 160 ms                   | It appears     |
| Caret                                  | Blink 1000 ms.                                                                                                                                                  | steady                   | Solid          |
| Paused                                 | Plants and tray hold. `PAUSED` tag in the head of the live section with the count of `events waiting`. On resume, changes apply as swaps (no replay of growth). |                          | same           |

No small plant ever moves on its own: on Overview, Pool and Jobs a plant changes only when its job's data changes. No hover bounce, no page-load growth.

## 9. States

Colour never alone: the tag gives glyph and word for every plant, seed and hole.

| State           | Tag glyph | Word (from the data)                         | Colour role                                 | Picture                                                      |
| --------------- | --------- | -------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------ |
| Running         | `▶`       | `running`                                    | `--t-ok` (alive)                            | stem and leaves, height by progress                          |
| Starting        | `◔`       | `starting`                                   | `--t-info`                                  | sprout `,`                                                   |
| Waiting         | `◷`       | `waiting` + the wait reason                  | `--t-waiting`                               | seed `•` in a tray cell                                      |
| Reserved        | `◷`       | `Reserved`                                   | `--t-waiting`                               | ringed seed `◉`                                              |
| Needs you       | `◷`       | `Needs you`                                  | `--t-waiting` on `--t-waiting-bg`           | a stake; a tray cell with the tinted fill                    |
| Problem         | `✗`       | `Problem`, `failure`, `over its load budget` | `--t-problem` on `--t-problem-bg`           | head `✗`, bent stem; a stake                                 |
| Timed out       | `✗`       | `timed out`                                  | `--t-problem`                               | head `◷` on a full stem                                      |
| Lost            | `?`       | `lost`                                       | `--t-text-2`                                | stump with `?`                                               |
| Cancelled       | `⊘`       | `cancelled`                                  | `--t-text-2`                                | cut stem `⊘`                                                 |
| Done            | `✓`       | `success`, `finished`, `Taking jobs`         | `--t-ok` (the tag); `--t-info` (the flower) | flower `✿` on a full stem                                    |
| Note            | `●`       | `Note`                                       | `--t-note` on `--t-note-bg`                 | none                                                         |
| Busy (machine)  | `●`       | `Busy`                                       | `--t-text`                                  | planter with plants                                          |
| Not taking jobs | `◌`       | `Not taking jobs`                            | `--t-waiting`                               | planter whose lip is `--t-waiting`, dashed                   |
| Offline         | `○`       | `Offline`, `offline`                         | `--t-text-2`                                | planter dimmed, lip `--t-text-3`, holes `×`; keeps its place |
| Paused          | `⏸`       | `PAUSED`, `Paused`                           | `--t-note`                                  | nothing moves; the tag in the section head                   |
| Idle / free     | `·` / `◡` | `idle`, `free`                               | `--t-text-3`                                | bare ground / empty hole                                     |

- **Empty:** a tray with one empty hole on a short ground line (`◡` on `──┴──`, `--t-text-3`), and under it the data's empty sentence, centred, `--t-text-2`. An empty lane is one thin line (the part's rule).
- **Loading:** the tray keeps its title; its body shows three seeds `• • •` that light in turn (`--t-text-3` to `--t-text`, 900 ms loop; still under reduced motion) and the word from `busy.loading`.
- **Error:** a stake in `--t-problem-bg` with `✗ Problem`, the error sentence, and `Try again`.
- **Disabled / inert:** `--t-text-3`, `aria-disabled="true"`, shown, default cursor; a nav item not in the prototype has `ui.shell.notBuilt` as its title text.
- **Focus:** 2 px `--t-focus` outline, offset 2 px, following the shape's corners.
- **Selected:** `--t-bg-2` fill and a 2 px `--t-accent` bar at the left.
- **Over budget:** the planter keeps its `--t-accent` lip; the meter turns `--t-problem`, and the line `✗ over its load budget` sits directly under the name. The lip never turns red: red is for the words.

## 10. Default theme: `Greenhouse (Default)`

Dark is the greenhouse at night: moss-black page, leaf-tinted surfaces, terracotta accent. Light is morning: cream page, warm white trays, fired-clay accent. Ratios are WCAG contrast against each background step; text needs 4.5, borders and focus 3.

### Dark

| Variable     | Value     | on `bg-0` | on `bg-1` | on `bg-2` | Other               |
| ------------ | --------- | --------- | --------- | --------- | ------------------- |
| `bg-0`       | `#11140f` |           |           |           | the page            |
| `bg-1`       | `#1a1f17` |           |           |           | trays, planters     |
| `bg-2`       | `#283022` |           |           |           | selected, pane      |
| `text`       | `#eef1e4` | 16.2      | 14.6      | 11.9      |                     |
| `text-2`     | `#bcc4ab` | 10.3      | 9.3       | 7.6       |                     |
| `text-3`     | `#a0a88f` | 7.5       | 6.8       | 5.5       |                     |
| `border`     | `#7d8a6c` | 5.1       | 4.6       | 3.7       |                     |
| `divider`    | `#2f3729` | 1.5       | 1.4       | 1.1       | quiet line only     |
| `accent`     | `#f29a72` | 8.5       | 7.7       | 6.3       |                     |
| `on-accent`  | `#2a1206` |           |           |           | 8.1 on `accent`     |
| `ok`         | `#86d98f` | 10.9      | 9.9       | 8.0       | 9.0 on `ok-bg`      |
| `ok-bg`      | `#17291a` |           |           |           | `text` on it 13.4   |
| `waiting`    | `#f2cc60` | 12.0      | 10.8      | 8.8       | 9.5 on `waiting-bg` |
| `waiting-bg` | `#2d2814` |           |           |           | `text` on it 12.9   |
| `problem`    | `#ff8c82` | 8.2       | 7.4       | 6.1       | 7.1 on `problem-bg` |
| `problem-bg` | `#331b19` |           |           |           | `text` on it 14.0   |
| `note`       | `#7cc9ea` | 10.1      | 9.1       | 7.4       | 8.4 on `note-bg`    |
| `note-bg`    | `#15262f` |           |           |           | `text` on it 13.6   |
| `info`       | `#d6a8f5` | 9.5       | 8.6       | 7.0       | the flower          |
| `focus`      | `#f29a72` | 8.5       | 7.7       | 6.3       |                     |

### Light

| Variable     | Value     | on `bg-0` | on `bg-1` | on `bg-2` | Other               |
| ------------ | --------- | --------- | --------- | --------- | ------------------- |
| `bg-0`       | `#f3eee0` |           |           |           | the page            |
| `bg-1`       | `#fffdf5` |           |           |           | trays, planters     |
| `bg-2`       | `#e7e0cb` |           |           |           | selected, pane      |
| `text`       | `#20261a` | 13.4      | 15.2      | 11.8      |                     |
| `text-2`     | `#48503d` | 7.3       | 8.3       | 6.4       |                     |
| `text-3`     | `#565d49` | 5.9       | 6.7       | 5.2       |                     |
| `border`     | `#6b7359` | 4.3       | 4.9       | 3.8       |                     |
| `divider`    | `#d9d2bc` | 1.3       | 1.5       | 1.1       | quiet line only     |
| `accent`     | `#9a3a18` | 6.1       | 6.9       | 5.3       |                     |
| `on-accent`  | `#fffdf5` |           |           |           | 6.9 on `accent`     |
| `ok`         | `#1a6028` | 6.6       | 7.5       | 5.8       | 6.4 on `ok-bg`      |
| `ok-bg`      | `#dff0d9` |           |           |           | `text` on it 13.0   |
| `waiting`    | `#6e4b00` | 6.8       | 7.7       | 6.0       | 6.5 on `waiting-bg` |
| `waiting-bg` | `#f6e9c1` |           |           |           | `text` on it 12.8   |
| `problem`    | `#a3251e` | 6.4       | 7.3       | 5.6       | 5.8 on `problem-bg` |
| `problem-bg` | `#f7ded9` |           |           |           | `text` on it 12.1   |
| `note`       | `#0c5673` | 7.0       | 7.9       | 6.1       | 6.7 on `note-bg`    |
| `note-bg`    | `#dcecf2` |           |           |           | `text` on it 12.8   |
| `info`       | `#652f8e` | 7.7       | 8.8       | 6.8       | the flower          |
| `focus`      | `#9a3a18` | 6.1       | 6.9       | 5.3       |                     |

### Derived colours (never literals)

| Use                        | Formula                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| Soil band                  | `color-mix(in srgb, var(--t-accent) 22%, var(--t-bg-1))`                                  |
| Planter lip                | `var(--t-accent)`; not taking jobs: `var(--t-waiting)` dashed; offline: `var(--t-text-3)` |
| Leaves, running stem head  | `var(--t-ok)`                                                                             |
| Flower                     | `var(--t-info)`                                                                           |
| Stem, ground line, trellis | `var(--t-border)`; the stem of a dimmed plant `var(--t-text-3)`                           |
| Seed                       | `var(--t-waiting)`                                                                        |
| Pane and sheet shadow      | `0 8px 24px color-mix(in srgb, var(--t-bg-0) 70%, transparent)`                           |
| Tag hole                   | `var(--t-bg-0)`                                                                           |
| Progress line under a row  | `var(--t-ok)`                                                                             |

Text is never placed on the soil band. With the twelve console themes, trays are told from the page by `bg-1` on `bg-0`; where a theme's two steps are closer than 1.15 to 1, give trays and planters a 1 px `--t-divider` outline, by one rule for all themes.

## 11. What the coding agent must check by eye

1. **Glyphs first.** Before anything else, render the plant alphabet of section 1 in the test browser at 14 px and 42 px. `✿ ◷ ⊘ ◉ ◡ ❯ ▸ ⏸` must be monochrome text in the theme's colour, one cell wide, not emoji, not empty boxes. Apply the fallback of section 1 if not. Stems must join: no gap between `│` rows.
2. **Every plant has a tag.** On Overview, Pool, Jobs, the wizard and the runner screen, point at any plant, seed or hole: its state word from the data is visible next to it. Turn the pictures off (`[aria-hidden]{visibility:hidden}` in dev tools): the page still says everything.
3. **No gardening word is printed.** Search the rendered text of every screen for words that are not in `src/data.ts`; the no-copy scan agrees.
4. **Setup has no plants.** machines, machine, repositories, add-machine (apart from the wizard's own planter, which shows join progress, not jobs): no plant in a slot, no seed, no job name, no load-now figure.
5. **One bench line.** In a row of planters the ground lines are at one height; planters are equal height; the lip overhang does not cause sideways scroll at 360 px.
6. **Console with a picture, not a picture with captions.** At 1300 × 900 on Overview, plants take less than a third of the view; the stakes and the reading strip are read first.
7. **Nothing twice.** Overview planters show no job names; `run` shows only the board; suggestion 1 is not repeated in the list; the wizard's progress words print once under 1300 px.
8. **Wizard, every state:** first run, running, paused, stopped, failed, done, done after reload. Later nodes cannot be pressed; Stop only while the job can stop; the primary is disabled and says its busy word while it runs; done shows the result and the flower without motion after reload.
9. **Widths:** 360, 393, 768 (lying trellis, two rows), 1024, 1300, 1600, 1920. No sideways scroll; no native scroll bar inside the page; at 1920 the five planters sit on one line and the page stops at 1560 px.
10. **The ground bar never covers content:** scroll each screen to its end on a phone and on a desktop.
11. **Themes:** default dark and light, plus one dark and one light console theme (suggest Gruvbox dark and Nord light): trays still part from the page; the lip, leaves, seed and flower are four different colours or, where a theme makes two of them alike, still told apart by glyph and tag; text at least 4.5 to 1.
12. **Shared parts untouched inside:** only the tray around them and their heading type are Greenhouse's.
13. **Reduced motion:** no growth animation, no sway, no seed pulse; states swap.
14. **Human checks no test can do:** the page looks like one frame with its siblings; the words read as a person would say them; the next action is the obvious one; the metaphor makes a newcomer smile and never makes them guess.

## Words this layout needs

None of its own. One entry is needed in `src/data.ts` (shell owner, not the layout folder): the `layouts` entry (`greenhouse`, `Greenhouse`, the description in section 1). Every other word in the wireframes is in `ui` or the page data. If a label drawn above is missing in the data when you build (for example `Current job` on the runner head exists as a column word; a count label may not), leave the label out, keep the value, and list it in your report.
