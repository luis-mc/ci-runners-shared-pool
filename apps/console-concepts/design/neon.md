# Neon: design sheet (LOOK78)

Credits: as the table in `V3-BRIEF.md` ("Who designs and who codes"). The coding agent rebuilds `src/layouts/neon/` to this sheet (the round-two code is the start, not the limit). Where the sheet is silent, pick the plainest option. Every word on screen comes from `src/data.ts` and `src/pages.ts`; this sheet names the field and invents no word.

## 1. Name, slug, one line

- **Name:** Neon. **Slug:** `neon`.
- **One line:** a night-city terminal: deep violet-black, soft rounded cards, flat pink buttons, and light that glows only where something is alive right now.
- **What the person feels:** the pool is awake. The eye goes to the few lit things (a running job, the live dot, the focused control) because everything else is calm and flat.
- **Unmistakable at a glance by:** the violet-black page; the one thin horizon line of pink to violet to cyan under the header; pill-shaped menu items; count tiles shaped like lit keys; a hero sentence on Overview; rounded rows instead of ruled tables.
- **Range:** fun, modern-cool. It is the most colourful of the three sheets in this pull request. Not a copy of any product or of a known terminal theme: the palette is its own (section 10).
- **The owner's note on round two** ("a little less gradients in buttons and titles") and what this sheet does about it:

| Round two                                                    | Round three                                                                                                           |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Page title and hero sentence filled with a gradient          | Flat `text`. The count in the hero takes one flat state colour.                                                       |
| Primary buttons filled with a pink to cyan gradient          | Flat `accent` fill, `on-accent` text.                                                                                 |
| Big numerals filled with a gradient                          | Flat, in the colour of their tone.                                                                                    |
| Every card, chip and menu item had a glowing edge            | Flat 1 px edges. Glow only on the four things of section 7.                                                           |
| The hero repeated the header's status; six "Needs you" cards | The status is shown once (rule 2). `Needs you` holds only what needs the person (`data.needsYou`), as two short rows. |
| A giant page title took 120 px                               | Title 22 px on one line with the lead.                                                                                |

The one gradient that stays is the horizon line: 2 px tall, under the header, on every page. It is the signature, and it is not a button or a title.

## 2. The frame

Top to bottom:

1. **Header**, 56 px, transparent over the page. Left: `◆` in `accent` and the product name (`nav.header.product`, 16 px weight 700). Then two chips: the pool status (`nav.header.status`, with `✓` in `ok` or `◷` in `waiting`) and the live chip (`●` and `nav.header.live`; its dot is one of the four glowing things). Right: the Commands pill (`ui.shell.commands` and `ui.shell.paletteHint` as a keycap) and the user pill (`◍`, `nav.header.login`).
2. **Horizon line:** 2 px, full width of the measure, `linear-gradient(90deg, var(--t-accent), var(--t-info), var(--t-note))`. Nothing else on the page is a gradient.
3. **Area menu**, 48 px: the seven items as pills, 36 px high, 8 px apart. Current: fill `color-mix(in srgb, var(--t-accent) 16%, var(--t-bg-1))`, 1 px `accent` edge, `accent` text weight 700. Others: `bg-1` fill, 1 px `divider` edge, `text`. Inert (`href: null`): no fill, 1 px dashed `divider` edge, `text-3`, `aria-disabled="true"`. Each pill has its number key (1 to 7) as a 10 px keycap at its top right corner; pressing Alt and the number opens it.
4. **Title line**, 40 px: the trail or the page title (22 px weight 700, `text`), then the lead (14 px `text-2`) on the same line, cut with an ellipsis.
5. **Sub-page row**, 36 px: text tabs, 14 px, 20 px apart; current: `text` weight 700 with a 2 px `accent` line under it; others `text-2`; inert `text-3`. No pills here: two rows of pills were too much in round two.
6. **Page area:** cards on a 12-column grid (section 6).
7. **Dock:** the key hints (`nav.keys`) as a floating pill, centred at the foot of the window, 40 px high, `bg-2` at 92% opacity, 1 px `divider` edge, radius 999. Each hint: keycap and label. When the page has a command (`data.pages[screen].cli`) the dock ends with `❯` in `accent`, the command, and a `Copy` button (`ui.actions.copy`).
8. **Primary button:** when a page has one, it sits at the right of the title line on desktop (not at the foot), and is a full-width bar above the dock on a phone.

The command palette (Commands pill or Ctrl+K): a centred card 560 px wide, radius 16, `bg-1`, 1 px `border`; the search input at the top with a glowing caret (the focused control); rows of `nav.commands` with the hint at the right as a chip; an inert row is dashed and shows `ui.shell.notBuilt`; empty: `ui.shell.commandsEmpty`.

### Desktop, 1300 px

```
  ◆ CI Runners Shared Pool  (◷ 4 of 5 machines online) (● live updates)   (Commands [Ctrl+K]) (◍ demo-admin)   56
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ pink ━━━ violet ━━━ cyan ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   2
  (Overview¹) (Setup²) (Pool³) (Doctor⁴) (Analytics⁵) (Settings⁶) (Help⁷)                                      48
  Pool   What runs, what waits and why. Nothing to configure here.                                              40
  Overview   Live   Queue Analysis   Jobs   Machines                                                            36
                                     ════
  ╭────────────────────────────────────────────────────────────────────────────────────────────────────────╮
  │  page area: cards, 12 columns, gutter 24, side margin 40                                               │
  ╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯

                    ( [/] search   [Enter] open   [?] keys   [j / k] Move   ❯ crsp job list  Copy )          dock
```

### Phone, 360 px

```
┌────────────────────────────────────┐
│ ◆ crsp   (Menu: Jobs ▾)   (❯) (◍) │ 52
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ │ 2
│ (◷ 4 of 5 machines online) (● live)│ 40
│ Pool › Jobs                        │ 40
│ ╭────────────────────────────────╮ │
│ │ cards, one column, margin 16   │ │
│ ╰────────────────────────────────╯ │
│ [ Add a machine                  ] │ primary, 48 high
│ ( [/] search   [?] keys   ❯ Copy ) │ dock, 44 high
└────────────────────────────────────┘
```

- Line 1: `◆`, the short product name (`ui.product`), the Menu pill (`ui.shell.menuHere`, a colon, `ui.screens[screen]`), the command button `❯`, the user button `◍` (both 44 px round, with `aria-label`).
- The Menu pill opens a sheet from the top: the seven areas as full-width pills; the current area shows its sub-pages under it as indented text rows; close with `ui.shell.menuClose`.
- No sub-page row and no lead on a phone.
- The dock is full width with 8 px margin, shows `/` and `?`, and `❯` `Copy` when the page has a command. The page gets bottom padding equal to the dock and the primary bar.

### How the frame changes

| Width    | Header                                         | Area menu                   | Title and sub row                           | Grid                                   | Dock                                |
| -------- | ---------------------------------------------- | --------------------------- | ------------------------------------------- | -------------------------------------- | ----------------------------------- |
| 360, 393 | 52 px; product short; chips on a second line   | one Menu pill and its sheet | trail or title only                         | 1 column, margin 16, card padding 16   | full width, two hints               |
| 768      | 56 px, one line; Commands pill without its key | pills, 44 px high, may wrap | title; lead on a second line; sub row wraps | 6 columns, margin 24, card padding 20  | centred pill, all hints, no command |
| 1024     | all                                            | pills, 36 px high, one line | one line each                               | 12 columns, margin 32                  | all hints and the command           |
| 1300     | all                                            | as 1024                     | as 1024                                     | 12 columns, margin 40, card padding 24 | all                                 |
| 1600     | all                                            | as 1024                     | as 1024                                     | 12 columns, margin 48                  | all                                 |
| 1920     | all                                            | as 1024                     | as 1024                                     | measure 1720 px, centred               | all                                 |

## 3. Every screen

The building blocks:

- **Card:** `bg-1`, 1 px `divider` edge, radius 12, padding 24. No glow, no shadow. A card head is one line: a kicker glyph `◆` in the card's tone, the title (16 px weight 700, `text`), the count as a chip, and at the right the card's command as a dashed chip (`❯` and `section.cli`, copies on click) or the card's own controls. The hint (`section.hint`) is the line under the head, `text-2`.
- **State card:** a card whose left edge is 3 px in a state colour (`waiting` or `problem`) with the matching tint (`waiting-bg`, `problem-bg`) as its fill. At most one per screen.
- **Folded card:** one line, 48 px, radius 12: `▸`, title, count chip, and a summary in `text-2`. Opens in place. Used for a section that is empty or already visible in a shared part on the same screen (rule 2).
- **Key tile** (the count tile): a rounded rectangle, radius 8, `bg-1`, 1 px `divider` edge and a 3 px bottom edge in its tone colour, like a lit key. Label 12 px upper case `text-2` with the tone glyph; value 28 px weight 700 in the tone colour, flat; unit 14 px `text-2`; note 12 px `text-3`. It is a link when its tile has a `link.screen`. Only the Running tile glows (section 7).
- **Row** (in place of a ruled table row): a rounded bar, radius 8, `bg-2` at 50% over `bg-1`, 8 px apart from the next, with a 3 px left edge in the row's state colour. The table is still a real `table` (`border-collapse: separate; border-spacing: 0 8px`), with `th scope` heads in 12 px upper case `text-2`.
- **Chip:** radius 999, 28 px high (40 on a phone), 1 px edge. A state chip has the state's tint fill, the state colour as text and edge, a glyph and a word. A toggle chip chosen: `accent` edge and text, the 16% accent fill, and `✓`.

Under 1024 px every block is full width in the order written, unless said.

### 3.1 overview

What leads: the hero. On this screen only, the pool status chip is **not** drawn in the header: the hero says it, once (rule 2).

Order:

1. **Hero** (12 columns, one card with padding 32, no edge, fill `color-mix(in srgb, var(--t-info) 8%, var(--t-bg-1))`): two halves, 7 | 5.
   - Left: the kicker (`◆` and `ui.sections.pool`, 12 px upper case `accent`); the sentence `nav.header.status` at 40 px weight 700 (28 px on a phone) in flat `text`, with its first number in `ok` when every machine is online and in `waiting` when not; under it the live chip and `ui.asOfLabel` with `data.asOf` in `text-3`.
   - Right: **Needs you** (`ui.sections.needsYou` with the count as a chip in `waiting`): one short row per item of `data.needsYou`: `◷`, the sentence (two lines at most), a plain button with `action`. Empty: `✓` and `ui.empty.needsYou` in `text-2`.
2. **Lit strip:** the four count tiles and the two savings tiles as key tiles, six across at ≥ 1300 px, three by two from 768, two by three on a phone.
3. **Where the jobs are | side** (8 | 4):
   - Left: a card holding `<StepBoard scope="overview" bare>`; the part's title, its view switch and Pause are drawn in the card head.
   - Right, stacked cards: `Best next change` (the line weight 700, the saving in `ok`, the link as a text link with `→`), `Next to start` (three rows: job, state chip, when; the link), `Routing labels` (chips; the link).
4. **Machines** (12): a card; inside, one meter block per machine in `auto-fit` columns of at least 220 px. A block: the name weight 700, the pool size in `text-2`, the status chip when `status` is set, then two meters (CPU, memory): a rounded track 8 px tall, radius 4, the fill flat in the tone colour (`ok` under the budget, `waiting` near it, `problem` over it), the meter text at the right. The running job names are **not** shown (the board shows them). No glow on meters: a load is a measure, not a live thing.
5. **Jobs over time:** a folded card (summary: the label `timeline.label` and `timeline.nowLabel`); opened it is at most 300 px tall with rounded span bars; on a phone it opens as the table.

Desktop:

```
╭──────────────────────────────────────────────────────────╮╭───────────────────────────────────────────╮
│ ◆ THE POOL                                               ││ Needs you (2)                             │
│                                                          ││ ◷ build-linux-03 is offline since         │
│ 4 of 5 machines online                                   ││   2026-11-28 22:14. Open it to ... (Open) │
│                                                          ││ ◷ octo/infra waits for a runner with      │
│ (● live updates)  Data as of 2026-11-29 14:32            ││   the label pool-infra. ...        (Open) │
╰──────────────────────────────────────────────────────────╯╰───────────────────────────────────────────╯
╭───────────────╮╭───────────────╮╭───────────────╮╭───────────────╮╭───────────────╮╭───────────────╮
│ ▶ RUNNING     ││ ◔ STARTING    ││ ◷ QUEUED      ││ ✕ NO RUNNER   ││ ◔ MINUTES     ││ $ MONEY SAVED │
│ 8      (glow) ││ 1             ││ 11            ││   FITS  5     ││ 1 384 min     ││ $11.07        │
╰━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━╯
╭──────────────────────────────────────────────────────────────────╮╭──────────────────────────────────╮
│ ◆ Where the jobs are        (Board|Tree|Table) (‖ Pause)         ││ ◆ Best next change (5)           │
│ crsp: 9 running, 13 waiting, 28 finished                         ││ Jobs wait a median of 4 min ...  │
│ Queued 0 │ Finding 6 │ Waiting for room 7 │ Start 1 │ Run 8 │ 28 ││ Saves about 190 min a week       │
│ octo/app 15 jobs                                                 ││ Open it in Analytics > ... →     │
│          │           │ (◷ lint) (◷ e2e..) │(◔ type.)│(● unit)│✓ 8││──────────────────────────────────│
│ octo/api 11 jobs                                                 ││ ◆ Next to start (11)             │
│          │           │ (◷ deploy check)   │         │(● unit)│✓ 6││ e2e (chromium) (◷ Waiting for    │
│ octo/infra 6 jobs                                                ││ room)  starts about 14:36        │
│          │(✕ terra..)│                    │         │        │✓ 3││──────────────────────────────────│
╰──────────────────────────────────────────────────────────────────╯│ ◆ Routing labels                 │
                                                                    │ (gpu) (linux) (macos) ...        │
                                                                    ╰──────────────────────────────────╯
╭ ◆ Machines (5) ──────────────────────────────────────────────────────────── ❯ crsp machine list ──────╮
│ build-linux-01      build-linux-02      win-build-01       mac-mini-01         build-linux-03          │
│ 8 CPU / 24 GiB      6 CPU / 20 GiB      6 CPU / 16 GiB     (◷ not taking jobs) (○ offline)             │
│ CPU ▰▰▰▰▰▱▱▱ 5 of 8 CPU ▰▰▰▰▰▰▰▰ 5.5/6  CPU ▰▰▰▱▱▱ 2.1/6   CPU not known       CPU ▱▱▱▱ 0 of 4         │
│ Mem ▰▰▰▰▰▱▱▱ 14.9   Mem ▰▰▰▰▰▰▰▰ 18.2   Mem ▰▰▰▱▱▱ 5.6     Memory not known    Mem ▱▱▱▱ 0 of 12        │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
( ▸ Jobs over time    Jobs of the pool · now 14:32 )
```

Phone:

```
╭────────────────────────────────╮
│ ◆ THE POOL                     │
│ 4 of 5 machines                │
│ online                         │
│ (● live updates)               │
│ ────────────────────────────── │
│ Needs you (2)                  │
│ ◷ build-linux-03 is offline .. │
│ [ Open                       ] │
│ ◷ octo/infra waits for a ...   │
│ [ Open                       ] │
╰────────────────────────────────╯
╭──────────────╮╭──────────────╮
│ ▶ RUNNING  8 ││ ◔ STARTING 1 │
╰━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━╯
╭──────────────╮╭──────────────╮
│ ◷ QUEUED  11 ││ ✕ NO RUNNER 5│
╰━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━╯
(two savings tiles)
╭ ◆ Where the jobs are ──────────╮   the part's phone form
╭ ◆ Best next change (5) ────────╮
╭ ◆ Next to start (11) ──────────╮
╭ ◆ Routing labels ──────────────╮
╭ ◆ Machines (5) ────────────────╮   one meter block per line
( ▸ Jobs over time )
```

### 3.2 machines (Setup > Machines)

A Setup screen: no job, no queue, no load of the moment. What leads: the one list.

1. Tool line: the search pill (`/` inside, placeholder `machinesList.search`), the state chips (toggle chips with counts), the count text at the right in `text-2`. The primary button `machinesList.primary.label` is at the right of the title line.
2. **Machines** card (title, count chip, command chip): the list as rows, the six columns of `machinesList.columns`.
   - Machine: the name weight 700, a link to the machine screen.
   - System: text in `text-2`.
   - Pool: two thin meters (track 6 px tall, 96 px wide) one under the other, each with its short label (`ui.columns.cpu`, `ui.columns.memory`) before and its text after. The fill is flat `info`: this is a setting, so it takes no state colour. `percent: null`: no meter, the text as a `waiting` chip with `◷`.
   - Load budget: text.
   - State: a state chip (section 9).
   - Action: a plain pill button with `row.action.label`.
   - The row's left edge takes the state colour.
3. Empty: the card holds `machinesList.empty` and the primary button under it.

Desktop:

```
Setup   Machines, runners and sizes. Change things here.                             [ Add a machine ]
Summary  Machines  Runners  Images and caches  Size and backends  Pool setup
(/ Search machines        )  (Online 3) (Finishing jobs 0) (Not taking jobs 1)              5 machines
╭ ◆ Machines (5) ────────────────────────────────────────────────────────── ❯ crsp machine list ───────╮
│ MACHINE          SYSTEM         POOL                          LOAD BUDGET   STATE              ACTION  │
│▌build-linux-01   linux amd64    CPU    ▰▰▰▰▱▱▱▱ 8 of 16 CPU   80% memory,   (▶ Busy)   (Change the     │
│▌                                Memory ▰▰▰▱▱▱▱▱ 24 of 64 GiB  80% CPU                   pool size)     │
│                                                                                                        │
│▌build-linux-02   linux amd64    CPU    ▰▰▰▰▰▰▱▱ 6 of 8 CPU    75% memory,   (▶ Busy)   (Change the     │
│▌                                Memory ▰▰▰▰▰▱▱▱ 20 of 32 GiB  75% CPU                   pool size)     │
│                                                                                                        │
│▌mac-mini-01      macos arm64    (◷ not set)                   70% memory,   (◷ Not     (Change the     │
│▌                                                              70% CPU       taking jobs) pool size)    │
│▌build-linux-03   linux amd64    CPU    ▰▰▰▰▱▱▱▱ 4 of 8 CPU    80% memory,   (○ Offline) (Change ...)   │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone: each machine is a rounded row block.

```
(/ Search machines             )
(Online 3) (Finishing jobs 0)
(Not taking jobs 1)   5 machines
╭ ◆ Machines (5) ────────────────╮
│╭──────────────────────────────╮│
│▌build-linux-01      (▶ Busy)  ││
│▌linux amd64                   ││
│▌CPU    ▰▰▰▰▱▱▱▱ 8 of 16 CPU   ││
│▌Memory ▰▰▰▱▱▱▱▱ 24 of 64 GiB  ││
│▌Load budget 80% memory, 80%.. ││
│▌[ Change the pool size      ] ││
│╰──────────────────────────────╯│
│╭──────────────────────────────╮│
│▌build-linux-02      (▶ Busy)  ││
╰────────────────────────────────╯
[ Add a machine                  ]
```

### 3.3 machine (Setup > Machines > one machine)

A Setup screen: no Step board, no jobs. What leads: the title line with the trail and, at its right, the plain button `machinePage.stop`; the hint under it in `text-2`.

- **Section bar:** a sticky row of nine small pills under the frame (it sticks 8 px under the window top), one per section title, in order. The section in view: the 16% accent fill and `accent` text, `aria-current="true"`. A click scrolls to the card. On a phone the bar scrolls sideways inside itself by swipe, with no scroll bar drawn, and the current pill is kept in view; this is the one place a row may move sideways, and the page itself never does.
- **Sections** as cards in two columns (6 | 6) that fill top to bottom in the real order: column one takes Facts, When it works, Budget and slots, Disk; column two takes Service, Backends, Pool size, Remove crsp; **Uptime** spans both columns, second in the order. On tablet and phone: one column, real order 1 to 9.
- Uptime: three key tiles (tone `ok`), the note, the table as rows with its first 5 rows and a text button `ui.actions.seeAll` that opens the rest in place.
- When it works: the Mode choice as three radio cards in a row (label weight 700, help under it; chosen: `accent` edge and `◉`), the switch as a pill toggle with its text, the CPU choice as a four-part segmented pill.
- Remove crsp: a card with a danger button (1 px `problem` edge, `problem` text, no fill).
- **Save bar:** floats above the dock when a field has changed: `◷` and `saveBar.unsaved` in `waiting`, `saveBar.cancel` (plain), `saveBar.save` (primary).

Desktop:

```
Machines › build-linux-02   linux amd64                                              ( Stop new jobs )
                            Running jobs finish first. Resume takes jobs again.
(Facts) (Uptime) (Service) (When it works) (Backends) (Budget and slots) (Disk) (Pool size) (Remove crsp)
╭ ◆ Facts ────────────────────────────────────────╮╭ ◆ Service ───────────────────────────────────────╮
│ State        (▶ Busy)                           ││ Stop and start the service after the running    │
│ Last seen    2026-11-29 14:31:58                ││ jobs end. No running job is stopped.            │
│ Load budget  memory 75%, CPU 75%                ││ ( Restart the service )                         │
│ CPU          Intel Xeon E-2388G, 8 cores        │╰──────────────────────────────────────────────────╯
│ Memory       32 GiB        Agent  0.1.27        │
╰─────────────────────────────────────────────────╯
╭ ◆ Uptime ──────────────────────────────────────────────────────────────────────────────────────────────╮
│ ╭ LAST 24 HOURS ─╮ ╭ LAST 7 DAYS ───╮ ╭ LAST 30 DAYS ──╮                                               │
│ │ 99.6 % online  │ │ 99.9 % online  │ │ 99.7 % online  │                                               │
│ ╰━━━━━━━━━━━━━━━━╯ ╰━━━━━━━━━━━━━━━━╯ ╰━━━━━━━━━━━━━━━━╯                                               │
│ FROM               LASTED       STATE                  WHY                                             │
│▌2026-11-29 13:58   Now          Online, took no jobs   Busy: the load was over the budget              │
│ ... 5 rows                                                                       See all               │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ When it works ────────────────────────────────╮╭ ◆ Backends ──────────────────────────────────────╮
╭ ◆ Budget and slots ─────────────────────────────╮╭ ◆ Pool size ─────────────────────────────────────╮
╭ ◆ Disk ─────────────────────────────────────────╮╭ ◆ Remove crsp ───────────────────────────────────╮
                              ( ◷ Unsaved changes    ( Cancel )  [ Save ] )
```

Phone:

```
Machines › build-linux-02
[ Stop new jobs                  ]
(Facts) (Uptime) (Service) (When →
╭ ◆ Facts ───────────────────────╮
│ State                          │
│ (▶ Busy)                       │
│ Last seen                      │
│ 2026-11-29 14:31:58            │
╰────────────────────────────────╯
╭ ◆ Uptime ──────────────────────╮
╭ ◆ Service ─────────────────────╮
... to Remove crsp
( ◷ Unsaved changes )
[ Cancel       ] [ Save          ]
```

### 3.4 pool (Pool > Overview)

A Pool screen: live, nothing to configure. What leads: the map.

1. **Count strip:** the four count tiles as small key tiles in one line, 44 px high (value 18 px and label on one line). Two by two on a phone.
2. **The pool** card (12): in the card head a two-part pill switch (`ui.graph.title` | `ui.steps.title`), remembered; **the default is the Pool tree** (`<PoolTree>`); the other is `<StepBoard scope="overview" bare>`. Both in one `<PartsLive>`. The part keeps its own view switch, Pause and side pane. The card has no padding at its sides (the part runs edge to edge inside the rounded card; clip with `overflow: hidden`).
3. **Queue plan** (a state card with the `waiting` edge when any row has `needsYou`, else a card): rows with the five columns. A row that needs you: the `waiting` left edge and the chip `◷` with `row.needsYou` after the job name. The job cell: name weight 700; repository and run in `text-2`.
4. **Machines** (folded card; summary: `name state` pairs split by middle dots): the tree already shows them.
5. **Running** (folded card; summary: the count).
6. **Routing labels in use** (card): rows; a label that no runner carries shows `runners` as a `waiting` chip with `◷`.

Desktop:

```
(▶ 8 Running) (◔ 1 Starting) (◷ 11 Queued) (✕ 5 No runner fits)
╭ ◆ The pool as a map   (The pool as a map|Where the jobs are)        (Map|Tree|Table) (‖ Pause) ────────╮
│ Demand tree: what asks for work     Gates: where a job waits    Supply tree: what you own   │ Details   │
│ ▾ ✓ octo/app crsp                                               ▾ ◆ crsp pool-main          │ Pick a    │
│ ├ ◷ e2e (chromium)                  6 waits for a slot          ├ ▾ Linux amd64 3 machines  │ node      │
│ ├ ◔ typecheck                       starting                    │ ├ ▾ ● build-linux-01 4/6  │           │
│ ├ ● unit (node 24)                  running                     │ │ ├ ■ 1 CI ◂ typecheck    │           │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Queue plan (11) ─────────────────────────────────────────── ❯ crsp job list --state queued ─────────╮ waiting
│ In the order crsp will start them.                                                                     │
│ #  JOB                              WHY IT WAITS                 START              MACHINE AND RUNNER │
│ 1  e2e (chromium)                   waits for a free slot        Starts about       build-linux-01 ·   │
│    octo/app #28400                                               14:36              build-linux-01-5   │
│▌2  terraform plan (◷ Needs you)     No runner has the label      Does not start     none yet           │
│▌   octo/infra #28407                pool-infra. Check the ...    by itself                             │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
( ▸ Machines (5)   build-linux-01 Busy · build-linux-02 Busy · win-build-01 Taking jobs · ... )
( ▸ Running (9) )
╭ ◆ Routing labels in use (5) ───────────────────────────────────────────────────────────────────────────╮
│ LABEL        JOBS                               RUNNER CARRYING IT                                     │
│ pool-infra   terraform plan, tflint, ...        (◷ none yet)                                           │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone:

```
(▶ 8 Running) (◔ 1 Starting)
(◷ 11 Queued) (✕ 5 No runner fits)
╭ ◆ The pool as a map ───────────╮
│ (The pool as a map|Where the..)│
│ (the part's phone form: two    │
│  trees stacked, the route as   │
│  a line of chips)              │
╰────────────────────────────────╯
╭ ◆ Queue plan (11) ─────────────╮
│╭──────────────────────────────╮│
│ 1 e2e (chromium)              ││
│   octo/app #28400             ││
│   waits for a free slot       ││
│   Starts about 14:36          ││
│╰──────────────────────────────╯│
│╭──────────────────────────────╮│
│▌2 terraform plan              ││
│▌  (◷ Needs you)               ││
│▌  No runner has the label ... ││
│╰──────────────────────────────╯│
╰────────────────────────────────╯
( ▸ Machines (5) )
( ▸ Running (9) )
╭ ◆ Routing labels in use (5) ───╮
```

### 3.5 jobs (Pool > Jobs)

What leads: the rows, waiting first.

1. Tool line: the state chips (`jobsList.stateChips`, toggle chips with counts), the Jobs or Runs pill switch, the search pill (`/` inside, the data's placeholder).
2. Filter line: a text button `jobsList.filters.toggle` with `▸` or `▾`, then the summary as three quiet chips. Open: the six selects in a row of six (three by two at 768, one column on a phone), each a pill-shaped select 40 px high. Closed by default (round two showed it open and it pushed the list down 250 px).
3. **Jobs** card (title, count chip, hint, command chip): `countText` at the right in `text-2`; rows with the four columns and a `Why` button column.
   - Job: name weight 700 (a link to the run screen with `?run=`), repository and run in `text-2` on the same line.
   - Status: a state chip. Only the chip of a **running** job has the glowing dot.
   - `Why` (only when the row has `why`): a text button; it opens the sentence inside the row, under a `divider` line; `aria-expanded`.
   - Left edge of the row in the state colour.
4. Under the card: the footer in `text-3` 12 px and the text button `jobsList.export`.

Desktop:

```
(All 48) (Queue 11) (Running 9) (Done 28)    (Jobs|Runs)    (/ Search, or repo: state: runner: branch: job: )
▸ Filters   (State: All) (Last 90 days) (Group: none)
╭ ◆ Jobs (48) ─────────────────────────────────────────────────────────────── ❯ crsp job list ──────────╮
│ Waiting jobs first, then running, then the latest finished.                          One row per job   │
│ JOB                                    STATUS          MACHINE           START                         │
│▌e2e (chromium) octo/app #28400         (◷ waiting)     —                 Starts about 14:36       Why  │
│▌terraform plan octo/infra #28407       (◷ waiting)     —                 Does not start by itself Why  │
│▌  ──────────────────────────────────────────────────────────────────────────────────────────────────  │
│▌  No runner has the label pool-infra. Check the repository's runs-on variable.                         │
│▌typecheck octo/app #28477              (◔ starting)    build-linux-01    not known                     │
│▌unit (node 24) octo/app #28484         (● running)*    build-linux-01    since 14:29                   │
│▌unit (node 24) octo/app #28540         (✓ success)     build-linux-01    finished 14:15                │
│▌integration octo/api #28673            (✕ failure)     build-linux-02    finished 12:24                │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
Showing 28 of 28 finished jobs in the last 90 days. ...                                      Export CSV
                                                                              * the only glow in the list
```

Phone:

```
(All 48) (Queue 11) (Running 9)
(Done 28)            (Jobs|Runs)
(/ Search, or repo: state: ...  )
▸ Filters (State: All) (Last 90..)
╭ ◆ Jobs (48) ───────────────────╮
│╭──────────────────────────────╮│
│▌e2e (chromium)   (◷ waiting)  ││
│▌octo/app #28400               ││
│▌Starts about 14:36      Why   ││
│╰──────────────────────────────╯│
│╭──────────────────────────────╮│
│▌unit (node 24)   (● running)  ││
│▌octo/app · build-linux-01     ││
│▌since 14:29                   ││
│╰──────────────────────────────╯│
╰────────────────────────────────╯
```

### 3.6 repositories (Setup > Pool setup)

A Setup screen. What leads: what needs you.

1. **Tiles:** the four tiles of `repoSetup.tiles` as key tiles, four across (two by two on a phone).
2. **Note:** one line with the `note` tint as a rounded bar: `●`, the sentence, the text button `note.action`.
3. **Needs you** (state card, `waiting` edge; a folded card with `ui.empty.needsYou` when empty): tick rows.
4. **Using the pool | Not using the pool** (6 | 6): cards with tick rows; the header button (`group.action.label`, plain pill) at the right of the card head, disabled with its `locked` sentence as the description until a row is ticked.
5. **GitHub App | Switch to crsp runners** (6 | 6): facts; text and a plain button.
6. **Selection bar:** floats above the dock when the page is shown: `actionBar.selected` in `text-2`, `actionBar.add` (plain), `actionBar.primary` (primary; disabled with `actionBar.locked` until a row is ticked). This page's primary button lives here, not on the title line, because it acts on the ticked rows.

A tick row: a rounded checkbox (radius 4; ticked: `accent` fill, `on-accent` tick), the name, `aside` at the right as a `waiting` chip with `◷`. A locked row: disabled checkbox, the sentence under the name in `text-3`.

Desktop:

```
╭ ◷ MACHINES ──────╮╭ ✓ RUNNERS ───────╮╭ ◷ GITHUB APP ────╮╭ ◷ REPOSITORIES ──╮
│ 4 online         ││ 13 ready         ││ Installed        ││ 5 of 7 use the   │
│ 1 offline        ││ 4 idle, 9 busy   ││ 1 repository ... ││ pool  2 needs you│
╰━━━━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━━━━━╯
( ● 1 public repository is not listed: the pool serves private repositories only.   Open the setting )
╭ ◆ Needs you (2) ───────────────────────────────────────────────────────────────────────────────────────╮ waiting
│▌☐ octo/infra                                                                    (◷ missing variable)   │
│▌☐ octo/data                                                                     (◷ wrong variable)     │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Using the pool (3) ─────────── ( Turn off ) ──╮╭ ◆ Not using the pool (2) ────────── ( Turn on ) ──╮
│ ☐ octo/app                                      ││ ☐ octo/docs                                      │
│ ☐ octo/api                                      ││ ☒ octo/site          (◷ left the installation)   │
│ ☐ octo/mobile                                   ││   You need admin rights on this repository ...   │
╰─────────────────────────────────────────────────╯╰──────────────────────────────────────────────────╯
╭ ◆ GitHub App ───────────────────────────────────╮╭ ◆ Switch to crsp runners ────────────────────────╮
│ App  installed    Owners  octo                  ││ crsp opens one pull request on each ...          │
│ Webhooks  1 repository missed a delivery        ││ ( Switch all to crsp runners )                   │
╰─────────────────────────────────────────────────╯╰──────────────────────────────────────────────────╯
                               ( 0 selected    ( Add a repository )  [ Repair ] )
```

Phone:

```
╭ ◷ MACHINES ──╮╭ ✓ RUNNERS ───╮
│ 4 online     ││ 13 ready     │
╰━━━━━━━━━━━━━━╯╰━━━━━━━━━━━━━━╯
(two more)
( ● 1 public repository is not ..
  Open the setting )
╭ ◆ Needs you (2) ───────────────╮
│▌☐ octo/infra                   │
│▌  (◷ missing variable)         │
╰────────────────────────────────╯
╭ ◆ Using the pool (3) ──────────╮
│ [ Turn off                   ] │
│ ☐ octo/app                     │
╰────────────────────────────────╯
╭ ◆ Not using the pool (2) ──────╮
╭ ◆ GitHub App ──────────────────╮
╭ ◆ Switch to crsp runners ──────╮
( 0 selected )
[ Add a repository ] [ Repair    ]
```

### 3.7 suggestions (Analytics > Suggestions)

What leads: the best suggestion, large.

1. Tool line: the project chips at the left; the views switch (`suggestions.views`) as a three-part pill at the right. The primary button `suggestions.primary` is at the right of the title line.
2. **First suggestion** (a card with the 8% `info` hero fill, 12 columns): the rank `1` as a 28 px numeral in `accent`; the title at 18 px weight 700; `fixLabel` and the fix; at the right three small facts in a column: `Sure?` word as a chip, the saving in `ok` at 22 px, who decides.
3. **Suggestions, best first** card (count chip, hint): the remaining rows (rank 2 and on) with the same five columns. `Sure?` chip: `✓` sure (`ok`), `≈` likely (`note`), `?` a guess (`text-2` edge). `Saves a week`: the words and a thin meter scaled to the largest `minutes`.

Empty: one folded card with `✓` and `suggestions.empty`.

Desktop:

```
Analytics   Changes that would make the pool faster. Ranked by the time they save.   [ Review the first change ]
(All) (octo/app) (octo/api) (octo/data)                                     (Do next|Tests|Guardrails)
╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
│ 1   Jobs wait a median of 4 min for a slot on the linux pool (octo/app)          (✓ sure)             │
│     Fix: Add 1 job slot to build-linux-01. The p95 wait would fall from          about 190 min        │
│     about 9 min to about 3 min.                                                  your yes             │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Suggestions, best first (5) ─────────────────────────────────────────────────────────────────────────╮
│ About how many minutes a week each change saves. An estimate.                                          │
│ #  CHANGE                                                 SURE?        SAVES A WEEK      WHO DECIDES   │
│ 2  Jobs in ci.yml have no timeout (octo/api)              (✓ sure)     about 45 min      your yes      │
│    Fix: Give each job a timeout-minutes so a stuck ...                 ▰▰▱▱▱▱▱▱                        │
│ 3  octo/app waited for its parallel limit while ...       (≈ likely)   about 30 min      you, in the   │
│    Fix: Raise the parallel jobs limit of octo/app ...                  ▰▱▱▱▱▱▱▱          repository    │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone:

```
(All) (octo/app) (octo/api)
(octo/data)
(Do next|Tests|Guardrails)
╭────────────────────────────────╮
│ 1  Jobs wait a median of 4 min │
│    for a slot on the linux ... │
│ Fix: Add 1 job slot to ...     │
│ (✓ sure)  about 190 min        │
│ your yes                       │
╰────────────────────────────────╯
╭ ◆ Suggestions, best first (5) ─╮
│╭──────────────────────────────╮│
│ 2 Jobs in ci.yml have no ...  ││
│   (✓ sure) about 45 min       ││
│╰──────────────────────────────╯│
╰────────────────────────────────╯
[ Review the first change        ]
```

### 3.8 add-machine (Setup > Machines > Add a machine)

A wizard on its own page; the trail is in the title line with a text link `‹` and `ui.actions.back` at its right. A Setup screen: no live jobs. Everything sits in a measure of 8 columns, centred.

1. **Step track:** the five steps of `wizard.steps` as numbered discs (28 px) joined by a 2 px line, the name under each disc. Done: `ok` fill with `✓`, the line behind it `ok`; a done step is a link back. Current: `accent` fill with the number, name in `text` weight 700, `aria-current="step"`; while work runs the current disc is one of the four glowing things. Later: `bg-2` fill, `text-3`, not focusable, `aria-disabled="true"`. Failed: `problem` fill with `✕`. On a phone: the discs only, and the current name with `4 / 5` under the track.
2. **Step card** (a card; a state card with the `problem` edge when failed): the step's line in `text-2`; the state's line at 16 px; then the body.
3. **Buttons** at the foot of the card, right aligned: `Back` (plain; absent on step 1; disabled while work runs), `Stop` (plain, only when `state.stop`), the primary button with `state.primary`.

States:

- **first-run:** step 1; body: the three systems as radio cards in a row (a large glyph is not used; the label only, 16 px, with `○` or `◉`); `Next` disabled until one is chosen. Step 2: the three methods as radio cards. Step 3: the command box, the code line, `ui.wizardWords.nothingChanged`.
- **running:** step 4; body: the progress list (`✓` done; the active row with a glowing `●` and a slow pulse; `○` later) and the command box. `Stop` shows. The primary button reads `state.primary`, is disabled, `aria-busy="true"`, with a small `●` pulsing before its words.
- **done:** step 5; the result line at 22 px with `✓` in `ok`; all three progress rows done; primary `Open Machines` goes to the machines screen. A reload shows the same.
- **failed:** step 4 in `problem`; the line starts with `✕`; primary `Try again` goes to step 3; `Back` enabled.

Command box: radius 8, `bg-0`, 1 px `border`, the command in 14 px after `❯` in `accent`, wrapping anywhere; a `Copy` pill at its top right. The one-time code is shown as the data has it.

Desktop, running:

```
Machines › Add a machine                                                                          ‹ Back
               (✓)━━━━━━━━━(✓)━━━━━━━━━(✓)━━━━━━━━━(4)*────────(5)
              System    How to join   Review    Joining the    Done
                                                 machine
              ╭────────────────────────────────────────────────────────────────────╮
              │ Waiting for the agent to reach the controller.                     │
              │ Waiting for the agent. Run the command on the machine; this page   │
              │ goes on by itself.                                                 │
              │   ✓ Waiting for the agent                                          │
              │   ●* Agent connected                                               │
              │   ○ Machine ready                                                  │
              │ ╭──────────────────────────────────────────────────── ( Copy ) ─╮ │
              │ │ ❯ curl -fsSL https://controller.example.test/join.sh | sh    │ │
              │ │   -s -- --code <one-time code>                               │ │
              │ ╰───────────────────────────────────────────────────────────────╯ │
              │ The code works once and ends after 30 min.                         │
              │                       ( Back )  ( Stop )  [ ● Joining the machine ]│
              ╰────────────────────────────────────────────────────────────────────╯
                                                                        * glow, while work runs
```

The other states, card only:

```
first-run                             done                                  failed
╭──────────────────────────────╮      ╭──────────────────────────────╮      ╭──────────────────────────────╮ problem
│ Choose the system of the     │      │ What really happened.        │      │▌Waiting for the agent to ... │
│ machine.                     │      │ ✓ build-linux-04 joined the  │      │▌✕ No agent reached the       │
│ No machine has joined yet.   │      │   pool with 4 slots and 4    │      │▌  controller in 30 min. The  │
│ ╭────────╮╭────────╮╭──────╮ │      │   runners.                   │      │▌  code has ended. Make a ... │
│ │○ Linux ││○ Windows││○ macOS│ │      │ ✓ Waiting for the agent      │      │▌ ✕ Waiting for the agent     │
│ ╰────────╯╰────────╯╰──────╯ │      │ ✓ Agent connected            │      │▌ ○ Agent connected           │
│                     [ Next ] │      │ ✓ Machine ready              │      │▌ ○ Machine ready             │
╰──────────────────────────────╯      │            [ Open Machines ] │      │▌     ( Back )  [ Try again ] │
                                      ╰──────────────────────────────╯      ╰──────────────────────────────╯
```

Phone, running:

```
Machines › Add a machine   ‹ Back
(✓)━━(✓)━━(✓)━━(4)──(5)
4 / 5  Joining the machine
╭────────────────────────────────╮
│ Waiting for the agent. Run the │
│ command on the machine; ...    │
│ ✓ Waiting for the agent        │
│ ● Agent connected              │
│ ○ Machine ready                │
│ ╭────────────────── ( Copy ) ╮ │
│ │ ❯ curl -fsSL https://con.. │ │
│ ╰────────────────────────────╯ │
╰────────────────────────────────╯
[ Stop                           ]
[ ● Joining the machine          ]  disabled
```

### 3.9 run (Pool > Jobs > a run)

A Pool screen. What leads: the status line of the run, as a hero line.

1. **Status hero** (a card with the 8% `info` fill, padding 24): the board's status line at 22 px weight 700 (16 px on a phone), flat `text`. Take it from the shared layer (`statusLine` in `src/steps.ts`) and pass `bare` to the board so the line is not drawn twice.
2. **Board** card (12): `<StepBoard scope="run" subject={run from the address} bare>`; the part's view switch and Pause in the card head. The part's cards keep their two lines; Neon restyles only the frame: the column heads become 12 px upper case with a 3 px bottom edge in the step's tone (the lit key idea), and the board runs edge to edge in the rounded card.
3. The part's side pane opens at the right inside the card at ≥ 1100 px; under that, its sheet.

Desktop:

```
Jobs › Run   Every job of one run, each in its step. Nothing to configure here.
╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
│ Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting                                     │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Where the jobs are                                   (Board|Tree|Table) (‖ Pause) (● live updates) ─╮
│ QUEUED 0  FINDING A   WAITING FOR ROOM 2    STARTING 1       RUNNING 2          FINISHED 1            │
│ ━━━━━━━━  RUNNER 0    ━━━━━━━━━━━━━━━━━━━   ━━━━━━━━━━━━━━   ━━━━━━━━━━━━━━━━   ━━━━━━━━━━━━━━━       │
│           ━━━━━━━━━   ╭─────────────────╮   ╭────────────╮   ╭──────────────╮   ╭─────────────╮       │
│                       │ ◷ e2e (chromium)│   │ ◔ typecheck│   │ ● unit (node │   │ ○ build     │       │
│                       │ waits for a slot│   │ starting on│   │   24)        │   │ cancelled   │       │
│                       │ on build-linux- │   │ build-linux│   │ running 2 min│   │ after 47 s  │       │
│                       │ 01, place 1     │   │ -01 slot 1 │   │ 42 s on ...  │   ╰─────────────╯       │
│                       ╰─────────────────╯   ╰────────────╯   ╰──────────────╯                         │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone:

```
Jobs › Run
╭────────────────────────────────╮
│ Run 4120 on octo/app: 1 of 6   │
│ jobs finished, 3 running, 2    │
│ waiting                        │
╰────────────────────────────────╯
╭ ◆ Where the jobs are ──────────╮
│ (Board|Tree|Table)  (‖ Pause)  │
│ QUEUED 0 ───────────────────── │
│ FINDING A RUNNER 0 ─────────── │
│ WAITING FOR ROOM 2             │
│ ╭────────────────────────────╮ │
│ │ ◷ e2e (chromium)           │ │
│ │ waits for a slot on ...    │ │
│ ╰────────────────────────────╯ │
│ STARTING 1 ...                 │
╰────────────────────────────────╯
```

### 3.10 runner (Pool > Machines > a machine > a runner)

A Pool screen. This is where the **machine scope** of the Step board lives: the prototype has no live machine page and the `machine` screen is a Setup screen (rule 1). What leads: the runner's status line as a hero line.

In one `<PartsLive>`:

1. **Status hero:** the runner's status line (the `lane` words of `ui.steps.status`), as on the run screen.
2. **Runner board** card: `<StepBoard scope="runner" subject={runner from the address} bare id="neon-runner">`.
3. **Machine board** card: `<StepBoard scope="machine" subject={the runner's machine} id="neon-machine">` with its own title and status line shown (not bare): one lane per runner. The lane of the runner above has the 16% accent fill and a 3 px `accent` left edge. A lane heading links to that runner.

Desktop:

```
Machines › Runner   The jobs of one runner, each in its step. Nothing to configure here.
╭──────────────────────────────────────────────────────────────────────────────────────────────────────╮
│ build-linux-01-2: 1 running, 0 waiting, 3 finished                                                   │
╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Where the jobs are                                              (Board|Tree|Table) (‖ Pause) ───────╮
│ QUEUED 0   FINDING 0   WAITING FOR ROOM 0   STARTING 0   RUNNING 1             FINISHED 3              │
│                                                          ╭─────────────────╮   ╭───────────╮           │
│                                                          │ ● unit (node 24)│   │ ✓ lint    │           │
│                                                          │ running 2 min ..│   │ succeeded │           │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Where the jobs are ──────────────────────────────────────────────────────────────────────────────────╮
│ build-linux-01: 4 running, 3 waiting, 12 finished                                                      │
│ QUEUED 0   FINDING 0   WAITING FOR ROOM 3   STARTING 1     RUNNING 3           FINISHED 12             │
│ build-linux-01-1                            (◔ typecheck)                      ✓ 3                     │
│▌build-linux-01-2                                           (● unit (node 24))  ✓ 3                     │
│ build-linux-01-3                                           (● build)           ✓ 2                     │
│ build-linux-01-5 ───────────────────────────────────────────────────────────────────────────────────── │
│ Not on a runner yet    (◷ e2e) (◷ lint) (◷ deploy check)                                               │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone:

```
Machines › Runner
╭────────────────────────────────╮
│ build-linux-01-2: 1 running,   │
│ 0 waiting, 3 finished          │
╰────────────────────────────────╯
╭ ◆ Where the jobs are ──────────╮
│ RUNNING 1                      │
│ ● unit (node 24)               │
│ running 2 min 42 s on ...      │
│ FINISHED 3  ✓ ✓ ✓              │
╰────────────────────────────────╯
╭ ◆ Where the jobs are ──────────╮
│ build-linux-01: 4 running, ... │
│ ▸ build-linux-01-1   (◔ 1)     │
│ ▾▌build-linux-01-2   (● 1)     │
│ ▸ build-linux-01-3   (● 1)     │
│ ▸ Not on a runner yet (◷ 3)    │
╰────────────────────────────────╯
```

### 3.11 ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

No primary button on this page: each choice applies and is saved at once. The mark of the choice in force is the chip `●` with `ux.current` in `accent`, never colour alone.

1. **Layout** card (title `ux.layout.title`, help under the head): a gallery of layout tiles, `auto-fit` columns of at least 260 px (four across at 1300, three at 1024, two at 768, one on a phone). A tile is a button (`aria-pressed`), radius 12, `bg-2` at 50%:
   - A **preview** on top, ratio 16 to 9, radius 8, clipped, fill `bg-0`, drawn with plain boxes in the current theme's variables and no text: a header strip in `bg-1`, then the mark of the layout. Neon's own: the 2 px horizon line, a row of four small rounded pills (one in `accent`), a wide rounded block and three small key blocks with a coloured bottom edge. The other eight: plain marks from their descriptions (two outlined boxes for Classic, six columns for Gate Board, a ring for Radar, and so on), using only `bg-1`, `bg-2`, `divider`, `accent`, `info`, `note`.
   - The name (16 px weight 700) and, for the current one, the `● Current` chip at its right.
   - The description, 12 px `text-2`, two lines at most.
   - Current tile: 1 px `accent` edge and the 16% accent fill. No glow: a setting is not a live thing.
   - Choosing a tile switches the layout and stays on this page.
2. **Theme** card (title `ux.theme.title`, help): theme tiles in `auto-fit` columns of at least 240 px; the first tile is `Neon (Default)` (layout name and `ui.review.themeDefaultSuffix`), then the twelve of `THEMES` in order. A tile: the theme name on top; under it the **swatch pair**, two buttons side by side, each a rounded rectangle (radius 8, 44 px tall, half the tile wide) filled with that side's `bg-0`, edged in that side's `border`, holding in that side's colours `Aa` in `text` and three dots: `accent`, `ok`, `problem`; under each, its side word (`ux.sides.dark`, `ux.sides.light`) at 12 px. The side in force: a 2 px `focus` ring with 2 px offset, and `●` with `ux.current` in place of nothing else (the side word stays). Choosing a side sets theme and mode at once.
3. **Graphs | Text size | Mode** (4 | 4 | 4; stacked on a phone), three cards:
   - Graphs: a two-part pill from `ux.graphs.choices`; a sample meter beside it in the chosen style (rounded bar for blocks, a row of dots for dots).
   - Text size: a stepper pill: `−`, the percent, `+` (steps of 10, 80 to 150), and the product name as a sample at that size.
   - Mode: a three-part pill from `ux.mode.choices`, each part with a glyph: `◐` System, `☾` Dark, `☀` Light.

Desktop:

```
╭ ◆ Layout ──────────────────────────────────────────────────────────────────────────────────────────────╮
│ How the console is arranged. The choice is saved at once.                                              │
│ ╭──────────────────────╮ ╭──────────────────────╮ ╭──────────────────────╮ ╭──────────────────────╮    │
│ │ ┌─ ─┐ ┌─ ──┐         │ │ ░░ ░░ ░░ ░░          │ │ ████████████         │ │ ▓▓▓▓▓▓▓▓▓▓▓▓▓        │    │
│ │ └───┘ └────┘         │ │ ▒▒▒▒▒▒▒▒▒            │ │ ▢ ▢ ▢ ▢              │ │ ▒▒▒▒ ▒▒▒▒ ▒▒▒▒       │    │
│ │ Classic              │ │ Bulletin             │ │ Mission Control      │ │ Phosphor             │    │
│ │ The current layout ..│ │ A dial-up board: ... │ │ One status sentence..│ │ An old terminal: ... │    │
│ ╰──────────────────────╯ ╰──────────────────────╯ ╰──────────────────────╯ ╰──────────────────────╯    │
│ ╭──────────────────────╮ ╭──────────────────────╮ ╭──────────────────────╮ ╭══════════════════════╮    │
│ │ Radar                │ │ Pool Map             │ │ Pulse                │ ║ ━━━━━━━━━━━━━━━━━━   ║    │
│ │                      │ │                      │ │                      │ ║ (▪)(▫)(▫)(▫)         ║    │
│ ╰──────────────────────╯ ╰──────────────────────╯ ╰──────────────────────╯ ║ Neon     (● Current) ║    │
│ ╭──────────────────────╮                                                   ║ Deep purple-black .. ║    │
│ │ Gate Board           │                                                   ╰══════════════════════╯    │
│ ╰──────────────────────╯                                                                               │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Theme ───────────────────────────────────────────────────────────────────────────────────────────────╮
│ The colours of the console. The choice is saved at once.                                               │
│ ╭ Neon (Default) ─────╮ ╭ Phosphor ───────────╮ ╭ Tokyo Night ────────╮ ╭ Catppuccin ─────────╮        │
│ │ ⟦Aa ●●●⟧ [Aa ●●●]   │ │ [Aa ●●●] [Aa ●●●]   │ │ [Aa ●●●] [Aa ●●●]   │ │ [Aa ●●●] [Aa ●●●]   │        │
│ │ ● Current   Light   │ │ Dark     Light      │ │ Dark     Light      │ │ Dark     Light      │        │
│ ╰─────────────────────╯ ╰─────────────────────╯ ╰─────────────────────╯ ╰─────────────────────╯        │
│ (nine more)                                                                                            │
╰────────────────────────────────────────────────────────────────────────────────────────────────────────╯
╭ ◆ Graphs ──────────────────────╮╭ ◆ Text size ───────────────────╮╭ ◆ Mode ──────────────────────────╮
│ How charts are drawn ...       ││ How big the text is ...        ││ System follows your device. ... │
│ (Blocks|Dots)   ▰▰▰▰▰▱▱▱       ││ ( − 100% + )  CI Runners ...   ││ (◐ System|☾ Dark|☀ Light)       │
╰────────────────────────────────╯╰────────────────────────────────╯╰──────────────────────────────────╯
```

Phone:

```
╭ ◆ Layout ──────────────────────╮
│ How the console is arranged... │
│ ╭────────────────────────────╮ │
│ │ (preview, 16 to 9)         │ │
│ │ Classic                    │ │
│ │ The current layout of ...  │ │
│ ╰────────────────────────────╯ │
│ (seven more)                   │
│ ╭════════════════════════════╮ │
│ ║ (preview)                  ║ │
│ ║ Neon         (● Current)   ║ │
│ ╰════════════════════════════╯ │
╰────────────────────────────────╯
╭ ◆ Theme ───────────────────────╮
│ Neon (Default)                 │
│ ⟦Aa ●●●⟧      [Aa ●●●]         │
│ ● Current Dark Light           │
│ Phosphor                       │
│ [Aa ●●●]      [Aa ●●●]         │
╰────────────────────────────────╯
╭ ◆ Graphs ──────────────────────╮
╭ ◆ Text size ───────────────────╮
╭ ◆ Mode ────────────────────────╮
```

The theme named Phosphor and the layout named Phosphor are different tiles in different cards; the layout card never shows a theme name and the theme card never shows a layout name except in the first tile, `Neon (Default)`.

## 5. Type

One family: monospace for everything. Round two proved that the rounded cards and the colour carry the "modern" side; a second, proportional face would take away the terminal side and is not used.

- **Stack:** `"JetBrains Mono Variable", ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace`. `font-variant-ligatures: none`.
- **Scale** (px at text size 100%, set in `rem`):

| Step    | Size | Weight | Line height | Used for                                                       |
| ------- | ---- | ------ | ----------- | -------------------------------------------------------------- |
| kicker  | 12   | 700    | 16          | kickers, column heads, key tile labels (upper case, see below) |
| small   | 12   | 400    | 16          | notes, footers, keycaps, side words                            |
| body    | 14   | 400    | 22          | text, rows, chips, buttons, menus                              |
| lead    | 16   | 700    | 24          | card titles, the product name, the wizard state line (400)     |
| title   | 22   | 700    | 28          | page title, status hero, wizard result, the hero saving        |
| numeral | 28   | 700    | 32          | key tile values, the rank of the first suggestion              |
| hero    | 40   | 700    | 44          | the Overview sentence (28 px on a phone)                       |

- **Weights:** 400 and 700 only.
- **Case:** kickers, column heads and key tile labels are set upper case **by CSS** (`text-transform: uppercase; letter-spacing: 0.08em`), from the data's own words; everything else as the data writes it. Nothing else has letter spacing.
- **Colour of type:** titles and the hero are flat `text`. A numeral takes one flat state or tone colour. No gradient text anywhere, no text shadow except on the glowing things of section 7.
- **Links:** `accent`, no underline at rest, underline on hover and focus; a link that leaves the card ends with `→`.
- Prose is at most 72 characters wide.

## 6. Space and shape

- **Spacing scale:** 4, 8, 12, 16, 24, 32, 48, 64 px. Card padding 24 (20 at 768, 16 on a phone); between cards 24 (16 on a phone); between rows 8; inside a row 12 by 16.
- **Grid:** 12 columns, gutter 24; 6 columns at 768; one column under it. Measure 1720 px, centred.
- **Corners:** cards 12; the hero and the palette 16; rows, key tiles, inputs, command box, swatches 8; chips, pills, buttons, the dock 999; checkboxes 4; meter tracks 4.
- **Edges:** 1 px. `divider` on cards and rows at rest; `border` on controls; a state colour as a 3 px left edge on a row or a state card, and as the 3 px bottom edge of a key tile.
- **Surfaces:** page `bg-0`, flat. Cards `bg-1`. Rows and raised bits `bg-2` at 50% over `bg-1`. The hero fill is `info` at 8% over `bg-1`. Behind the header, one soft backdrop: `radial-gradient(ellipse 60% 240px at 50% 0, color-mix(in srgb, var(--t-info) 14%, transparent), transparent)`. This backdrop and the horizon line are the only gradients; neither is on a control or on text.
- **No shadow** except the glow of section 7.
- **Buttons:** 36 px high (48 on a phone), 20 px side padding, radius 999. Primary: flat `accent` fill, `on-accent` text weight 700, no edge; hover: `color-mix(in srgb, var(--t-accent) 88%, var(--t-text))`. Plain: `bg-1` fill, 1 px `border` edge, `text`. Text button: `accent` text. Danger: 1 px `problem` edge, `problem` text. Disabled: `bg-2` at 50%, `text-3`, no edge, with its reason as the description.
- **Inputs and selects:** 40 px high, radius 999 for a one-line pill (search, selects), radius 8 for number fields; `bg-0`, 1 px `border`.
- **Box-drawing characters:** only inside the shared parts. The wireframes above use them to draw; the cards are CSS.
- **Density:** roomy. At 1300 by 900 Overview shows the frame, the hero, the lit strip and the head of the board.

## 7. Decoration and terminal feeling

**Glow is a meaning, not a style: it says "alive right now".** Exactly four things may glow, and at most three glowing things are on screen at once:

1. the dot of the live chip in the header;
2. a **running** job: its glyph in a chip, a row or a board card; the Running key tile's value;
3. the thing that works now in the wizard: the current disc and the active progress dot, and the dot in the busy button;
4. the focused control (the focus ring).

Recipe (all from the theme variables):

- a glowing glyph or numeral: `text-shadow: 0 0 10px color-mix(in srgb, currentColor 55%, transparent)`;
- a glowing dot or disc: `box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 22%, transparent), 0 0 14px color-mix(in srgb, currentColor 55%, transparent)`;
- the focus ring: `outline: 2px solid var(--t-focus); outline-offset: 2px; box-shadow: 0 0 12px color-mix(in srgb, var(--t-focus) 45%, transparent)`;
- in light mode the mix numbers are 12% and 25% (a glow on white is a smudge); the dot keeps its 3 px ring.

Never glowing: cards, card edges, menu pills, chips of waiting or problem states, buttons, titles, meters, key tiles other than Running, the horizon line.

Terminal feeling, allowed:

- monospace everywhere; the `❯` prompt before every command and in the command box, in `accent`;
- the command chip on a card head (dashed 1 px `divider` edge, `text-2`), which copies;
- keycaps: in the dock, on the Commands pill and as the small numbers on the area pills;
- state chips "like lit keys": flat tint fill, glyph and word;
- thin meters with `▰▱` read as a rounded bar (drawn as a CSS track, not characters; with Graphs set to Dots, a row of 8 dots);
- one caret `▍` in `accent`, in the palette input and in a focused search pill only.

Not allowed: gradients on buttons, titles, numerals or card fills; scan lines; ANSI bars; ASCII art; more than one horizon line; glow as a hover effect.

## 8. Motion

| Event                          | What moves                                                          | Duration             | Reduced motion         |
| ------------------------------ | ------------------------------------------------------------------- | -------------------- | ---------------------- |
| A job runs                     | its glowing dot breathes: the glow mix goes 55% to 30% and back     | 2400 ms, ease in out | steady glow, no change |
| A job changes step             | the part moves the card; Neon adds nothing                          | the part's, < 600 ms | the part's swap        |
| A live number changes          | the value swaps; its glow (Running only) flashes to 80% and settles | 180 ms               | swap                   |
| Wizard work runs               | the current disc and active dot breathe as a running job            | 2400 ms              | steady                 |
| A card folds or unfolds, `Why` | height and opacity                                                  | 160 ms               | swap                   |
| Hover on a row, a tile, a pill | edge colour goes from `divider` to `border`                         | 120 ms               | instant                |
| Palette, Menu sheet, save bar  | opacity and 8 px rise                                               | 140 ms               | swap                   |
| Theme or layout change in UX   | none: the page recolours at once                                    | 0                    | the same               |

No entrance animation, no parallax, no moving backdrop.

## 9. States

Each state is a glyph, a word from the data and a colour role; outside the shared parts it is shown as a state chip (tint fill, 1 px edge and text in the state colour).

| State           | Glyph | Word (field)                                                         | Colour role, tint            | Glows |
| --------------- | ----- | -------------------------------------------------------------------- | ---------------------------- | ----- |
| running         | `●`   | `ui.jobState.running`; machine `ui.machineState.busy` uses `▶`       | `note`, `note-bg`            | yes   |
| starting        | `◔`   | `ui.jobState.starting`                                               | `info`, `bg-2`               | no    |
| waiting         | `◷`   | `ui.jobState.queued`; reserved `◆` `ui.jobState.reserved`            | `waiting`, `waiting-bg`      | no    |
| needs you       | `◷`   | `ui.shell.needsYou`                                                  | `waiting`, `waiting-bg`      | no    |
| problem         | `✕`   | `ui.jobState.failed`, `timed_out`, `lost`; `ui.severity.problem`     | `problem`, `problem-bg`      | no    |
| done            | `✓`   | `ui.jobState.succeeded`; machine `ui.machineState.online`            | `ok`, `ok-bg`                | no    |
| cancelled, off  | `○`   | `ui.jobState.cancelled`; `ui.poolOff`                                | `text-2`, `bg-2`             | no    |
| offline         | `○`   | `ui.machineState.offline`                                            | `text-3` edge, `text-2` text | no    |
| not taking jobs | `◷`   | `ui.machineState.drained`                                            | `waiting`, `waiting-bg`      | no    |
| paused          | `‖`   | `ui.graph.live.paused` (the part draws it beside Pause)              | `waiting`                    | no    |
| empty           | `✓`   | the section's `empty` sentence, in a folded card                     | `text-2`                     | no    |
| loading         | `●`   | `ui.busy.loading`, one line where the content will be, dot breathing | `text-2`                     | no    |
| error           | `✕`   | the state's own sentence and `ui.actions.tryAgain`                   | `problem`, state card        | no    |

Tone to role for tiles: `ok` to `ok`, `info` to `note`, `warn` to `waiting`, `problem` to `problem`, `off` to `text-2`, `time` to `info`, `money` to `ok`. The Running tile is the `ok` tone in the data; Neon draws it in `note` so that "running" has one colour on every screen, and it is the one tile that glows.

## 10. Default theme: Neon (Default)

The round-two palette, kept: violet-black surfaces, pink accent, cyan for live, green for done. File: `src/layouts/neon/theme.ts`.

| Variable         | Dark      | Light     |
| ---------------- | --------- | --------- |
| `--t-bg-0`       | `#0c0818` | `#f7f3ff` |
| `--t-bg-1`       | `#181031` | `#ffffff` |
| `--t-bg-2`       | `#2a1d52` | `#e9e0ff` |
| `--t-text`       | `#f3efff` | `#1c1233` |
| `--t-text-2`     | `#b3a8d9` | `#5a4c86` |
| `--t-text-3`     | `#9f93cc` | `#65579a` |
| `--t-border`     | `#8a7bc2` | `#6f5fae` |
| `--t-divider`    | `#3b2c6b` | `#d3c7f2` |
| `--t-accent`     | `#ff5fb8` | `#b8006f` |
| `--t-on-accent`  | `#14091f` | `#ffffff` |
| `--t-ok`         | `#5dffa3` | `#0a6f3e` |
| `--t-ok-bg`      | `#12302f` | `#e0f1e8` |
| `--t-waiting`    | `#ffd866` | `#8a5300` |
| `--t-waiting-bg` | `#352a2c` | `#f6ecd8` |
| `--t-problem`    | `#ff7a8a` | `#b3102c` |
| `--t-problem-bg` | `#3a1630` | `#fae1e6` |
| `--t-note`       | `#4fe3ff` | `#00657f` |
| `--t-note-bg`    | `#112b45` | `#dcf0f5` |
| `--t-info`       | `#b79bff` | `#5a2fc9` |
| `--t-focus`      | `#4fe3ff` | `#00657f` |

Contrast (WCAG 2 ratio, computed; text needs 4.5, control edges and the focus ring need 3):

| Pair                  | Dark | Light |
| --------------------- | ---- | ----- |
| text on bg-0          | 17.5 | 16.2  |
| text on bg-1          | 16.1 | 17.7  |
| text on bg-2          | 13.3 | 14.0  |
| text-2 on bg-0        | 9.0  | 6.8   |
| text-2 on bg-1        | 8.2  | 7.5   |
| text-2 on bg-2        | 6.8  | 5.9   |
| text-3 on bg-0        | 7.1  | 5.7   |
| text-3 on bg-1        | 6.5  | 6.2   |
| accent on bg-0        | 7.1  | 5.9   |
| accent on bg-1        | 6.6  | 6.4   |
| on-accent on accent   | 7.0  | 6.4   |
| ok on bg-0            | 15.3 | 5.7   |
| ok on bg-1            | 14.1 | 6.3   |
| ok on ok-bg           | 10.9 | 5.3   |
| waiting on bg-0       | 14.4 | 5.8   |
| waiting on bg-1       | 13.2 | 6.3   |
| waiting on waiting-bg | 10.1 | 5.4   |
| problem on bg-0       | 7.9  | 6.3   |
| problem on bg-1       | 7.3  | 6.9   |
| problem on problem-bg | 6.3  | 5.6   |
| note on bg-0          | 12.9 | 6.1   |
| note on bg-1          | 11.9 | 6.6   |
| note on note-bg       | 9.5  | 5.6   |
| info on bg-0          | 8.6  | 7.2   |
| info on bg-1          | 7.9  | 7.8   |
| info on bg-2          | 6.6  | 6.2   |
| accent on bg-2        | 5.4  | 5.1   |
| border on bg-0        | 5.4  | 4.9   |
| border on bg-1        | 4.9  | 5.4   |
| focus on bg-0         | 12.9 | 6.1   |
| focus on bg-1         | 11.9 | 6.6   |
| text on ok-bg         | 12.5 | 15.1  |
| text on waiting-bg    | 12.2 | 15.1  |
| text on problem-bg    | 13.9 | 14.3  |
| text on note-bg       | 12.8 | 15.1  |

Derived, never literal: the 16% accent fill `color-mix(in srgb, var(--t-accent) 16%, var(--t-bg-1))`; the hero fill `color-mix(in srgb, var(--t-info) 8%, var(--t-bg-1))`; the row fill `color-mix(in srgb, var(--t-bg-2) 50%, var(--t-bg-1))`; the horizon line from `accent`, `info`, `note`; every glow from `currentColor` or `focus`. In another theme all of these follow by themselves. Text on the 16% accent fill and on the hero fill is `text` or `accent`; check both pairs by eye in each theme you screenshot (in the default theme, dark: `accent` on the 16% fill is 5.9 to 1, `text` on the hero fill is 15.9 to 1; light: 5.6 and 16.6).

## 11. What the coding agent must check by eye

1. Search the layout's CSS for `gradient`: exactly two hits, the horizon line and the header backdrop. No gradient on a button, a title, a numeral or a card.
2. Count the glowing things on each screen at 1300 px: the live dot, running jobs, the focus ring, and in the wizard the working step. Nothing else. On Setup > Machines, the machine page, Pool setup and Settings > UX the only glow is the live dot and the focus ring.
3. Buttons: the primary is one flat pink (`accent`) in dark and light; its label passes 4.5 to 1 (section 10). One primary per page at most; none on Overview, Pool, Jobs, run, runner and UX.
4. Overview at 1300 by 900: hero, lit strip and the head of the board are visible. The status sentence appears once (not also in the header). `Needs you` holds two rows, not six cards.
5. In light mode the page must still read as Neon: violet-white page, white cards, pink accent, and almost no glow. If light looks washed out, raise the card edge to `border`, not the glow.
6. Switch to two other themes (one dark, one light): the horizon line, the hero fill, the 16% accent fill and the glows all change with the theme, and text on the accent fill still passes.
7. The area pills fit one line at 1024 px; at 768 they may wrap to two lines but never scroll sideways.
8. Phone, 360 and 393 px: no sideways page scroll; the dock and the primary bar never cover the last row; every pill and chip that can be pressed is at least 40 px high; the hero sentence is 28 px and breaks into two lines without cutting a word.
9. The machine page: the section bar sticks, marks the section in view, and on a phone moves sideways inside itself while the page does not.
10. The wizard in first-run, running, done, failed, and done after a reload: later steps cannot be pressed; Stop only while running; the busy button is disabled and says so with its dot; done shows the result at 22 px.
11. Setup screens show no job and no live load; the pool-size meters on Setup > Machines are `info`, with no state colour. Pool screens show no setting control.
12. Nothing twice on a screen: no running names on the Overview machine blocks; Machines and Running on Pool > Overview are folded; the run and runner status line is drawn once.
13. Reduced motion: no breathing, no rise; the glow is steady.
14. Settings > UX: every choice applies at once; `● Current` moves with it; the Phosphor theme tile and the Phosphor layout tile are in different cards and cannot be mistaken.
