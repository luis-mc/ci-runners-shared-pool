# Gate Board: design sheet (LOOK78)

Credits: as the table in `V3-BRIEF.md` ("Who designs and who codes"). The coding agent rebuilds `src/layouts/gates/` to this sheet. Where the sheet is silent, pick the plainest option. Every word on screen comes from `src/data.ts` and `src/pages.ts`; this sheet names the field and invents no word.

## 1. Name, slug, one line

- **Name:** Gate Board. **Slug:** `gates`.
- **One line:** a control-room board: every job is a card standing in the step that holds it, every machine is a fixed block at the right, and a connection is read from a shared tag and from position, never from a line.
- **What the person feels:** order. Nothing floats, nothing crosses; to learn where a job is going, press it and read one line of chips.
- **Unmistakable at a glance by:** the navigation rail down the left side (the only one of the three sheets with it); six fixed step columns filling the page; the machine rack at the right with its slot cells; square steel surfaces with one signal-blue accent; tag chips with a `▣` mark that appear twice, once on the job and once on the machine.
- **Range:** serious, modern-cool. The plainest in colour of the three sheets of this pull request, the densest in structure.
- **The owner's note on round two** ("very hard to use the layouts with this connected lines approach as it is hard to follow the lines") and what this sheet does about it:

| Round two                                            | Round three                                                                                                       |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Seven gate columns joined to machines by free curves | The shared Step board (six steps) is the main view. No free line anywhere.                                        |
| A route was a curve to follow with the eye           | A route is the **route strip**: one line of chips above the board, shown when something is selected (section 2.1) |
| Which machine a job waits for: follow the line       | The **tag**: `▣ build-linux-01 #2` on the job card and the same chip in the machine block (section 2.2)           |
| Machines were cards anywhere under the board         | The **machine rack**: a fixed column at the right, always in the same order (section 2.3)                         |
| Many lines at once, crossing cards                   | At most one **elbow line**, for the selected item only, in the gutter, with right angles (section 2.4)            |
| A started job jumped                                 | Its card moves from its step to the next, one at a time, under 600 ms (section 8)                                 |

## 2. The frame

Left to right, top to bottom:

1. **Navigation rail** (left, 208 px, full height, `bg-1`, 1 px `divider` at its right): the product mark `▦` in `accent` and the product name (`nav.header.product`, two lines allowed) at the top; then the seven areas as rows 36 px high. The current area: a 3 px `accent` bar at its left, `bg-2` fill, `text` weight 600. Under the current area, its sub-pages as indented rows 32 px high (current: `accent` text and `▸` before it). Inert items (`href: null`): `text-3`, `aria-disabled="true"`, with `ui.shell.notBuilt` as the title. At the foot of the rail: the user (`◍`, `nav.header.login`) and the Commands button (`ui.shell.commands`, `ui.shell.paletteHint` as a keycap).
2. **Status bar** (top of the page column, 40 px, `bg-0`, 1 px `divider` under it): the trail or the page title (16 px weight 600), then the lead (`text-2`, cut with an ellipsis), and at the right the pool status (`nav.header.status` with its glyph) and the live mark (`●` and `nav.header.live`).
3. **Route strip** (36 px, only on screens with a shared part, section 2.1).
4. **Page area:** panels on a 12-column grid, 16 px gutter, 24 px margin.
5. **Command line** (foot of the page column, 36 px, `bg-1`, 1 px `divider` above): `❯` in `accent`, the page's command (`data.pages[screen].cli`) and `Copy` (`ui.actions.copy`); at the right the key hints (`nav.keys`) as keycap and label, and `ui.asOfLabel` with `data.asOf`. A page without a command shows the hints only.
6. **Primary button:** at the right of the status bar's second line (the tool line of the page) on desktop; a full-width bar above the command line on a phone.

The command palette (the Commands button or Ctrl+K): a panel 560 px wide at the top centre, `bg-1`, 1 px `border`, radius 4; rows of `nav.commands`, hint at the right in `text-2`; inert rows show `ui.shell.notBuilt`; empty: `ui.shell.commandsEmpty`.

### 2.1 Route strip (select to trace)

- Shown when a job, label, machine, runner or slot is selected in a shared part or in the machine rack. Hidden otherwise (its 36 px stay reserved on the screens that have it, holding the part's status line in `text-2`, so the board does not jump).
- One line of chips in order: repository `›` workflow `›` job `›` label `›` step (with the reason in `text-2` inside the chip) `›` machine `›` slot. The chip words come from the selected item's data; the kind of each chip is its `title` (`ui.graph.nodeKind.*`). A chip that does not apply is left out (a job with no machine yet ends at its step).
- Each chip is a link: it selects that card and scrolls it into view. The last chip of the selected item has `aria-current="true"`.
- At the right end: `✕` with `ui.actions.clear`, which clears the selection. Escape does the same.
- While a route is shown, every card and rack cell on the route is lit (1 px `accent` edge, `bg-2` fill) and the rest are dimmed to 45% opacity (text stays readable: dimmed cards are never the only place a fact is shown).
- On a phone the strip wraps to at most three lines and sticks under the status bar.
- The Pool tree part already lights a route and writes its own chips on a phone; when the Pool tree is the view shown, the layout's strip is not drawn (rule 2) and the part's is used.

### 2.2 Tags (shared at both ends)

- A **tag** is a small chip: `▣`, the machine name, then ` #` and the place for a waiting ticket (`▣ build-linux-01 #2`) or ` ■` and the slot number for a job that holds a slot (`▣ build-linux-01 ■1`). Shape: 20 px high, radius 2, 12 px mono, 1 px edge `border`, fill `bg-2`, text `text`.
- The job's card carries it (the part writes the machine and place in the card's second line; the layout styles that span as the tag). The machine block in the rack carries the same chip, same text, same shape.
- Hover or focus on a tag at either end lights its twin (`accent` edge on both); pressing it selects the job and shows the route strip.
- The tag has no colour of its own: its match is the text and the mark, so it works in every theme and for people who do not see colour.

### 2.3 Machine rack (alignment does the work)

- A fixed column at the right of the board on live screens (Overview, Pool, run): 264 px at ≥ 1300 px, 224 px at 1024 px; under 1024 px it is a panel under the board, two blocks per line at 768, one on a phone.
- One block per machine in the data's order; the order never changes while the page is open (a machine that goes offline stays in place and greys).
- A block: the machine name (weight 600, a link to its runner view), its state as glyph and word, then **slot cells**: one square cell 24 px per slot, `■` in `note` when held, `□` in `text-3` when free, the slot number under it at 10 px. Then the waiting tickets as tags in place order (`#1`, `#2`, `#3`).
- A cell shows no job name (the board shows it; rule 2). Its `title` and `aria-label` are the tag.
- The rack has its own heading (`ui.sections.machines`, with the count) and is a `nav`-free `section`; cells and tags are buttons.

### 2.4 The one elbow line

- Drawn only at ≥ 1300 px, only while something is selected, only when the selected job has a machine.
- It leaves the right edge of the job's card, runs in the 16 px gutter beside the step columns, turns once or twice at right angles, and ends at the left edge of the machine block. 1 px, `accent`. It never passes over a card; if no gutter path exists (the card is scrolled out of view) it is not drawn.
- It is decoration (`aria-hidden="true"`): the route strip says the same in words.

### Desktop, 1300 px

```
┌──────────────────┬─────────────────────────────────────────────────────────────────────────────────────┐
│ ▦ CI Runners     │ Pool   What runs, what waits and why. Nothing to conf...   ◷ 4 of 5 machines online │ 40
│   Shared Pool    │                                                                    ● live updates  │
│                  ├─────────────────────────────────────────────────────────────────────────────────────┤
│   Overview       │ octo/app › ci.yml › e2e (chromium) › linux › Waiting for room: waits for a slot ›   │ 36
│   Setup          │ ▣ build-linux-01 #1                                                         ✕ Clear │ route
│ ▌ Pool           ├─────────────────────────────────────────────────────────────────────────────────────┤
│   ▸ Overview     │                                                                                     │
│     Live         │   page area: panels, 12 columns, gutter 16, margin 24                               │
│     Queue Anal.. │                                                                                     │
│     Jobs         │                                                                                     │
│     Machines     │                                                                                     │
│   Doctor         │                                                                                     │
│   Analytics      │                                                                                     │
│   Settings       │                                                                                     │
│   Help           │                                                                                     │
│                  │                                                                                     │
│ ◍ demo-admin     ├─────────────────────────────────────────────────────────────────────────────────────┤
│ Commands [Ctrl+K]│ ❯ crsp pool status  Copy          [/] search  [Enter] open  [?] keys     as of 14:32 │ 36
└──────────────────┴─────────────────────────────────────────────────────────────────────────────────────┘
```

### Phone, 360 px

```
┌────────────────────────────────────┐
│ ☰  Pool › Overview         ◷  ●   │ 48
├────────────────────────────────────┤
│ octo/app › ci.yml › e2e (chromium) │ route strip, wraps,
│ › Waiting for room › ▣ build-li..✕ │ only when selected
├────────────────────────────────────┤
│ panels, one column, margin 12      │
│                                    │
├────────────────────────────────────┤
│ [ Add a machine                  ] │ primary, 48 high
│ ❯ crsp pool status           Copy  │ 44
└────────────────────────────────────┘
```

- `☰` (44 px, `aria-label` from `ui.shell.menuHere`) opens the rail as a sheet from the left, 288 px wide, with the same rows at 44 px high; close with `ui.shell.menuClose` or a press outside.
- The pool status is its glyph only on a phone (the sentence is its `aria-label` and the first row of the sheet); the live mark is its dot.
- No lead, no key hints on a phone.

### How the frame changes

| Width    | Navigation                                      | Status bar             | Machine rack                  | Grid                    | Command line             |
| -------- | ----------------------------------------------- | ---------------------- | ----------------------------- | ----------------------- | ------------------------ |
| 360, 393 | sheet behind `☰`                               | 48 px, trail, glyphs   | panel under the board, 1 wide | 1 column, margin 12     | command and Copy         |
| 768      | rail of icons-free short rows, 64 px: see below | title, status; no lead | panel under the board, 2 wide | 6 columns, margin 16    | command, Copy, two hints |
| 1024     | rail 184 px                                     | all                    | column 224 px                 | 12 columns, margin 16   | all                      |
| 1300     | rail 208 px                                     | all                    | column 264 px, elbow line     | 12 columns, margin 24   | all                      |
| 1600     | rail 224 px                                     | all                    | column 280 px                 | 12 columns, margin 24   | all                      |
| 1920     | rail 240 px                                     | all                    | column 320 px                 | page column max 1640 px | all                      |

At 768 px the rail has no room for words beside a board: it becomes a top bar of the seven areas as text tabs (44 px high, one line, the current one with a 3 px `accent` bar under it) and the sub-pages as a second line of text tabs; the `☰` sheet is not used at this width.

## 3. Every screen

The building blocks:

- **Panel:** `bg-1`, 1 px `divider` edge, radius 4, padding 16. Head: one line, 32 px: the title (14 px weight 600, upper case by CSS, `text-2`), the count in `text`, and at the right the panel's controls or its command as plain mono text in `text-3` after `❯`. A 1 px `divider` line under the head. The hint (`section.hint`) is the first line of the body in `text-2`.
- **Alert panel:** a panel with a 3 px top edge in `waiting` or `problem`. At most one per screen.
- **Folded panel:** one line, 36 px: `▸`, the title, the count and a summary in `text-2`. Opens in place. For a section that is empty or that a shared part on the same screen already shows (rule 2).
- **Counter:** a cell of the counter bar: the label (12 px upper case `text-2`), the value (22 px mono weight 600, in its tone colour) and the glyph; the note in `text-3`. Cells are split by 1 px `divider` lines, in one panel, no gaps: a bar of counters, not cards.
- **Table:** a real `table`; rows 36 px (44 on a phone, as blocks); `th` 12 px upper case `text-2`; 1 px `divider` between rows; numbers in mono, right aligned; the state as glyph and word in its colour (no chip fill in tables; the board is where colour blocks live).
- **State chip** (outside tables): 24 px high, radius 2, tint fill, the state colour as text, glyph and word.

Under 1024 px every block is full width in the order written, unless said.

### 3.1 overview

What leads: the board. Overview **is** the board.

1. **Counter bar** (12 columns): the four count tiles and the two savings tiles as six counters in one bar (three by two at 768; two by three on a phone). A counter with `link.screen` is a link.
2. **Needs you** (alert panel, `waiting`; only when `data.needsYou` has items; when empty it is not drawn and the counter bar is first): one row per item: `◷`, the sentence, a plain button with `action`. Two rows fit in 88 px.
3. **Board | Machine rack** (the board takes what the rack leaves): `<StepBoard scope="overview" bare>` in a panel with no padding; the head holds the part's title, its view switch and Pause. The rack (section 2.3) stands at its right with the same top edge. The board fills the height left in the window (at least 420 px); its lanes scroll inside the panel under sticky step heads.
4. **Under the board**, three panels (4 | 4 | 4): `Best next change` (line weight 600, the saving in `ok`, the link), `Next to start` (three rows: job, state, when; the link), `Routing labels` (plain chips; the link).
5. **Machines:** not drawn as a section: the rack is the one place machines are shown on this screen. The load meters of `overview.machines` are shown **in the rack blocks** on this screen only, as two thin bars (4 px) under the slot cells with the meter text as their label.
6. **Jobs over time:** a folded panel; opened at most 260 px tall; on a phone the table.

Desktop:

```
┌ RUNNING ──────┬ STARTING ─────┬ QUEUED ───────┬ NO RUNNER FITS ┬ MINUTES ──────┬ MONEY SAVED ───┐
│ ▶ 8           │ ◔ 1           │ ◷ 11          │ ✕ 5            │ ◔ 1 384 min   │ $ 11.07        │
└───────────────┴───────────────┴───────────────┴────────────────┴───────────────┴────────────────┘
┌ NEEDS YOU 2 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┐ waiting
│ ◷ build-linux-03 is offline since 2026-11-28 22:14. Open it to see why.                  ( Open ) │
│ ◷ octo/infra waits for a runner with the label pool-infra. ...                           ( Open ) │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
┌ WHERE THE JOBS ARE      (Board|Tree|Table) (‖ Pause) ────────────────────┐ ┌ MACHINES 5 ────────────┐
│ QUEUED  │ FINDING A │ WAITING FOR ROOM │ STARTING  │ RUNNING   │ FINISHED│ │ build-linux-01  ▶ Busy │
│ 0       │ RUNNER 6  │ 7                │ 1         │ 8         │ 28      │ │ ■ ■ ■ ■ □ □            │
│─────────┼───────────┼──────────────────┼───────────┼───────────┼─────────│ │ 1 2 3 4 5 6            │
│ octo/app  15 jobs                                                        │ │ ▣ #1  ▣ #2  ▣ #3       │
│         │           │┌────────────────┐│┌─────────┐│┌─────────┐│ ✓ 8     │ │ CPU ▮▮▮▮▮▯▯▯ 5 of 8    │
│         │           ││◷ e2e (chromium)│││◔ type-  │││● unit   ││         ├─┤ Mem ▮▮▮▮▮▯▯▯ 14.9 GiB  │
│         │           ││▣ build-linux-01├┼┼─────────┼┼┼─────────┼┼─────────┘ │────────────────────────│
│         │           ││  #1            │││  check  │││ (node 24││           │ build-linux-02  ▶ Busy │
│         │           │└────────────────┘│└─────────┘│└─────────┘│           │ ■ ■ ■ □                │
│ octo/api  11 jobs                                                        │ │ ▣ #1                   │
│         │           │┌────────────────┐│           │┌─────────┐│ ✓ 6     │ │────────────────────────│
│         │           ││◷ deploy check  ││           ││● unit   ││         │ │ win-build-01  ✓ Taking │
│ octo/infra  6 jobs                                                       │ │ ■ □ □                  │
│         │┌─────────┐│                  │           │           │ ✓ 3     │ │────────────────────────│
│         ││✕ terra- ││                  │           │           │         │ │ mac-mini-01 ◷ Not      │
│         ││form plan││                  │           │           │         │ │ taking jobs            │
└──────────────────────────────────────────────────────────────────────────┘ │ build-linux-03 ○ Offl. │
┌ BEST NEXT CHANGE 5 ─────┐┌ NEXT TO START 11 ───────┐┌ ROUTING LABELS ─────┐ └────────────────────────┘
│ Jobs wait a median ...  ││ e2e (chromium) ◷ 14:36  ││ gpu linux macos ... │
└─────────────────────────┘└─────────────────────────┘└─────────────────────┘
▸ JOBS OVER TIME   Jobs of the pool · now 14:32
```

(The `├─┤` run in the drawing is the one elbow line for the selected job `e2e (chromium)`: out of the card's right edge, along the gutter, into `build-linux-01`. In the drawing it shares a row with other cards only because characters are coarse; on screen it runs in the gutter under the lane.)

Phone:

```
┌ RUNNING ──────┬ STARTING ──────┐
│ ▶ 8           │ ◔ 1            │
├ QUEUED ───────┼ NO RUNNER FITS ┤
│ ◷ 11          │ ✕ 5            │
├ MINUTES ──────┼ MONEY SAVED ───┤
│ ◔ 1 384 min   │ $ 11.07        │
└───────────────┴────────────────┘
┌ NEEDS YOU 2 ━━━━━━━━━━━━━━━━━━━┐
│ ◷ build-linux-03 is offline .. │
│ [ Open                       ] │
└────────────────────────────────┘
┌ WHERE THE JOBS ARE ────────────┐
│ (Board|Tree|Table)   (‖ Pause) │
│ (the part's phone form: steps  │
│  as stacked groups)            │
└────────────────────────────────┘
┌ MACHINES 5 ────────────────────┐
│ build-linux-01         ▶ Busy  │
│ ■ ■ ■ ■ □ □   ▣ #1 ▣ #2 ▣ #3   │
│ build-linux-02         ▶ Busy  │
│ ■ ■ ■ □       ▣ #1             │
└────────────────────────────────┘
┌ BEST NEXT CHANGE 5 ────────────┐
┌ NEXT TO START 11 ──────────────┐
┌ ROUTING LABELS ────────────────┐
▸ JOBS OVER TIME
```

### 3.2 machines (Setup > Machines)

A Setup screen: no job, no slot cell, no ticket, no load of the moment. The rack is **not** drawn here. What leads: the one table.

1. Tool line: the search field (`machinesList.search`, `/` focuses it), the state filters as text toggles with counts (chosen: `accent` text and a 2 px `accent` line under it), the count text, and at the right the primary button `machinesList.primary.label`.
2. **Machines** panel: the table, the six columns of `machinesList.columns`.
   - Machine: the name weight 600, a link.
   - System: `text-2`.
   - Pool: two lines of mono text (CPU, memory), each with a thin bar (4 px tall, 80 px wide, fill `text-2`: a setting has no state colour). `percent: null`: no bar, the text in `waiting` with `◷`.
   - Load budget: mono text.
   - State: glyph and word in the state colour.
   - Action: a plain button with `row.action.label`.
3. Empty: `machinesList.empty` in the panel, the primary button under it.

Desktop:

```
Setup › Machines   Machines, runners and sizes. Change things here.
[/ Search machines     ]  Online 3   Finishing jobs 0   Not taking jobs 1    5 machines  [ Add a machine ]
┌ MACHINES 5 ─────────────────────────────────────────────────────────────── ❯ crsp machine list ───────┐
│ MACHINE         SYSTEM        POOL                         LOAD BUDGET          STATE         ACTION  │
│ build-linux-01  linux amd64   CPU    ▮▮▮▮▯▯▯▯  8 of 16 CPU  80% memory, 80% CPU  ▶ Busy  ( Change the │
│                               Memory ▮▮▮▯▯▯▯▯ 24 of 64 GiB                              pool size )   │
│───────────────────────────────────────────────────────────────────────────────────────────────────────│
│ build-linux-02  linux amd64   CPU    ▮▮▮▮▮▮▯▯   6 of 8 CPU  75% memory, 75% CPU  ▶ Busy  ( Change ...)│
│                               Memory ▮▮▮▮▮▯▯▯ 20 of 32 GiB                                            │
│───────────────────────────────────────────────────────────────────────────────────────────────────────│
│ mac-mini-01     macos arm64   ◷ not set                    70% memory, 70% CPU  ◷ Not taking jobs ... │
│ build-linux-03  linux amd64   CPU    ▮▮▮▮▯▯▯▯   4 of 8 CPU  80% memory, 80% CPU  ○ Offline       ...  │
└───────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone: each machine is a block.

```
[/ Search machines             ]
Online 3  Finishing jobs 0
Not taking jobs 1     5 machines
┌ MACHINES 5 ────────────────────┐
│ build-linux-01         ▶ Busy  │
│ linux amd64                    │
│ CPU    ▮▮▮▮▯▯▯▯ 8 of 16 CPU    │
│ Memory ▮▮▮▯▯▯▯▯ 24 of 64 GiB   │
│ Load budget 80% memory, 80% .. │
│ [ Change the pool size       ] │
│────────────────────────────────│
│ build-linux-02         ▶ Busy  │
└────────────────────────────────┘
[ Add a machine                  ]
```

### 3.3 machine (Setup > Machines > one machine)

A Setup screen: no Step board, no rack, no jobs. What leads: the trail in the status bar; the tool line holds the system in `text-2`, the hint, and at the right the plain button `machinePage.stop`.

- **Two columns:** at the left a section list (3 columns wide, sticky): the nine section titles as rows 32 px high, numbered `1` to `9`; the section in view has the 3 px `accent` bar and `aria-current="true"`; a press scrolls to it. At the right (9 columns) the nine sections as panels, one under the other, in the real order.
- Under 1024 px the section list becomes a select at the top of the page, 44 px high, whose closed value is the title of the section in view and whose `aria-label` is the machine name (no new word); the panels follow in order.
- Facts: a two-column list of name and value, values in mono.
- Uptime: three counters in one bar (tone `ok`), the note, the table with its first 5 rows and the text button `ui.actions.seeAll`.
- When it works: the Mode choice as three radio rows (label weight 600, help in `text-2`), the switch with its text, the CPU choice as a four-part segmented control.
- Remove crsp: an alert panel in `problem` with a danger button (1 px `problem` edge, `problem` text, no fill).
- **Save bar:** takes the place of the command line while a field has changed: `◷` and `saveBar.unsaved` in `waiting`, `saveBar.cancel` (plain), `saveBar.save` (primary).

Desktop:

```
Machines › build-linux-02
linux amd64   Running jobs finish first. Resume takes jobs again.                       ( Stop new jobs )
┌──────────────────────┐ ┌ FACTS ────────────────────────────────────────────────────────────────────┐
│▌1 Facts              │ │ State        ▶ Busy                   CPU      Intel Xeon E-2388G, 8 cores│
│ 2 Uptime             │ │ Last seen    2026-11-29 14:31:58      Memory   32 GiB                     │
│ 3 Service            │ │ Load budget  memory 75%, CPU 75%      Agent    0.1.27                     │
│ 4 When it works      │ └───────────────────────────────────────────────────────────────────────────┘
│ 5 Backends           │ ┌ UPTIME ───────────────────────────────────────────────────────────────────┐
│ 6 Budget and slots   │ │ LAST 24 HOURS      │ LAST 7 DAYS        │ LAST 30 DAYS                    │
│ 7 Disk               │ │ 99.6 % online      │ 99.9 % online      │ 99.7 % online                   │
│ 8 Pool size          │ │ FROM              LASTED   STATE                 WHY                      │
│ 9 Remove crsp        │ │ 2026-11-29 13:58  Now      Online, took no jobs  Busy: the load was over  │
└──────────────────────┘ │ ... 5 rows                                                      See all   │
                         └───────────────────────────────────────────────────────────────────────────┘
                         ┌ SERVICE ──────────────────────────────────────────────────────────────────┐
                         ┌ WHEN IT WORKS ────────────────────────────────────────────────────────────┐
                         ... to REMOVE CRSP
◷ Unsaved changes                                                                 ( Cancel )  [ Save ]
```

Phone:

```
☰  Machines › build-linux-02
[ Stop new jobs                  ]
[ 1 Facts                      ▾ ]
┌ FACTS ─────────────────────────┐
│ State                          │
│ ▶ Busy                         │
│ Last seen                      │
│ 2026-11-29 14:31:58            │
└────────────────────────────────┘
┌ UPTIME ────────────────────────┐
┌ SERVICE ───────────────────────┐
... to REMOVE CRSP
◷ Unsaved changes
[ Cancel       ] [ Save          ]
```

### 3.4 pool (Pool > Overview)

A Pool screen: live, nothing to configure. What leads: the board, with the queue under it. It differs from Overview: no savings, no suggestions; the queue plan in full.

1. **Counter bar:** the four count tiles as four counters.
2. **Board | Machine rack:** a two-part switch in the panel head (`ui.steps.title` | `ui.graph.title`), remembered; **the default is the Step board** (`<StepBoard scope="overview" bare>`), with the rack at its right. The other choice is `<PoolTree>`; when it is shown the rack and the layout's route strip are not drawn (the tree has its own supply side and its own route chips; rule 2) and the part takes the full width. Both in one `<PartsLive>`.
3. **Queue plan** (alert panel in `waiting` when any row has `needsYou`, else a panel): the table with the five columns. The Machine and runner column shows the **tag** of the row (the same chip as on the board and in the rack). A row that needs you: `◷` and `row.needsYou` in `waiting` after the job name. Selecting a row selects the job on the board.
4. **Machines** (folded panel when the board is shown, since the rack shows them; folded too when the tree is shown).
5. **Running** (folded panel; summary: the count).
6. **Routing labels in use** (panel): the table; `runners` of a label no runner carries in `waiting` with `◷`.

Desktop:

```
┌ RUNNING ──────────────┬ STARTING ─────────────┬ QUEUED ───────────────┬ NO RUNNER FITS ─────────┐
│ ▶ 8                   │ ◔ 1                   │ ◷ 11                  │ ✕ 5                     │
└───────────────────────┴───────────────────────┴───────────────────────┴─────────────────────────┘
┌ (Where the jobs are|The pool as a map)   (Board|Tree|Table) (‖ Pause) ───┐ ┌ MACHINES 5 ────────────┐
│ QUEUED 0│ FINDING 6 │ WAITING FOR ROOM 7│ STARTING 1│ RUNNING 8 │ FIN. 28│ │ build-linux-01  ▶ Busy │
│ octo/app  15 jobs                                                        │ │ ■ ■ ■ ■ □ □            │
│         │           │ ◷ e2e (chromium)  │ ◔ type-   │ ● unit    │ ✓ 8    │ │ ▣ #1  ▣ #2  ▣ #3       │
│         │           │ ▣ build-linux-01  │   check   │ (node 24) │        │ │────────────────────────│
│         │           │   #1              │           │           │        │ │ build-linux-02  ▶ Busy │
└──────────────────────────────────────────────────────────────────────────┘ └────────────────────────┘
┌ QUEUE PLAN 11 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ❯ crsp job list --state queued ━━━━━━━━┐ waiting
│ In the order crsp will start them.                                                                │
│ #  JOB                            WHY IT WAITS               START             MACHINE AND RUNNER │
│ 1  e2e (chromium)                 waits for a free slot      Starts about      ▣ build-linux-01 #1│
│    octo/app #28400                                           14:36                                │
│ 2  terraform plan ◷ Needs you     No runner has the label    Does not start    none yet           │
│    octo/infra #28407              pool-infra. Check the ...  by itself                            │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
▸ MACHINES 5   build-linux-01 Busy · build-linux-02 Busy · win-build-01 Taking jobs · ...
▸ RUNNING 9
┌ ROUTING LABELS IN USE 5 ──────────────────────────────────────────────────────────────────────────┐
│ LABEL        JOBS                              RUNNER CARRYING IT                                 │
│ pool-infra   terraform plan, tflint, ...       ◷ none yet                                         │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone:

```
┌ RUNNING ──────┬ STARTING ──────┐
│ ▶ 8           │ ◔ 1            │
├ QUEUED ───────┼ NO RUNNER FITS ┤
│ ◷ 11          │ ✕ 5            │
└───────────────┴────────────────┘
┌ (Where the jobs are|The pool..)┐
│ (Board|Tree|Table)   (‖ Pause) │
│ (the part's phone form)        │
└────────────────────────────────┘
┌ MACHINES 5 ────────────────────┐   the rack, as a panel
│ build-linux-01         ▶ Busy  │
│ ■ ■ ■ ■ □ □   ▣ #1 ▣ #2 ▣ #3   │
└────────────────────────────────┘
┌ QUEUE PLAN 11 ━━━━━━━━━━━━━━━━━┐
│ 1 e2e (chromium)               │
│   octo/app #28400              │
│   waits for a free slot        │
│   Starts about 14:36           │
│   ▣ build-linux-01 #1          │
│────────────────────────────────│
│ 2 terraform plan ◷ Needs you   │
└────────────────────────────────┘
▸ RUNNING 9
┌ ROUTING LABELS IN USE 5 ───────┐
```

On a phone the rack panel is the Machines section, so the folded Machines panel is not drawn.

### 3.5 jobs (Pool > Jobs)

What leads: the table, waiting first. A table screen, no board, no rack; the tag still links each row to its machine.

1. Tool line: the state filters (`jobsList.stateChips`) as text toggles with counts; the Jobs or Runs two-part switch; the search field.
2. Filter line: the text button `jobsList.filters.toggle` with `▸` or `▾` and the summary in `text-2`. Open: the six selects in one row (three by two at 768; one column on a phone). Closed by default.
3. **Jobs** panel: `countText` at the right of the head; the table with the four columns and a narrow last column.
   - Job: name weight 600 (a link to the run screen with `?run=`); repository and run in `text-2` mono.
   - Status: glyph and word in the state colour.
   - Machine: the tag when the job has a machine and a place or slot; else the machine name; else `—`.
   - Start: mono text.
   - Last column: `Why` as a text button when the row has `why`; it opens the sentence as a second line of the row (`aria-expanded`).
   - A 3 px left edge in the state colour on waiting and failed rows only.
4. Under the panel: the footer in `text-3` and the text button `jobsList.export`.

Desktop:

```
All 48   Queue 11   Running 9   Done 28        (Jobs|Runs)      [/ Search, or repo: state: runner: ...  ]
▸ Filters   State: All · Last 90 days · Group: none
┌ JOBS 48 ───────────────────────────────────────────────────────── One row per job   ❯ crsp job list ─┐
│ Waiting jobs first, then running, then the latest finished.                                          │
│ JOB                                   STATUS        MACHINE                 START                    │
│▌e2e (chromium)   octo/app #28400      ◷ waiting     ▣ build-linux-01 #1     Starts about 14:36  Why  │
│▌terraform plan   octo/infra #28407    ◷ waiting     —                       Does not start by   Why  │
│▌  No runner has the label pool-infra. Check the repository's runs-on variable.       itself          │
│ typecheck        octo/app #28477      ◔ starting    ▣ build-linux-01 ■1     not known                │
│ unit (node 24)   octo/app #28484      ● running     ▣ build-linux-01 ■2     since 14:29              │
│ unit (node 24)   octo/app #28540      ✓ success     build-linux-01          finished 14:15           │
│▌integration      octo/api #28673      ✕ failure     build-linux-02          finished 12:24           │
└──────────────────────────────────────────────────────────────────────────────────────────────────────┘
Showing 28 of 28 finished jobs in the last 90 days. ...                                     Export CSV
```

Phone:

```
All 48  Queue 11  Running 9
Done 28              (Jobs|Runs)
[/ Search, or repo: state: ...  ]
▸ Filters  State: All · Last 90..
┌ JOBS 48 ───────────────────────┐
│▌e2e (chromium)     ◷ waiting   │
│▌octo/app #28400                │
│▌▣ build-linux-01 #1            │
│▌Starts about 14:36       Why   │
│────────────────────────────────│
│ unit (node 24)     ● running   │
│ octo/app #28484                │
│ ▣ build-linux-01 ■2            │
│ since 14:29                    │
└────────────────────────────────┘
```

### 3.6 repositories (Setup > Pool setup)

A Setup screen. What leads: the repositories as a board of three columns, by where they stand. This is the same reading habit as the Step board (a thing sits in the column of its state), used for a setting: no job is shown.

1. **Counter bar:** the four tiles of `repoSetup.tiles` as four counters (value, then the note lines in `text-2`).
2. **Note:** one line in a panel with the `note` tint: `●`, the sentence, the text button `note.action`.
3. **Three columns** (4 | 4 | 4), fixed order left to right: **Needs you** (alert panel in `waiting`; when empty a panel with `✓` and `ui.empty.needsYou`) | **Using the pool** | **Not using the pool**. Each holds tick rows; the header button of a group (`group.action.label`, plain) is at the right of its head, disabled with its `locked` sentence as the description until a row of it is ticked.
4. **GitHub App | Switch to crsp runners** (6 | 6): a list of facts; text and a plain button.
5. **Selection bar:** takes the place of the command line on this page: `actionBar.selected`, `actionBar.add` (plain), `actionBar.primary` (primary; disabled with `actionBar.locked` until a row is ticked).

A tick row: a square checkbox (16 px, radius 2; ticked: `accent` fill, `on-accent` tick), the name in mono, `aside` at the right in `waiting` with `◷`. A locked row: disabled checkbox, the sentence under the name in `text-3`.

Desktop:

```
┌ MACHINES ─────────────┬ RUNNERS ──────────────┬ GITHUB APP ───────────┬ REPOSITORIES ───────────┐
│ ◷ 4 online            │ ✓ 13 ready            │ ◷ Installed           │ ◷ 5 of 7 use the pool   │
│   1 offline           │   4 idle, 9 busy      │   1 repository ...    │   2 needs you           │
└───────────────────────┴───────────────────────┴───────────────────────┴─────────────────────────┘
┌ ● 1 public repository is not listed: the pool serves private repositories only.  Open the setting ┐
┌ NEEDS YOU 2 ━━━━━━━━━━━━━━━━━━━┐┌ USING THE POOL 3 ── ( Turn off ) ┐┌ NOT USING THE POOL 2 ( Turn on )┐
│ ☐ octo/infra                   ││ ☐ octo/app                      ││ ☐ octo/docs                     │
│        ◷ missing variable      ││ ☐ octo/api                      ││ ☒ octo/site                     │
│ ☐ octo/data                    ││ ☐ octo/mobile                   ││      ◷ left the installation    │
│        ◷ wrong variable        ││                                 ││   You need admin rights on ...  │
└────────────────────────────────┘└─────────────────────────────────┘└─────────────────────────────────┘
┌ GITHUB APP ─────────────────────────────────────┐┌ SWITCH TO CRSP RUNNERS ─────────────────────────┐
│ App       installed       Owners  octo          ││ crsp opens one pull request on each ...         │
│ Webhooks  1 repository missed a delivery        ││ ( Switch all to crsp runners )                  │
└─────────────────────────────────────────────────┘└─────────────────────────────────────────────────┘
0 selected                                                            ( Add a repository )  [ Repair ]
```

Phone: the three columns stack in the same order.

```
┌ MACHINES ─────┬ RUNNERS ───────┐
│ ◷ 4 online    │ ✓ 13 ready     │
├ GITHUB APP ───┼ REPOSITORIES ──┤
│ ◷ Installed   │ ◷ 5 of 7 ...   │
└───────────────┴────────────────┘
┌ ● 1 public repository is not ..┐
│   Open the setting             │
┌ NEEDS YOU 2 ━━━━━━━━━━━━━━━━━━━┐
│ ☐ octo/infra                   │
│   ◷ missing variable           │
└────────────────────────────────┘
┌ USING THE POOL 3 ──────────────┐
│ [ Turn off                   ] │
│ ☐ octo/app                     │
└────────────────────────────────┘
┌ NOT USING THE POOL 2 ──────────┐
┌ GITHUB APP ────────────────────┐
┌ SWITCH TO CRSP RUNNERS ────────┐
0 selected
[ Add a repository ] [ Repair    ]
```

### 3.7 suggestions (Analytics > Suggestions)

What leads: the ranked table; the first row is the one to act on.

1. Tool line: the project filters as text toggles; the views switch (`suggestions.views`) as a three-part segmented control; at the right the primary button `suggestions.primary`.
2. **Suggestions, best first** panel (count, hint): the table with the five columns.
   - `#`: the rank in mono; rank 1 in `accent` weight 600.
   - Change: the title weight 600; under it `fixLabel` and the fix in `text-2`.
   - `Sure?`: glyph and word: `✓` sure (`ok`), `≈` likely (`note`), `?` a guess (`text-2`).
   - `Saves a week`: the words in mono, right aligned, and a bar (4 px tall) scaled to the largest `minutes`, fill `ok`.
   - Who decides: text.
   - Row 1 has `bg-2` fill and a 3 px `accent` left edge: it is the row the primary button acts on.

Empty: the panel holds `✓` and `suggestions.empty`.

Desktop:

```
Analytics › Suggestions   Changes that would make the pool faster. Ranked by the time they save.
All   octo/app   octo/api   octo/data             (Do next|Tests|Guardrails)   [ Review the first change ]
┌ SUGGESTIONS, BEST FIRST 5 ────────────────────────────────────────────────────────────────────────┐
│ About how many minutes a week each change saves. An estimate.                                     │
│ #  CHANGE                                                  SURE?      SAVES A WEEK    WHO DECIDES │
│▌1  Jobs wait a median of 4 min for a slot on the linux     ✓ sure    about 190 min    your yes    │
│▌   pool (octo/app)                                                   ▮▮▮▮▮▮▮▮                     │
│▌   Fix: Add 1 job slot to build-linux-01. The p95 ...                                             │
│ 2  Jobs in ci.yml have no timeout (octo/api)               ✓ sure     about 45 min    your yes    │
│    Fix: Give each job a timeout-minutes so a stuck ...               ▮▮▯▯▯▯▯▯                     │
│ 3  octo/app waited for its parallel limit while ...        ≈ likely   about 30 min    you, in the │
│    Fix: Raise the parallel jobs limit of octo/app ...                ▮▯▯▯▯▯▯▯         repository  │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone:

```
All  octo/app  octo/api  octo/data
(Do next|Tests|Guardrails)
┌ SUGGESTIONS, BEST FIRST 5 ─────┐
│▌1 Jobs wait a median of 4 min  │
│▌  for a slot on the linux ...  │
│▌  Fix: Add 1 job slot to ...   │
│▌  ✓ sure      about 190 min    │
│▌  your yes                     │
│────────────────────────────────│
│ 2 Jobs in ci.yml have no ...   │
│   ✓ sure       about 45 min    │
└────────────────────────────────┘
[ Review the first change        ]
```

### 3.8 add-machine (Setup > Machines > Add a machine)

A wizard on its own page, drawn as a **board of five step columns**: the same habit as the Step board, where the thing (here, the new machine) sits in the column it has reached. A Setup screen: no live jobs, no rack. The trail is in the status bar; `ui.actions.back` as a text link with `‹` at the right of the tool line.

1. **Step heads:** the five steps of `wizard.steps` as five equal column heads in one bar, 40 px high: number, name. Done: `✓` in `ok`, name in `text-2`, a link back. Current: `bg-2` fill, a 3 px `accent` bar on top, name in `text` weight 600, `aria-current="step"`. Later: `text-3`, not focusable, `aria-disabled="true"`. Failed: `✕` in `problem` and a 3 px `problem` bar on top.
2. **Step card:** one panel under the heads. At ≥ 1024 px it is 3 columns of the five wide (60%) and stands **under its own column**, shifted so the current head is above it (step 1: left edge; step 3: centred; step 5: right edge); under 1024 px it is full width. An alert panel in `problem` when failed. Inside: the step's line in `text-2`; the state's line (16 px); the body.
3. **Buttons** at the foot of the card, right aligned: `Back` (plain; absent on step 1; disabled while work runs), `Stop` (plain, only when `state.stop`), the primary button with `state.primary`.

States:

- **first-run:** step 1; body: the three systems as radio rows; `Next` disabled until one is chosen. Step 2: the three methods as radio rows. Step 3: the command box, the code line, `ui.wizardWords.nothingChanged`.
- **running:** step 4; body: the progress list (`✓` done; the active row `◔` with a slow blink; `○` later) and the command box. `Stop` shows. The primary button reads `state.primary`, is disabled, `aria-busy="true"`, with `◔` before its words.
- **done:** step 5; the result line at 18 px with `✓` in `ok`; all progress rows done; primary `Open Machines` goes to the machines screen. A reload shows the same.
- **failed:** step 4 in `problem`; the line starts with `✕`; primary `Try again` goes to step 3; `Back` enabled.

Command box: `bg-0`, 1 px `border`, radius 2, mono 13 px, `❯` in `accent`, wraps anywhere; `Copy` as a plain button at its right top. The one-time code is shown as the data has it.

Desktop, running:

```
Machines › Add a machine                                                                      ‹ Back
┌ ✓ 1 System ────────┬ ✓ 2 How to join ───┬ ✓ 3 Review ────────┬━ 4 Joining the ━━━━┬ 5 Done ──────────┐
│                    │                    │                    │   machine          │                  │
└────────────────────┴────────────────────┴────────────────────┴────────────────────┴──────────────────┘
                              ┌ JOINING THE MACHINE ─────────────────────────────────────────────┐
                              │ Waiting for the agent to reach the controller.                   │
                              │ Waiting for the agent. Run the command on the machine; this page │
                              │ goes on by itself.                                               │
                              │   ✓ Waiting for the agent                                        │
                              │   ◔ Agent connected                                              │
                              │   ○ Machine ready                                                │
                              │ ┌──────────────────────────────────────────────────── ( Copy ) ┐ │
                              │ │ ❯ curl -fsSL https://controller.example.test/join.sh | sh   │ │
                              │ │   -s -- --code <one-time code>                              │ │
                              │ └──────────────────────────────────────────────────────────────┘ │
                              │ The code works once and ends after 30 min.                       │
                              │                     ( Back )  ( Stop )  [ ◔ Joining the machine ]│
                              └──────────────────────────────────────────────────────────────────┘
```

The other states, card only:

```
first-run (under column 1)          done (under column 5)                 failed (under column 4)
┌ SYSTEM ──────────────────────┐    ┌ DONE ────────────────────────┐      ┌ JOINING THE MACHINE ━━━━━━━━━┐ problem
│ Choose the system of the     │    │ What really happened.        │      │ Waiting for the agent to ... │
│ machine.                     │    │ ✓ build-linux-04 joined the  │      │ ✕ No agent reached the       │
│ No machine has joined yet.   │    │   pool with 4 slots and 4    │      │   controller in 30 min. The  │
│ ○ Linux                      │    │   runners.                   │      │   code has ended. Make a ... │
│ ○ Windows                    │    │ ✓ Waiting for the agent      │      │ ✕ Waiting for the agent      │
│ ○ macOS                      │    │ ✓ Agent connected            │      │ ○ Agent connected            │
│                     [ Next ] │    │ ✓ Machine ready              │      │ ○ Machine ready              │
└──────────────────────────────┘    │            [ Open Machines ] │      │      ( Back )  [ Try again ] │
                                    └──────────────────────────────┘      └──────────────────────────────┘
```

Phone, running: the heads become one line of five numbered squares with the current name under it.

```
☰  Machines › Add a machine
[✓][✓][✓][4][5]            ‹ Back
4 / 5  Joining the machine
┌ JOINING THE MACHINE ───────────┐
│ Waiting for the agent. Run the │
│ command on the machine; ...    │
│ ✓ Waiting for the agent        │
│ ◔ Agent connected              │
│ ○ Machine ready                │
│ ┌────────────────── ( Copy ) ┐ │
│ │ ❯ curl -fsSL https://con.. │ │
│ └────────────────────────────┘ │
└────────────────────────────────┘
[ Stop                           ]
[ ◔ Joining the machine          ]  disabled
```

### 3.9 run (Pool > Jobs > a run)

A Pool screen. What leads: the board of this run, full page.

1. **Status line:** the board's own status line is shown in the route strip's place while nothing is selected (section 2.1); pass `bare` to the board so it is not drawn twice.
2. **Board | Machine rack:** `<StepBoard scope="run" subject={run from the address} bare>` in a panel with no padding, filling the window height. The rack at the right shows **only the machines this run touches** (those named by a job of the run), in the data's order; the others are summed in one last line in `text-3` (the count and `ui.sections.machines`).
3. The part's side pane opens over the rack at ≥ 1100 px; under that, its sheet.

Desktop:

```
Jobs › Run   Every job of one run, each in its step. Nothing to configure here.
Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting
┌ WHERE THE JOBS ARE       (Board|Tree|Table) (‖ Pause) ───────────────────┐ ┌ MACHINES 2 ────────────┐
│ QUEUED │ FINDING A │ WAITING FOR ROOM  │ STARTING   │ RUNNING   │FINISHED│ │ build-linux-01  ▶ Busy │
│ 0      │ RUNNER 0  │ 2                 │ 1          │ 2         │ 1      │ │ ■ ■ ■ ■ □ □            │
│────────┼───────────┼───────────────────┼────────────┼───────────┼────────│ │ 1 2 3 4 5 6            │
│        │           │┌─────────────────┐│┌──────────┐│┌─────────┐│┌──────┐│ │ ▣ #1  ▣ #2             │
│        │           ││◷ e2e (chromium) │││◔ type-   │││● unit   │││○ bui-││ │────────────────────────│
│        │           ││▣ build-linux-01 │││  check   │││ (node   │││  ld  ││ │ build-linux-02  ▶ Busy │
│        │           ││  #1             │││▣ build-  │││  24)    │││cance-││ │ ■ ■ ■ □                │
│        │           │└─────────────────┘││ linux-01 │││▣ ... ■2 │││ lled ││ │                        │
│        │           │┌─────────────────┐││  ■1      ││└─────────┘│└──────┘│ │ 3 more Machines        │
│        │           ││◷ e2e (firefox)  ││└──────────┘│┌─────────┐│        │ └────────────────────────┘
│        │           ││▣ build-linux-01 ││            ││● build  ││        │
│        │           ││  #2             ││            ││▣ ... ■3 ││        │
│        │           │└─────────────────┘│            │└─────────┘│        │
└──────────────────────────────────────────────────────────────────────────┘
```

Phone:

```
☰  Jobs › Run
Run 4120 on octo/app: 1 of 6 jobs
finished, 3 running, 2 waiting
┌ WHERE THE JOBS ARE ────────────┐
│ (Board|Tree|Table)   (‖ Pause) │
│ WAITING FOR ROOM 2             │
│ ┌────────────────────────────┐ │
│ │ ◷ e2e (chromium)           │ │
│ │ ▣ build-linux-01 #1        │ │
│ └────────────────────────────┘ │
│ STARTING 1 ...                 │
└────────────────────────────────┘
┌ MACHINES 2 ────────────────────┐
│ build-linux-01         ▶ Busy  │
│ ■ ■ ■ ■ □ □      ▣ #1 ▣ #2     │
└────────────────────────────────┘
```

### 3.10 runner (Pool > Machines > a machine > a runner)

A Pool screen. This is where the **machine scope** of the Step board lives: the prototype has no live machine page and the `machine` screen is a Setup screen (rule 1). What leads: the machine's board, with this runner's lane lit. The order is the reverse of the other two sheets on purpose: in a board layout the wide board comes first and the single lane is its detail.

In one `<PartsLive>`:

1. **Machine board** panel (12, no rack beside it: the lanes **are** this machine's runners, so a rack would show the machine twice): `<StepBoard scope="machine" subject={the runner's machine} id="gates-machine">` with its title and status line shown. One lane per runner in a fixed order. The lane of this runner: `bg-2` fill and a 3 px `accent` left edge, `aria-current="true"`. A lane heading links to that runner. The lane `ui.steps.lane.unassigned` is last.
2. **Runner board** panel (12): `<StepBoard scope="runner" subject={runner from the address} id="gates-runner">`, title and status line shown: the one lane, with full cards.

Desktop:

```
Machines › Runner   The jobs of one runner, each in its step. Nothing to configure here.
┌ WHERE THE JOBS ARE       (Board|Tree|Table) (‖ Pause) ────────────────────────────────────────────┐
│ build-linux-01: 4 running, 3 waiting, 12 finished                                                 │
│                    │ QUEUED │ FINDING │ WAITING FOR ROOM │ STARTING    │ RUNNING         │FINISHED│
│                    │ 0      │ 0       │ 3                │ 1           │ 3               │ 12     │
│ build-linux-01-1   │        │         │                  │ ◔ typecheck │                 │ ✓ 3    │
│▌build-linux-01-2   │        │         │                  │             │ ● unit (node 24)│ ✓ 3    │
│ build-linux-01-3   │        │         │                  │             │ ● build         │ ✓ 2    │
│ build-linux-01-5   │        │         │                  │             │                 │ ✓ 4    │
│ Not on a runner yet│        │         │ ◷ e2e (chromium) │             │                 │        │
│                    │        │         │ ◷ lint  ◷ deploy │             │                 │        │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
┌ WHERE THE JOBS ARE ───────────────────────────────────────────────────────────────────────────────┐
│ build-linux-01-2: 1 running, 0 waiting, 3 finished                                                │
│ QUEUED 0 │ FINDING 0 │ WAITING FOR ROOM 0 │ STARTING 0 │ RUNNING 1           │ FINISHED 3         │
│          │           │                    │            │┌───────────────────┐│┌────────────────┐  │
│          │           │                    │            ││● unit (node 24)   │││✓ lint          │  │
│          │           │                    │            ││running 2 min 42 s │││succeeded ...   │  │
│          │           │                    │            │└───────────────────┘│└────────────────┘  │
└───────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone:

```
☰  Machines › Runner
┌ WHERE THE JOBS ARE ────────────┐
│ build-linux-01: 4 running, ... │
│ ▸ build-linux-01-1     ◔ 1     │
│ ▾▌build-linux-01-2     ● 1     │
│ ▸ build-linux-01-3     ● 1     │
│ ▸ Not on a runner yet  ◷ 3     │
└────────────────────────────────┘
┌ WHERE THE JOBS ARE ────────────┐
│ build-linux-01-2: 1 running,   │
│ 0 waiting, 3 finished          │
│ RUNNING 1                      │
│ ● unit (node 24)               │
│ running 2 min 42 s on ...      │
│ FINISHED 3   ✓ ✓ ✓             │
└────────────────────────────────┘
```

### 3.11 ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

A board of settings: five panels, each choice a cell in a fixed grid. No primary button: a choice applies and is saved at once. The mark of the choice in force is `●` with `ux.current` in `accent` and a 2 px `accent` edge on its cell; never colour alone.

1. **Layout** panel (title `ux.layout.title`, help as the hint): a table-like list, one row per layout, 56 px high (a block on a phone): a small **preview** (96 by 54 px, radius 2, fill `bg-0`, 1 px `divider`; plain boxes in the theme's variables, no text), the name (weight 600), the description (`text-2`, one line, cut with an ellipsis; two lines on a phone), and at the right `● Current` for the row in force and nothing for the others: the whole row is the button (`aria-pressed`). Gate Board's own preview: a narrow dark rail at the left, six thin columns, a block column at the right. The other eight: one plain mark each from their descriptions. Choosing a row switches the layout and stays on this page.
2. **Theme** panel (title `ux.theme.title`, help): **a matrix**. Rows: `Gate Board (Default)` (layout name and `ui.review.themeDefaultSuffix`) first, then the twelve of `THEMES` in order. Columns: the theme name | `ux.sides.dark` | `ux.sides.light`. Each side cell is a button holding a **swatch strip**: six squares 16 px, no gaps, in that side's colours in this fixed order: `bg-0`, `bg-2`, `text`, `accent`, `ok`, `problem`; edged with that side's `border`. The cell in force: the 2 px `accent` edge and `● Current` under the strip. Choosing a cell sets theme and mode at once. Column heads are real `th`; each button's `aria-label` is the theme name and the side word.
3. **Graphs | Text size | Mode** (4 | 4 | 4; stacked on a phone), three panels:
   - Graphs: a two-part segmented control from `ux.graphs.choices`, and a sample bar in the chosen style.
   - Text size: `−`, the percent in mono, `+` (steps of 10, 80 to 150), and the product name as a sample at that size.
   - Mode: a three-part segmented control from `ux.mode.choices`.

Segmented control: square, 32 px high (44 on a phone), 1 px `border`; the chosen part `bg-2` fill, `text` weight 600, and `✓` before its word.

Desktop:

```
Settings › UX
┌ LAYOUT ────────────────────────────────────────────────────────────────────────────────────────────┐
│ How the console is arranged. The choice is saved at once.                                          │
│ ┌────┐ Classic          The current layout of the console, made cleaner ...                        │
│ └────┘                                                                                             │
│ ┌────┐ Bulletin         A dial-up board: ...                                                       │
│ ... six more                                                                                       │
│┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓│
│┃┌▌┆┆┆▐┐ Gate Board      Every job stands in the step that holds it ...               ● Current   ┃│
│┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛│
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
┌ THEME ─────────────────────────────────────────────────────────────────────────────────────────────┐
│ The colours of the console. The choice is saved at once.                                           │
│ THEME                    DARK                        LIGHT                                         │
│ Gate Board (Default)     ┏━━━━━━━━━━━━┓              ┌────────────┐                                │
│                          ┃ ■■■■■■     ┃ ● Current    │ ■■■■■■     │                                │
│                          ┗━━━━━━━━━━━━┛              └────────────┘                                │
│ Phosphor                 │ ■■■■■■     │              │ ■■■■■■     │                                │
│ Tokyo Night              │ ■■■■■■     │              │ ■■■■■■     │                                │
│ ... ten more                                                                                       │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
┌ GRAPHS ───────────────────────┐┌ TEXT SIZE ────────────────────┐┌ MODE ───────────────────────────┐
│ How charts are drawn ...      ││ How big the text is ...       ││ System follows your device ...  │
│ [✓ Blocks│ Dots ]  ▮▮▮▮▮▯▯▯   ││ [ − ] 100% [ + ]  CI Runners..││ [✓ System│ Dark │ Light ]       │
└───────────────────────────────┘└───────────────────────────────┘└─────────────────────────────────┘
```

Phone:

```
☰  Settings › UX
┌ LAYOUT ────────────────────────┐
│ ┌────┐ Classic                 │
│ └────┘ The current layout of   │
│        the console, made ...   │
│ ... seven more                 │
│┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓│
│┃┌────┐ Gate Board  ● Current  ┃│
│┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛│
└────────────────────────────────┘
┌ THEME ─────────────────────────┐
│ THEME         DARK     LIGHT   │
│ Gate Board  ┏━━━━━━┓ ┌──────┐  │
│ (Default)   ┃■■■■■■┃ │■■■■■■│  │
│             ● Current          │
│ Phosphor    │■■■■■■│ │■■■■■■│  │
└────────────────────────────────┘
┌ GRAPHS ────────────────────────┐
┌ TEXT SIZE ─────────────────────┐
┌ MODE ──────────────────────────┐
```

On a phone the swatch squares are 12 px and each cell is 44 px high. The theme named Phosphor is a row of the Theme matrix; the layout named Phosphor is a row of the Layout list; the two panels have different shapes (rows with previews; a matrix of strips), so they are not mistaken.

## 5. Type

Two voices, both from the system, no font to load:

- **Interface voice** (navigation, titles, heads, prose, buttons): `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- **Data voice** (everything the pool reports: names of jobs, machines, runners, repositories and labels; numbers, times, tags, commands, counters): `ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, monospace`, with `font-variant-numeric: tabular-nums` and no ligatures.

The split is the terminal feeling of this layout: what the machine says is mono, what the console says is not. The shared parts keep their own type; the layout sets only their font family to the data voice.

| Step    | Size | Weight | Line height | Used for                                                |
| ------- | ---- | ------ | ----------- | ------------------------------------------------------- |
| micro   | 10   | 400    | 12          | slot numbers under cells                                |
| label   | 12   | 600    | 16          | panel titles, column heads, counter labels (upper case) |
| small   | 12   | 400    | 16          | tags, notes, footers, key hints                         |
| body    | 13   | 400    | 20          | tables, rows, navigation, buttons, prose                |
| lead    | 16   | 600    | 22          | the page title in the status bar, the wizard state line |
| result  | 18   | 600    | 24          | the wizard result                                       |
| counter | 22   | 600    | 28          | counter values                                          |

- **Weights:** 400 and 600.
- **Case:** panel titles, column heads and counter labels are upper case **by CSS** (`text-transform: uppercase; letter-spacing: 0.06em`), from the data's own words. Nothing else.
- **Body is 13 px** at text size 100%: the board is dense on purpose. On a phone body is 14 px. All sizes in `rem` so Text size scales them.
- **Links:** `accent`, underlined on hover and focus.
- Prose is at most 80 characters wide.

## 6. Space and shape

- **Spacing scale:** 2, 4, 8, 12, 16, 24, 32 px. Panel padding 16 (12 on a phone); between panels 16 (12 on a phone); board and table panels have no padding.
- **Grid:** 12 columns, 16 px gutter; 6 at 768; 1 under it. The page column is at most 1640 px.
- **Corners:** 4 on panels, the palette, buttons and inputs; 2 on tags, chips, cells, checkboxes, the command box. Nothing round. No pill.
- **Edges:** 1 px `divider` between things at rest; 1 px `border` on controls; 3 px bars in `accent` (current), `waiting` or `problem` (alert) on one side of a thing.
- **Surfaces:** page `bg-0`; rail, panels, command line `bg-1`; column heads, the current row, a lit card `bg-2`. Flat. No gradient, no shadow, no blur. The palette and a sheet sit on a scrim of `bg-0` at 70%.
- **Step columns** (in the part, styled by the layout through the theme variables and the part's hooks only): equal widths, a 1 px `divider` between them, sticky heads in `bg-2`; a column with no card keeps its width (a fixed column is the point).
- **Buttons:** 32 px high (44 on a phone), 12 px side padding, radius 4. Primary: flat `accent` fill, `on-accent` text weight 600. Plain: `bg-1`, 1 px `border`, `text`. Text button: `accent`. Danger: 1 px `problem` edge, `problem` text. Disabled: `bg-2`, `text-3`, with its reason as the description.
- **Inputs and selects:** 32 px high (44 on a phone), radius 4, `bg-0`, 1 px `border`.
- **Density:** high. At 1300 by 900 Overview shows the frame, the counter bar, Needs you and at least three lanes of the board with the rack.
- **Box-drawing characters:** only inside the shared parts. The wireframes use them to draw; the panels are CSS.

## 7. Decoration and terminal feeling

Allowed, and all of it carries meaning:

- the data voice in mono (section 5);
- the tag chip with `▣`;
- slot cells `■` `□` in the rack;
- the command line at the foot with `❯`, and `❯` before the command in a panel head;
- keycaps (1 px `border`, radius 2, 12 px mono) in the command line and on the Commands button;
- the 3 px bars for current and alert;
- thin 4 px bars for meters (with Graphs set to Dots: eight 4 px dots);
- the one elbow line (section 2.4).

Not allowed: any other line that joins two things; curves; arrows between cards; gradient, glow, shadow, scan lines, ASCII art; a colour that is the only sign of a match or a state; round shapes.

## 8. Motion

Motion here is the route: a card that moves is the connection being made.

| Event                       | What moves                                                                                                              | Duration                 | Reduced motion  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------ | --------------- |
| A job goes to the next step | the part moves its card along the lane to the new column; one card at a time, the next waits                            | the part's, under 600 ms | the part's swap |
| A job takes a slot          | after its card lands in Starting, the slot cell in the rack turns from `□` to `■` and its edge is `accent` for one beat | 200 ms, after the card   | swap, no beat   |
| A job leaves a slot         | the cell turns to `□`; the first ticket tag of that machine leaves the rack as its card moves                           | 200 ms                   | swap            |
| Selecting                   | the route strip's chips appear left to right; the rest dims; the elbow line draws from the card to the machine          | 120 ms, 160 ms, 240 ms   | all at once     |
| Clearing a selection        | all back at once                                                                                                        | 120 ms                   | at once         |
| Hover or focus on a tag     | its twin's edge turns `accent`                                                                                          | 80 ms                    | instant         |
| A counter changes           | the value swaps                                                                                                         | 0                        | the same        |
| Fold, unfold, `Why`         | height                                                                                                                  | 140 ms                   | swap            |
| Palette, sheets, save bar   | opacity                                                                                                                 | 120 ms                   | swap            |
| Wizard work runs            | `◔` in the active row and in the busy button blinks (opacity 1 to 0.4)                                                  | 1200 ms                  | steady          |
| Paused (the part's Pause)   | nothing moves; the rack freezes with the board                                                                          | n/a                      | n/a             |

No entrance animation. Nothing moves that is not a change of state.

## 9. States

A glyph, a word from the data, a colour role. In tables: glyph and word in the colour. On cards and chips: the tint as fill.

| State              | Glyph   | Word (field)                                                     | Colour role, tint       |
| ------------------ | ------- | ---------------------------------------------------------------- | ----------------------- |
| running            | `●`     | `ui.jobState.running`; machine `ui.machineState.busy` uses `▶`   | `note`, `note-bg`       |
| starting           | `◔`     | `ui.jobState.starting`                                           | `info`, `bg-2`          |
| waiting            | `◷`     | `ui.jobState.queued`; reserved `◆` `ui.jobState.reserved`        | `waiting`, `waiting-bg` |
| needs you          | `◷`     | `ui.shell.needsYou`                                              | `waiting`, `waiting-bg` |
| problem            | `✕`     | `ui.jobState.failed`, `timed_out`, `lost`; `ui.severity.problem` | `problem`, `problem-bg` |
| done               | `✓`     | `ui.jobState.succeeded`; machine `ui.machineState.online`        | `ok`, `ok-bg`           |
| cancelled, off     | `○`     | `ui.jobState.cancelled`; `ui.poolOff`                            | `text-2`, `bg-2`        |
| offline            | `○`     | `ui.machineState.offline`; its rack block at 60% opacity         | `text-3`                |
| not taking jobs    | `◷`     | `ui.machineState.drained`                                        | `waiting`, `waiting-bg` |
| slot held, free    | `■` `□` | the tag as the label                                             | `note`; `text-3`        |
| selected, on route | edge    | `aria-current` or `aria-selected`; the route strip in words      | `accent` edge, `bg-2`   |
| paused             | `‖`     | `ui.graph.live.paused` (the part draws it)                       | `waiting`               |
| empty              | `✓`     | the section's `empty` sentence                                   | `text-2`                |
| loading            | `◔`     | `ui.busy.loading`, one line where the content will be            | `text-2`                |
| error              | `✕`     | the state's own sentence and `ui.actions.tryAgain`               | `problem`, alert panel  |

Tone to role for counters: `ok` to `ok`, `info` to `note`, `warn` to `waiting`, `problem` to `problem`, `off` to `text-2`, `time` to `info`, `money` to `ok`.

## 10. Default theme: Gate Board (Default)

Steel surfaces and one signal blue. Its own palette, not a known terminal theme. File: `src/layouts/gates/theme.ts`.

| Variable         | Dark      | Light     |
| ---------------- | --------- | --------- |
| `--t-bg-0`       | `#0a0f14` | `#eef2f5` |
| `--t-bg-1`       | `#111920` | `#ffffff` |
| `--t-bg-2`       | `#1c2935` | `#d9e3ec` |
| `--t-text`       | `#e8eef2` | `#101a23` |
| `--t-text-2`     | `#a9b8c4` | `#44576a` |
| `--t-text-3`     | `#8c9dab` | `#566878` |
| `--t-border`     | `#5f7689` | `#5f7385` |
| `--t-divider`    | `#24313d` | `#cbd5de` |
| `--t-accent`     | `#6cb6ff` | `#0b5cad` |
| `--t-on-accent`  | `#06121e` | `#ffffff` |
| `--t-ok`         | `#5fd38a` | `#17693a` |
| `--t-ok-bg`      | `#13291e` | `#dcebe1` |
| `--t-waiting`    | `#f0c24a` | `#7a5200` |
| `--t-waiting-bg` | `#2c2613` | `#f0e8d6` |
| `--t-problem`    | `#ff7b72` | `#b3261e` |
| `--t-problem-bg` | `#301a19` | `#f5dfdc` |
| `--t-note`       | `#7fd4e8` | `#0b6577` |
| `--t-note-bg`    | `#13272e` | `#d9eaee` |
| `--t-info`       | `#c4a5ff` | `#5b3cc4` |
| `--t-focus`      | `#6cb6ff` | `#0b5cad` |

Contrast (WCAG 2 ratio, computed; text needs 4.5, control edges and the focus ring need 3):

| Pair                  | Dark | Light |
| --------------------- | ---- | ----- |
| text on bg-0          | 16.4 | 15.6  |
| text on bg-1          | 15.2 | 17.6  |
| text on bg-2          | 12.7 | 13.5  |
| text-2 on bg-0        | 9.5  | 6.6   |
| text-2 on bg-1        | 8.7  | 7.5   |
| text-2 on bg-2        | 7.3  | 5.7   |
| text-3 on bg-0        | 6.9  | 5.1   |
| text-3 on bg-1        | 6.4  | 5.8   |
| accent on bg-0        | 9.0  | 5.9   |
| accent on bg-1        | 8.3  | 6.7   |
| on-accent on accent   | 8.8  | 6.7   |
| ok on bg-0            | 10.2 | 6.0   |
| ok on bg-1            | 9.4  | 6.7   |
| ok on ok-bg           | 8.2  | 5.5   |
| waiting on bg-0       | 11.5 | 6.1   |
| waiting on bg-1       | 10.6 | 6.9   |
| waiting on waiting-bg | 9.0  | 5.7   |
| problem on bg-0       | 7.6  | 5.8   |
| problem on bg-1       | 7.0  | 6.5   |
| problem on problem-bg | 6.5  | 5.1   |
| note on bg-0          | 11.4 | 5.9   |
| note on bg-1          | 10.5 | 6.7   |
| note on note-bg       | 9.2  | 5.4   |
| info on bg-0          | 9.3  | 6.5   |
| info on bg-1          | 8.6  | 7.3   |
| info on bg-2          | 7.2  | 5.6   |
| accent on bg-2        | 6.9  | 5.1   |
| border on bg-0        | 4.1  | 4.4   |
| border on bg-1        | 3.8  | 4.9   |
| focus on bg-0         | 9.0  | 5.9   |
| focus on bg-1         | 8.3  | 6.7   |
| text on ok-bg         | 13.2 | 14.2  |
| text on waiting-bg    | 12.9 | 14.4  |
| text on problem-bg    | 13.9 | 13.8  |
| text on note-bg       | 13.2 | 14.2  |

Derived, never literal: the scrim `color-mix(in srgb, var(--t-bg-0) 70%, transparent)`; the dimming of cards off the route is `opacity: 0.45` on the card (check by eye that dimmed text is still readable as "there", and never the only place a fact is shown); hover on a row `color-mix(in srgb, var(--t-bg-2) 60%, var(--t-bg-1))`. Everything else is a theme variable as it is.

## 11. What the coding agent must check by eye

1. Count the lines that join two things on every screen: zero while nothing is selected; at most one (the elbow) while something is. It turns only at right angles and never passes over a card. Under 1300 px there is none.
2. Select a waiting job: its card, its tag in the rack and its machine block light; the rest dims; the route strip reads in order and each chip takes you to its card. Escape clears it. Do the same from a slot cell and from a ticket tag in the rack.
3. The tag on a job card and its twin in the rack are the same characters and the same shape. Hover one: the other answers.
4. The rack: machines in the same order after every live update and after a machine goes offline. A slot cell shows no job name.
5. Step columns keep equal widths when a column is empty; the heads stay in view while lanes scroll.
6. Movement: start the demo's live updates and watch one job go from Waiting for room to Starting to Running: one card at a time, each under 600 ms, the slot cell fills after the card lands. With reduced motion: swaps, no slide, no blink.
7. Setup screens (Machines, the machine page, Pool setup, the wizard) show no board of jobs, no rack, no slot cell, no ticket. Pool screens show no setting control.
8. Nothing twice: Overview has no Machines section beside the rack; Pool > Overview folds Machines and Running; with the Pool tree shown, the rack and the layout's route strip are gone; the run status line is drawn once; the runner screen has no rack.
9. The navigation rail: seven areas and the current area's sub-pages fit at 1024 by 768 without scrolling; inert items cannot be focused; at 768 it becomes the two lines of text tabs; on a phone the `☰` sheet.
10. Phone, 360 and 393 px: no sideways page scroll; the route strip wraps to at most three lines; every button, cell and tag that can be pressed is at least 40 px high (the rack's cells and tags grow to 40 px on a phone); the primary bar and the command line never cover the last row.
11. The wizard in first-run, running, done, failed, and done after a reload: the step card stands under its own column head at ≥ 1024 px; later heads cannot be pressed; Stop only while running; the busy button is disabled and says so; done shows the result.
12. Two voices: every job, machine, runner, repository, label, number, time and command is mono; every menu item, title, sentence and button is the system face. No third face.
13. Light mode and two other themes (one dark, one light): the 3 px bars, the lit route, the tags and the slot cells are still clear; the primary button label passes 4.5 to 1.
14. Settings > UX: the Theme matrix has real column heads; each choice applies at once; `● Current` and the 2 px edge move with it.
15. Ask of the parts owner before coding, not after: the Step board must tell the layout which item is selected (and accept a selection from outside), and must mark the machine-and-place span of a card so it can be styled as the tag. If the part cannot yet, report it; do not rebuild the board inside the layout.
