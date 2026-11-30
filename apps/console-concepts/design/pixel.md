# Pixel (design sheet, LOOK79)

Design: Fable 5.2 · Code: Sonnet 5.5. The coding agent builds what this sheet says. Where it is silent, pick the plainest option. Every word on screen comes from `src/data.ts` and `src/pages.ts`; the wireframes below use those words. Sprites, glyphs and numbers are not words.

## 1. Name, slug, one line

- **Name:** Pixel. **Slug:** `pixel`.
- **One line:** the pool is a small yard built of tiles. Each machine is a row of bays, each runner is a visor-bot standing in its bay, and the pose of the bot says its state before you read a word.
- **What the person feels:** play. The console looks like a cartridge screen from the 8-bit years, with chunky type and hard shadows, and it still reads as a tool: tables stay tables, words stay words, numbers are large.
- **Unmistakable at a glance:** page titles and big numbers are drawn in a 5 by 7 pixel face; every panel has stepped corners and a hard offset shadow; a row of little bots stands in the yard. No other layout has a character.
- **On the owner's range:** fun 4 of 5, vintage 4 of 5. The vintage is the costume. Usability is today's: real tables, real links, 40 px targets, one primary action.
- **Never a copy:** the bot, the tiles and the face are drawn for this sheet (appendix A). No shape, palette or screen of any existing game or console is used. Do not add hearts, coins, mushrooms, ghosts, bricks, score jingles or any figure that recalls a known game. If a sprite you draw looks like one, redraw it.

**The seed, sharpened.** The seed said "tile sprites for machines and runners, a small character per state". The sheet makes the character the state system: one bot, twelve poses, used everywhere a state is shown (a table row, a tile, a wizard step, an empty screen). The pose never stands alone: the state word and a text glyph sit beside it (section 9).

## 2. The frame

Five fixed pieces, top to bottom: **HUD**, **area menu**, **sub-page row**, **page**, **foot** (command line, key hints, status line). The foot is part of the layout flow at the bottom of the window (`position: sticky; bottom: 0`) and the page area reserves its height, so it never covers content.

### Pieces

- **HUD (header), one row, 48 px.** Left: `crsp` in the Pixel face (scale 3), then `nav.header.product` in mono from 1024 px up. Then the pool status as lamps: one 16 px machine sprite per machine in `data.machines` order (`machine` for online, `machine-off` for offline), followed by `nav.header.status` ("4 of 5 machines online"). Then the live lamp: an 8 px square in `--t-ok` and `nav.header.live`. Then the needs-you chip: `◷ Needs you 2` (count of `data.needsYou`), a link to the first item. Right: the `Commands  Ctrl+K` button and the user button (`nav.header.login`, role in muted text).
- **Area menu, one row, 40 px.** The seven areas of `nav.areas` as plates: a rectangle with stepped corners, `--t-bg-1` fill, 2 px `--t-border` edge, hard shadow 4 px right and down in `--t-divider`. The current area is pressed in: moved 2 px right and down, no shadow, `--t-accent` fill, `--t-on-accent` text, `▸` before the label, `aria-current="page"`. An inert area (`href: null`) has a dither fill (section 7), `--t-text-3` text, `aria-disabled="true"`, no shadow. The number 1 to 7 sits before each label as a small keycap and is the shortcut.
- **Sub-page row, 32 px (40 px on touch).** `nav.sub` as text items. The current one has a 4 px `--t-accent` bar under it and bold text. Inert items as above without the dither (text only, `--t-text-3`). Absent when the area has no sub-pages.
- **Page head.** Breadcrumb (`nav.trail`) when not empty, as `Machines ▸ build-linux-02`. Title (`data.pages[screen].title`) in the Pixel face. Lead in mono, `--t-text-2`. The `cli` string of the page, when present, as a chip `> crsp machine list` with a `Copy` button.
- **Command line (foot, row 1, 44 px).** A full-width box with stepped corners: prompt `>`, a block caret, the placeholder `ui.shell.commandsSearch`. It is the command palette: focus (`/` or `Ctrl+K`) opens the list of `nav.commands` above the box, grouped by `hint` (area, command); typing filters; a node name (`machine build-linux-02`) jumps to it on the Pool tree. Empty result: `ui.shell.commandsEmpty`.
- **Key hints and status line (foot, row 2, 28 px).** Left: `nav.place.words` ("Pool > Jobs"). Middle: `nav.keys` as keycaps (`/` search, `Enter` open, `?` keys, `j / k` Move). Right: `ui.asOfLabel` and `data.asOf`, then the **ticker bot**: a 16 px `bot-idle` that plays the two work frames once (400 ms) each time the live clock delivers an event, and shows `bot-paused` with the word `PAUSED` while paused.

### How it changes with width

| Width            | HUD                                                                                                      | Area menu                                                   | Sub-page row                    | Foot                                                                                                      | Page                                                                                                  |
| ---------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 360 and 393 px   | Two rows: `crsp`, lamps and the count "4 of 5" (words in the accessible name); then needs-you, `>`, user | One button `Menu: <area>` (40 px); opens a full-screen list | Inside the Menu list, indented  | Command line becomes the `>` button in the HUD (full-screen palette). Status line only: place, ticker bot | One column, 12 px side margin                                                                         |
| 768 px           | One row; product name hidden                                                                             | Seven plates in one row, labels without the number keycaps  | One row, wraps to two if needed | Command line and status line; key hints hidden under `(pointer: coarse)`                                  | Two columns where the screen says so, 16 px margin                                                    |
| 1024 px          | One row with the product name                                                                            | Seven plates with number keycaps                            | One row                         | Full foot                                                                                                 | Two columns, 24 px margin                                                                             |
| 1300 px          | As 1024                                                                                                  | As 1024                                                     | One row                         | Full foot                                                                                                 | Twelve-column grid, 24 px gutters, measure 1252 px                                                    |
| 1600 and 1920 px | As 1024                                                                                                  | As 1024                                                     | One row                         | Full foot                                                                                                 | Grid grows to 1552 px at 1600 and 1792 px at 1920; never a narrow column in a wide window (section 6) |

Tap targets are at least 40 px high from 360 to 1024 px. The Menu list on a phone shows all seven areas and, indented under the current one, its sub-pages; inert items stay visible and inert.

### Wireframe, desktop (1300 px)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│ CRSP  CI Runners Shared Pool   ▣▣▣▣▢ 4 of 5 machines online  ■ live updates  ◷ Needs you 2        │
│                                                                    [Commands Ctrl+K] [demo-admin] │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ┏━━━━━━━━━━━━┓ ┌──────────┐ ┌─────────┐ ┌░░░░░░░░░░┐ ┌──────────────┐ ┌─────────────┐ ┌░░░░░░░┐  │
│ ┃▸1 Overview ┃ │ 2 Setup  │▄│ 3 Pool  │▄│ 4 Doctor │ │ 5 Analytics  │▄│ 6 Settings  │▄│ 7 Help│  │
│ ┗━━━━━━━━━━━━┛ └──────────┘▄└─────────┘▄└░░░░░░░░░░┘ └──────────────┘▄└─────────────┘▄└░░░░░░░┘  │
│   (pressed in)   ▀▀▀▀▀▀▀▀▀▀   ▀▀▀▀▀▀▀▀▀   (inert, dither)                                         │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│  OVERVIEW                                   <- Pixel face, scale 4                               │
│  The pool at a glance. Open a card for the detail.                                                │
│                                                                                                  │
│  ... the page, twelve columns ...                                                                │
│                                                                                                  │
├──────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ┌ > █ Search areas, items and commands                                                        ┐ │
│ └──────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ Overview        [/] search  [Enter] open  [?] keys  [j / k] Move      Data as of 2026-11-29 14:32 ☻│
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

`▣` stands for the `machine` sprite, `▢` for `machine-off`, `☻` for the ticker bot. `▄ ▀` show the hard shadow.

### Wireframe, phone (360 px)

```
┌────────────────────────────────────┐
│ CRSP  ▣▣▣▣▢ 4 of 5      ■          │
│ ◷ Needs you 2        [ > ] [demo…] │
├────────────────────────────────────┤
│ ┌────────────────────────────────┐ │
│ │ ≡ Menu: Overview               │▄│  40 px
│ └────────────────────────────────┘▄│
├────────────────────────────────────┤
│ OVERVIEW            <- scale 3     │
│ The pool at a glance. Open a card  │
│ for the detail.                    │
│                                    │
│ ... the page, one column ...       │
│                                    │
├────────────────────────────────────┤
│ Overview                         ☻ │  28 px
└────────────────────────────────────┘
```

The open Menu on a phone:

```
┌────────────────────────────────────┐
│ MENU                    [Close the │
│                              menu] │
│ ▸ 1 Overview                       │
│   2 Setup                          │
│   3 Pool                           │
│   4 Doctor       not in the        │
│                  prototype         │
│   5 Analytics                      │
│   6 Settings                       │
│   7 Help         not in the        │
│                  prototype         │
└────────────────────────────────────┘
```

Each row is 44 px. The sub-pages of the current area show indented under it. `Close the menu` is `ui.shell.menuClose`; the inert note is `ui.shell.notBuilt`.

## 3. Every screen

Shared rules for all screens:

- **Panel.** A section is a panel: stepped corners, `--t-bg-1`, 2 px `--t-border` edge, hard shadow in `--t-divider`. Its head is one line: title in the Pixel face (scale 2), the count as a pixel numeral, the `cli` chip at the right, and the section's one link or action. Only the panel that needs the user has a coloured edge (`--t-waiting` or `--t-problem`); all other panels share the neutral edge, so colour on an edge always means something.
- **State cell.** Wherever a state shows: a 16 px bot pose, a text glyph, the word (section 9).
- **Tables.** Real `table` with `th scope`. Head row in mono capitals, 12 px, on `--t-bg-2`. Rows 36 px (40 px on touch). On a phone a table restacks to one record per row: the name line, then label and value pairs. Never a sideways scroll.
- **Setup shows no live job.** On Setup screens a bay is drawn empty (`slot-free`) and counted; no bot stands in it, no job name shows.
- **Shared parts** are placed inside a panel with the title bar above. The sheet restyles the frame only (panel edge, head type, spacing). Their structure is untouched.

### 3.1 Overview (`overview`)

**Leads:** what needs the user, then the score row. **Order:**

1. **Needs you.** One panel with a `--t-waiting` edge. Left, a 32 px `bot-problem`. Each item of `data.needsYou` is a line with its `Open` button. When the list is empty the panel is one quiet line: `bot-done` and `ui.empty.needsYou`.
2. **Score row.** The four `overview.countTiles` (Running, Starting, Queued, No runner fits) and the two `overview.savingsTiles`. Each tile: label in mono capitals, value in the Pixel face (scale 4, scale 3 on a phone), its link under it. The tile's tone colours the numeral and a 4 px bar on its left edge. Six across from 1300 px, three across at 768 and 1024 px, two across on a phone.
3. **Machines** (`overview.machines`). The yard: one row per card, not a card grid. Each row: the 32 px machine sprite, the name (link), the state cell, CPU and memory as block meters with their numbers, then the bays of the machine as 24 px tiles in slot order: a bot in the pose of the job state for a held slot, `slot-free` for a free one, `machine-off` tint for an offline machine. A bay's accessible name is the slot and what holds it; no job name is printed here (the Step board below names the jobs). The row's link is `card.link`. Empty: `overview.machines.empty` with `bot-idle` and the `addLink`.
4. **Where the jobs are.** The Step board, scope `overview`, in a panel.
5. **Next to start** (`overview.nextToStart`): three rows, each a `crate` sprite with the place number in the Pixel face, the job, its state cell, the forecast; then the section link. From 1300 px this panel and **Best next change** sit side by side (7 and 5 columns).
6. **Best next change** (`overview.bestNext`): the sentence in 18 px bold, the saving in `--t-ok`, the link to Analytics.
7. **Routing labels** (`overview.routing`): each label a `tag` sprite and the label text, as chips; a label no runner carries is drawn in `--t-waiting` with `◷` and `ui.graph.looseLabel`.
8. **Jobs over time** (`overview.timeline`): one line per slot per machine and one waiting line, drawn as 8 px high pixel bars on a dither track; the legend, the scroll buttons and `Show as table` from the data.

Nothing is shown twice: machines appear once (the yard), running jobs once by name (the Step board).

Desktop (1300 px):

```
┌─◷ NEEDS YOU 2 ───────────────────────────────────────────────────────────────────────────────────┐
│ ☹  build-linux-03 is offline since 2026-11-28 22:14. Open it to bring it back.          [ Open ] │
│    octo/infra waits for a runner with the label pool-infra. Open the repository to ...  [ Open ] │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌RUNNING──────┐▄┌STARTING─────┐▄┌QUEUED───────┐▄┌NO RUNNER FITS┐▄┌MINUTES SAVED ┐▄┌MONEY SAVED──┐▄
│▌ 8          │ │▌ 1          │ │▌ 11         │ │▌ 5           │ │▌ 1 384 min   │ │▌ $11.07      │
│▌ Open the   │ │▌ Open the   │ │▌ Open the   │ │▌ Open the    │ │▌ Open the    │ │▌ estimate    │
│  running    │ │  jobs that  │ │  queue plan │ │  jobs that   │ │  savings     │ │  Open the    │
│  jobs       │ │  are start… │ │             │ │  no runner…  │ │  report      │ │  savings rep.│
└─────────────┘ └─────────────┘ └─────────────┘ └──────────────┘ └──────────────┘ └─────────────┘
┌─MACHINES 5 ──────────────────────────────────────────────────────────── > crsp machine list ─────┐
│ ▣ build-linux-01  ● Busy                    CPU ██████░░░░ 5 of 8    ☻☻☻☻▫▫                     │
│                                             Mem ██████░░░░ 14.9 of 24 GiB                        │
│ ▣ build-linux-02  ✗ Busy · over its load…   CPU █████████░ 5.5 of 6  ☻☻☻☻                       │
│ ▣ win-build-01    ✓ Taking jobs             CPU ███░░░░░░░ 2.1 of 6  ☻▫▫                        │
│ ▣ mac-mini-01     ◷ Not taking jobs         CPU ░░░░░░░░░░ not known ▫▫                         │
│ ▢ build-linux-03  ○ Offline                 CPU ░░░░░░░░░░ not known ▢▢▢▢                       │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─WHERE THE JOBS ARE ──────────────────────────────────────────────────── [Board] Tree  Table ─────┐
│  (Step board, scope overview: six step columns, one lane per repository, chips, status line)     │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─NEXT TO START 3 ───────────────────────────────────────┐▄┌─BEST NEXT CHANGE ─────────────────────┐▄
│ ▤1 e2e (chromium)  ◷ waits for a slot          14:36   │ │ Jobs wait a median of 4 min for a     │
│ ▤2 deploy check    ◷ reserved                  14:39   │ │ slot on the linux pool (octo/app)     │
│ ▤3 integration     ◷ machine load too high     14:41   │ │ Saves about 190 min a week (estimate).│
│ Open the queue plan                                     │ │ Open it in Analytics > Suggestions    │
└─────────────────────────────────────────────────────────┘ └───────────────────────────────────────┘
┌─ROUTING LABELS ──────────────────────────────────────────────────────────────────────────────────┐
│ ◆ pool-main   ◆ linux   ◆ macos   ◆ windows   ◷ pool-infra no runner carries it   ◷ gpu ...      │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─JOBS OVER TIME ──────────────────────────────────────────────────────── [◂] [▸] Show as table ───┐
│ build-linux-01  1 ▒▒████▒▒▒▒▒▒██████▒▒▒▒▒▒████████                                               │
│                 2 ▒▒▒▒██████▒▒▒▒▒▒▒▒████▒▒▒▒▒▒████                                               │
│ ...             waiting ▒▒▓▓▓▓▒▒▒▒▒▒▓▓▒▒▒▒▒▒▓▓▓▓▓▓                                               │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

`☻` is a bot in a bay, `▫` a free bay, `▤` a crate, `◆` the tag sprite, `☹` the `bot-problem` pose.

Phone (360 px):

```
┌◷ NEEDS YOU 2 ────────────────────┐
│ ☹ build-linux-03 is offline since │
│   2026-11-28 22:14. Open it to    │
│   bring it back.                  │
│   [ Open                        ] │
│ ──────────────────────────────── │
│   octo/infra waits for a runner   │
│   with the label pool-infra. ...  │
│   [ Open                        ] │
└──────────────────────────────────┘▄
┌RUNNING───────┐▄┌STARTING──────┐▄
│▌ 8           │ │▌ 1           │
│▌ Open the    │ │▌ Open the    │
│  running jobs│ │  jobs that…  │
└──────────────┘ └──────────────┘
┌QUEUED────────┐▄┌NO RUNNER FITS┐▄
│▌ 11          │ │▌ 5           │
└──────────────┘ └──────────────┘
┌MINUTES SAVED─┐▄┌MONEY SAVED───┐▄
│▌ 1 384 min   │ │▌ $11.07      │
└──────────────┘ └──────────────┘
┌MACHINES 5 ───────────────────────┐
│ ▣ build-linux-01                  │
│   ● Busy                          │
│   CPU ██████░░░░ 5 of 8           │
│   Mem ██████░░░░ 14.9 of 24 GiB   │
│   ☻☻☻☻▫▫                          │
│ ──────────────────────────────── │
│ ▣ build-linux-02                  │
│   ✗ Busy · over its load budget   │
│   ...                             │
└──────────────────────────────────┘▄
┌WHERE THE JOBS ARE ───────────────┐
│ (Step board, phone form)          │
└──────────────────────────────────┘▄
 Next to start · Best next change ·
 Routing labels · Jobs over time
 follow, one panel each, full width.
```

### 3.2 Setup > Machines (`machines`)

**Leads:** the one list of machines and the one primary action, `Add a machine`. Setup: no live job, no bot at work. **Order:** search box and state chips on one line; the count text; the table; the primary button at the bottom right of the panel (pinned above the foot on a phone, full width).

Columns from `machinesList.columns`: Machine, System, Pool, Load budget, State, Action. The Machine cell has the 16 px machine sprite. The Pool cell is the two small meters of the row (`poolCpu`, `poolMemory`) with their numbers; when the pool size is not set it says so in `--t-waiting` with `◷`. The State cell is a state cell. The Action cell is the link `Change the pool size`.

Desktop:

```
┌─MACHINES 5 ──────────────────────────────────────────────────────────── > crsp machine list ─────┐
│ ┌ / Search machines ─────────┐  [● Online 3] [◷ Finishing jobs 0] [◷ Not taking jobs 1]           │
│ 5 machines                                                                                       │
│ MACHINE           SYSTEM            POOL                      LOAD BUDGET   STATE         ACTION  │
│ ▣ build-linux-01  linux amd64       CPU ████░░░░ 8 of 16      80% memory,   ● Busy        Change  │
│                                     Mem ███░░░░░ 24 of 64 GiB 80% CPU                     the pool│
│                                                                                           size    │
│ ▣ build-linux-02  linux amd64       CPU ██████░░ 6 of 8       75% memory,   ✗ Busy · over Change… │
│                                     Mem █████░░░ 20 of 32 GiB 75% CPU         its load budget     │
│ ▣ win-build-01    Windows, runs     CPU ███░░░░░ 6 of 16      80% memory,   ✓ Taking jobs Change… │
│                   Linux containers  Mem ████░░░░ 16 of 32 GiB 80% CPU                             │
│ ▣ mac-mini-01     macos arm64       ◷ not set                 70% memory,   ◷ Not taking  Change… │
│                                                               70% CPU         jobs                │
│ ▢ build-linux-03  linux amd64       CPU ████░░░░ 4 of 8       80% memory,   ○ Offline     Change… │
│                                     Mem ███░░░░░ 12 of 32 GiB 80% CPU                             │
│                                                                                  ┏━━━━━━━━━━━━━━━┓│
│                                                                                  ┃ Add a machine ┃│
│                                                                                  ┗━━━━━━━━━━━━━━━┛│
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Phone:

```
┌MACHINES 5 ───────────────────────┐
│ ┌ / Search machines ───────────┐ │
│ [● Online 3] [◷ Finishing jobs 0]│
│ [◷ Not taking jobs 1]            │
│ 5 machines                        │
│ ──────────────────────────────── │
│ ▣ build-linux-01      ● Busy      │
│   System  linux amd64             │
│   Pool    CPU ████░░ 8 of 16      │
│           Mem ███░░░ 24 of 64 GiB │
│   Load budget 80% memory, 80% CPU │
│   Change the pool size            │
│ ──────────────────────────────── │
│ ▣ build-linux-02  ✗ Busy · over   │
│                   its load budget │
│   ...                             │
└──────────────────────────────────┘▄
┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
┃ Add a machine                    ┃  pinned above the status line
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛
```

### 3.3 One machine (`machine`, Setup)

**Leads:** the machine itself: a 64 px machine sprite, the name in the Pixel face, the state cell, the hint (`machinePage.hint`) and the one action `machinePage.stop` (Stop new jobs). **The long page is cut by a section index:** the nine section titles of `machinePage.sections` (Facts, Uptime, Service, When it works, Backends, Budget and slots, Disk, Pool size, Remove crsp) as a column of small plates at the left from 1024 px, sticky under the menu; the current section's plate is pressed in. On tablet upright and phone the index is a wrapping row of plates at the top, and each section is a folding panel (first one open, the rest closed with their title and first fact on the closed line).

Blocks are drawn by kind: `facts` as a two-column list (label in `--t-text-2`, value); `text` as a paragraph; `tiles` as small score tiles; `table` as a table (Uptime: 50 rows, shown ten at a time with `See all`); `choice` as a row of plates (the selected one pressed in); `field` as a boxed input with its unit and help; `switch` as a two-plate switch with the word; `check` as a pixel tick box (16 px square, `✓` when checked); `button` as a plate (`danger` in `--t-problem` edge and text). Budget and slots shows its slots as empty bays (`slot-free`), counted, never with a bot. When a field changes, the save bar slides in above the foot: `saveBar.unsaved`, `saveBar.cancel`, `saveBar.save` (primary).

Desktop:

```
 Machines ▸ build-linux-02
 ▣▣  BUILD-LINUX-02   ✗ Busy · over its load budget                          [ Stop new jobs ]
 ▣▣  Running jobs finish first. Resume takes jobs again.
┌────────────────┐ ┌─FACTS ─────────────────────────────────────────────────────────────────────┐
│▸Facts          │ │ System         Ubuntu 24.04.3 LTS        CPU      Intel Xeon E-2388G          │
│ Uptime         │ │ Agent version  0.1.27                    Cores    8                           │
│ Service        │ │ Up for         12 d 4 h                  Memory   32 GB                       │
│ When it works  │ └────────────────────────────────────────────────────────────────────────────┘▄
│ Backends       │ ┌─UPTIME ────────────────────────────────────────────────────────────────────┐
│ Budget and     │ │ (table, ten rows)                                             See all       │
│   slots        │ └────────────────────────────────────────────────────────────────────────────┘▄
│ Disk           │ ┌─BUDGET AND SLOTS ──────────────────────────────────────────────────────────┐
│ Pool size      │ │ Load budget  [ 75 ] %      Memory budget [ 75 ] %                           │
│ Remove crsp    │ │ Slots  ▫▫▫▫  4                                                               │
└────────────────┘ └────────────────────────────────────────────────────────────────────────────┘▄
                   ┌─POOL SIZE ─────────────────────────────────────────────────────────────────┐
                   │ CPU    [ 6 ] of 8      ██████░░                                              │
                   │ Memory [ 20 ] GiB of 32 █████░░░                                             │
                   └────────────────────────────────────────────────────────────────────────────┘▄
                   ┌─REMOVE CRSP ───────────────────────────────────────────────────────────────┐
                   │ (text)                                                     [✗ Remove crsp ] │
                   └────────────────────────────────────────────────────────────────────────────┘▄
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│ (save bar, when a value changed)  <unsaved words>                      [ <cancel> ] ┃ <save> ┃   │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone:

```
 Machines ▸ build-linux-02
 ▣ BUILD-LINUX-02
 ✗ Busy · over its load budget
 Running jobs finish first. Resume
 takes jobs again.
 [ Stop new jobs                  ]
 [Facts][Uptime][Service]
 [When it works][Backends]
 [Budget and slots][Disk]
 [Pool size][Remove crsp]
┌▾ FACTS ──────────────────────────┐
│ System        Ubuntu 24.04.3 LTS  │
│ Agent version 0.1.27              │
│ ...                               │
└──────────────────────────────────┘▄
┌▸ UPTIME ─────────────────────────┐▄
┌▸ SERVICE ────────────────────────┐▄
┌▸ WHEN IT WORKS ──────────────────┐▄
 ... one closed line per section ...
```

### 3.4 Pool > Overview (`pool`)

**Leads:** the yard, live. Pool: runs, jobs and waiting reasons belong here. **Order:**

1. **Tiles** (`pool.tiles`), as the score row of Overview.
2. **Machines, live** (`pool.machines`): the yard. One row per machine: 32 px sprite, name, state cell, `slots` in words, the bays with a bot per held slot in the pose of its job (two work frames while it runs), `now`, and `why` on its own line in the state colour when the machine takes no job. Choosing a bay or a bot opens the runner board (`runner`).
3. **Where the jobs are / The pool as a map.** One switch with two values, labelled by `ui.steps.title` and `ui.graph.title`: the Step board (scope `overview`, the default) and the Pool tree. Both inside one `PartsLive` so they share the clock. The Pause control of the part sits in the panel head; while paused the panel edge turns `--t-info` and the head shows `‖ PAUSED` and the count of held events.
4. **Queue plan** (`pool.queuePlan`): the table #, Job, Why it waits, Start, Machine and runner. A row that needs the user has `◷ Needs you` in `--t-waiting` and the `bot-wait` pose. It stays open because only it shows the forecast start and the planned place.
5. **Running** (`pool.running`): closed to its head line (`Running now 8`) while the Step board is the view of part 3, because the board already names every running job; open while the Pool tree is the view. The person can open it at any time.
6. **Routing labels in use** (`pool.routing`): table Label, Jobs, Runners; a label no runner carries is a `--t-waiting` row with `◷` and the words.

Desktop:

```
┌RUNNING──────┐▄┌STARTING─────┐▄┌QUEUED───────┐▄┌NO RUNNER FITS┐▄
│▌ 8          │ │▌ 1          │ │▌ 11         │ │▌ 5           │
└─────────────┘ └─────────────┘ └─────────────┘ └──────────────┘
┌─MACHINES 5 ──────────────────────────────────────────────────────────────────────────────────────┐
│ ▣ build-linux-01  ● Busy              4 of 6 slots   ☻☻☻☻▫▫    <now>                              │
│ ▣ build-linux-02  ✗ Busy              4 of 4 slots   ☻☻☻☻      <now>                              │
│     ✗ <why: it takes no new job until the load falls>                                             │
│ ▣ win-build-01    ✓ Taking jobs       1 of 3 slots   ☻▫▫       <now>                              │
│ ▣ mac-mini-01     ◷ Not taking jobs   0 of 2 slots   ▫▫        <now>                              │
│ ▢ build-linux-03  ○ Offline           0 of 4 slots   ▢▢▢▢      <now>                              │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─[WHERE THE JOBS ARE] The pool as a map ───────────────────────────────── [‖ Pause] ──────────────┐
│ QUEUED     FINDING A RUNNER   WAITING FOR ROOM   STARTING    RUNNING        FINISHED              │
│ octo/app   ·                  ◷ e2e ◷ lint       ▸ typecheck ● unit ● build  18                    │
│ octo/api   ·                  ◷ deploy ◷ integ.  ·           ● unit ● lint   +2                    │
│ octo/infra ◷ plan ◷ tflint +1 ·                  ·           ·               ...                   │
│ (the part's own structure; this box is only its frame)                                            │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─QUEUE PLAN 11 ───────────────────────────────────────────────────────── Open Queue Analysis ─────┐
│ #   JOB                  WHY IT WAITS                         START   MACHINE AND RUNNER          │
│ 1   e2e (chromium)       ◷ waits for a free slot              14:36   build-linux-01-5            │
│ 2   terraform plan       ◷ Needs you · waits for a runner…    —       none yet                    │
│ ...                                                                                               │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌▸ RUNNING NOW 8 ──────────────────────────────────────────────────────────────────────────────────┐▄
┌─ROUTING LABELS IN USE ───────────────────────────────────────────────────────────────────────────┐
│ LABEL          JOBS       RUNNERS                                                                 │
│ pool-main      ...        ...                                                                     │
│ ◷ pool-infra   ...        no runner carries it                                                    │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Phone:

```
┌RUNNING───────┐▄┌STARTING──────┐▄
│▌ 8           │ │▌ 1           │
└──────────────┘ └──────────────┘
┌QUEUED────────┐▄┌NO RUNNER FITS┐▄
│▌ 11          │ │▌ 5           │
└──────────────┘ └──────────────┘
┌MACHINES 5 ───────────────────────┐
│ ▣ build-linux-01      ● Busy      │
│   4 of 6 slots  ☻☻☻☻▫▫            │
│ ▣ build-linux-02      ✗ Busy      │
│   4 of 4 slots  ☻☻☻☻              │
│   ✗ <why>                         │
│ ...                               │
└──────────────────────────────────┘▄
┌[WHERE THE JOBS ARE] ─────────────┐
│ The pool as a map       [‖ Pause]│
│ (the part's phone form: the tree, │
│  the route as a line of chips)    │
└──────────────────────────────────┘▄
┌QUEUE PLAN 11 ────────────────────┐
│ ▤1 e2e (chromium)                 │
│    ◷ waits for a free slot        │
│    14:36 · build-linux-01-5       │
│ ▤2 terraform plan                 │
│    ◷ Needs you · waits for a      │
│    runner with its labels         │
│    none yet                       │
└──────────────────────────────────┘▄
┌▸ RUNNING NOW 8 ──────────────────┐▄
┌ROUTING LABELS IN USE ────────────┐▄
```

### 3.5 Pool > Jobs (`jobs`)

**Leads:** the table, with the state readable down its left edge. **Order:** state chips (`jobsList.stateChips`: All, Queue, Running, Done, Runs) and the view switch on one line; the search box and the `filters.toggle` button (the filter fields fold open under it; `filters.summary` shows on the closed line); the count text; the table; the footer and `export`.

Columns: Job, Status, Machine, Start, Why. The Status cell is a state cell: the bot pose of the job state, the glyph, the status word. The Job cell has the job name (a link to the run board, `run`) and under it the repository and run in `--t-text-2`. The Why cell is the `Why` button when `row.why` is set; it opens the sentence in place under the row. A failed, timed out or lost row has `--t-problem-bg` on its Status cell only.

Desktop:

```
┌─JOBS ────────────────────────────────────────────────────────────────── > crsp job list ─────────┐
│ [All] [◷ Queue 11] [● Running 9] [✓ Done 28] [Runs]                     View: [Table] ...        │
│ ┌ / Job, workflow or repository ───────────┐  [ <filters.toggle> ▾ ]  <filters.summary>           │
│ <countText>                                                                                      │
│ JOB                              STATUS             MACHINE           START            WHY        │
│ e2e (chromium)                   ☻ ◷ waiting        not placed yet    14:36            [ Why ]    │
│   octo/app · #28400                                                                               │
│ terraform plan                   ☻ ◷ waiting        not placed yet    —                [ Why ]    │
│   octo/infra · #28407              └ waits for a runner with its labels                           │
│ typecheck                        ☻ ▸ starting       build-linux-01    14:32                       │
│ unit (node 24)                   ☻ ● running        build-linux-01    14:28                       │
│ unit (node 24)                   ☻ ✓ success        build-linux-01    14:12                       │
│ integration                      ☹ ✗ failure        build-linux-02    12:20                       │
│ ...                                                                                               │
│ <footer>                                                                          [ <export> ]    │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Phone (two lines a record, 56 px):

```
┌JOBS ─────────────────────────────┐
│ [All][◷ Queue 11][● Running 9]   │
│ [✓ Done 28][Runs]                │
│ ┌ / Job, workflow or reposit… ─┐ │
│ [ <filters.toggle> ▾ ]           │
│ <countText>                       │
│ ──────────────────────────────── │
│ ☻ e2e (chromium)       ◷ waiting  │
│   octo/app · 14:36        [ Why ] │
│ ──────────────────────────────── │
│ ☻ typecheck           ▸ starting  │
│   octo/app · build-linux-01       │
│ ──────────────────────────────── │
│ ☹ integration          ✗ failure  │
│   octo/api · build-linux-02       │
│ ...                               │
└──────────────────────────────────┘▄
```

### 3.6 Setup > Pool setup (`repositories`)

**Leads:** which repositories use the pool, and the one that needs repair. Setup: no live job. **Order:** the four tiles (`repoSetup.tiles`: Machines, Runners, GitHub App, Repositories) as small score tiles; the note (`repoSetup.note`) as a `--t-note` panel with its action; the groups in the data's order (needs you, using the pool, not using the pool) as tick lists; the action bar; then **GitHub App** (three facts) and **Switch to crsp runners** side by side from 1024 px.

A repository row: a pixel tick box, the `hut` sprite, the full name, the `aside` in `--t-text-2`, and when `locked` is set the lock sentence in `--t-text-3` with the tick box drawn dithered and disabled. The needs-you group has the `--t-waiting` edge and the `bot-wait` pose in its head. The action bar (`actionBar.selected`, `add`, `primary`, `locked`) is pinned above the foot while any box is ticked; `primary` is the one primary button.

Desktop:

```
┌MACHINES─────┐▄┌RUNNERS──────┐▄┌GITHUB APP───┐▄┌REPOSITORIES─┐▄
│▌ 5          │ │▌ 19         │ │▌ ✓ ...      │ │▌ 7          │
└─────────────┘ └─────────────┘ └─────────────┘ └─────────────┘
┌─ⓘ <note.text> ─────────────────────────────────────────────────────────── [ <note.action> ] ─────┐▄
┌─◷ <needs-you group title> 1 ─────────────────────┐▄┌─<using the pool> 5 ───── [ <action> ] ──────┐▄
│ ☐ ⌂ octo/infra    <aside: variables not set>     │ │ ☑ ⌂ octo/app     <aside>                   │
└──────────────────────────────────────────────────┘ │ ☑ ⌂ octo/api     <aside>                   │
┌─<not using the pool> 2 ──────── [ <action> ] ────┐▄│ ☑ ⌂ octo/mobile  <aside>                   │
│ ☐ ⌂ octo/docs     <aside>                        │ │ ☑ ⌂ octo/data    <aside>                   │
│ ▒ ⌂ octo/site     <locked: left the installation>│ │ ...                                         │
└──────────────────────────────────────────────────┘ └─────────────────────────────────────────────┘
┌─GITHUB APP ──────────────────────────────────────┐▄┌─SWITCH TO CRSP RUNNERS ─────────────────────┐▄
│ <fact>   <value>                                 │ │ <text>                        [ <button> ] │
│ <fact>   <value>                                 │ └─────────────────────────────────────────────┘
└──────────────────────────────────────────────────┘
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│ <selected>                                       [ Add a repository ] ┃ Turn on ┃  (action bar)  │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone: the tiles two by two; the note; each group a full-width panel in the same order; rows 44 px high with the tick box at the left; GitHub App and Switch panels stacked; the action bar pinned above the status line with `primary` full width and `add` above it.

```
┌MACHINES──────┐▄┌RUNNERS───────┐▄
┌GITHUB APP────┐▄┌REPOSITORIES──┐▄
┌ⓘ <note.text>                    │
│ [ <note.action>                 ]│
└──────────────────────────────────┘▄
┌◷ <needs-you group> 1 ────────────┐
│ ☐ ⌂ octo/infra                    │
│      <aside>                      │
└──────────────────────────────────┘▄
┌<using the pool> 5 ───────────────┐
│ ☑ ⌂ octo/app                      │
│ ☑ ⌂ octo/api                      │
│ ...                               │
└──────────────────────────────────┘▄
┌<not using the pool> 2 ───────────┐▄
┌GITHUB APP ───────────────────────┐▄
┌SWITCH TO CRSP RUNNERS ───────────┐▄
```

### 3.7 Analytics > Suggestions (`suggestions`)

**Leads:** the first change, as the one thing to do. **Order:** the view switch (`suggestions.views`: Do next, Tests, Guardrails) as plates; the repository chips (`suggestions.projects`); then the first row lifted out as a lead panel: rank `1` in the Pixel face (scale 4), the title in 18 px bold, the fix sentence, `Sure?`, `Saves a week` in `--t-ok`, `Who decides`, and the primary button `suggestions.primary` (Review the first change). The remaining rows follow as the table (#, Change, Sure?, Saves a week, Who decides), the rank as a pixel numeral (scale 2), the fix sentence under the title in `--t-text-2`. The first row is not repeated in the table. Empty: `bot-done` and `suggestions.empty`.

Desktop:

```
 [Do next] Tests  Guardrails          [All] [octo/app] [octo/api] [octo/data] ...
┌─SUGGESTIONS, BEST FIRST ─────────────────────────────────────────────────────────────────────────┐
│ ┌──────────────────────────────────────────────────────────────────────────────────────────────┐ │
│ │ 1   <title of the first change>                                  ┏━━━━━━━━━━━━━━━━━━━━━━━━━┓ │ │
│ │     <fixLabel> <fix sentence>                                    ┃ Review the first change ┃ │ │
│ │     Sure? <sure>   Saves a week <saves>   Who decides <who>      ┗━━━━━━━━━━━━━━━━━━━━━━━━━┛ │ │
│ └──────────────────────────────────────────────────────────────────────────────────────────────┘ │
│ #   CHANGE                                             SURE?     SAVES A WEEK    WHO DECIDES     │
│ 2   <title>                                            likely    <saves>         <who>           │
│     <fix sentence>                                                                               │
│ 3   <title>                                            a guess   <saves>         <who>           │
│ ...                                                                                               │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Phone:

```
 [Do next][Tests][Guardrails]
 [All][octo/app][octo/api]
 [octo/data] ...
┌SUGGESTIONS, BEST FIRST ──────────┐
│ 1  <title of the first change>    │
│    <fix sentence>                 │
│    Sure? <sure>                   │
│    Saves a week <saves>           │
│    Who decides <who>              │
│ ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│ ┃ Review the first change      ┃ │
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
│ ──────────────────────────────── │
│ 2  <title>                        │
│    <fix sentence>                 │
│    likely · <saves> · <who>       │
│ ...                               │
└──────────────────────────────────┘▄
```

### 3.8 Add a machine (`add-machine`, wizard)

**Leads:** the path. The five steps of `wizard.steps` (System, How to join, Review, Joining the machine, Done) are five 40 px floor tiles in a row joined by a dither track, the step number in the Pixel face on each tile and its name under it. **The bot walks the path:** it stands on the current tile in the pose of the wizard state. A finished step's tile carries the `flag` sprite. A later step's tile is hollow, has `aria-disabled="true"` and cannot be pressed. A finished step can be pressed to go back only while nothing has started (first run).

Under the path, one panel: the step's line (`step.line`), the state's line (`state.line`) in 16 px, the body of the step, and the button row at the bottom right: `Back`, then the one primary button (`state.primary`), and `state.stop` (Stop) at the left of the row whenever it is present. The link back to Machines is the breadcrumb.

The step, the lock of later steps, Stop and the busy state come from the shared wizard part; this layout passes data and draws the path around it.

| State                                  | Bot on the path                                                         | Body                                                                                                                                                                                                                                                                                   | Buttons                                                                                                                                                          |
| -------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `first-run`                            | `bot-idle` on tile 1                                                    | The three systems (`wizard.systems`) as plates, one pressed in; `ui.wizardWords.nothingChanged` in `--t-text-2`. The three progress rows all `·` later.                                                                                                                                | Primary `Next`. No Stop. Tiles 2 to 5 hollow and inert.                                                                                                          |
| `running`                              | the two work frames on tile 4; tiles 1 to 3 flagged                     | The join command (`wizard.joinCommand[system]`) in a command box with `Copy`; the one-time code in the Pixel face (scale 3) with `wizard.codeLine`; `Live progress`: the three rows of `state.progress` with their state cells (`✓` done, `●` active with the work frames, `·` later). | The primary shows `Joining the machine`, is disabled, has `aria-busy="true"` and the work frames beside its label. `Stop` is present and enabled. Tile 5 hollow. |
| `done`                                 | `bot-done` on tile 5; all other tiles flagged                           | The result first, in 18 px bold `--t-ok`: `state.line` ("build-linux-04 joined the pool with 4 slots and 4 runners."). The three progress rows all `✓`.                                                                                                                                | Primary `Open Machines`. No Stop. No tile can be pressed.                                                                                                        |
| `failed`                               | `bot-failed` on tile 4 with the `spark` beside it; tiles 1 to 3 flagged | `state.line` in a `--t-problem` panel ("No agent reached the controller in 30 min. …"). Progress row 1 `✗`, rows 2 and 3 `·`.                                                                                                                                                          | Primary `Try again`. No Stop. Tile 5 hollow.                                                                                                                     |
| paused (if the shared part reports it) | `bot-paused` on the current tile                                        | As running, with `‖ PAUSED` in `--t-info` in the panel head and the active progress row still.                                                                                                                                                                                         | Primary `Resume`; `Stop` present.                                                                                                                                |
| stopped (if reported)                  | `bot-idle` on the tile where it stopped                                 | `ui.wizardWords.nothingChanged`.                                                                                                                                                                                                                                                       | Primary `Start again`.                                                                                                                                           |
| done after reload                      | exactly as `done`                                                       | The result still shows; nothing replays.                                                                                                                                                                                                                                               | As `done`.                                                                                                                                                       |

Desktop, state `running`:

```
 Machines ▸ Add a machine
 ADD A MACHINE

   ┌───┐      ┌───┐      ┌───┐      ┏━━━┓      ┌ ─ ┐
   │1 ⚑│▒▒▒▒▒▒│2 ⚑│▒▒▒▒▒▒│3 ⚑│▒▒▒▒▒▒┃4 ☻┃▒▒▒▒▒▒  5
   └───┘      └───┘      └───┘      ┗━━━┛      └ ─ ┘
   System     How to     Review     Joining    Done
              join                  the machine

┌─JOINING THE MACHINE ─────────────────────────────────────────────────────────────────────────────┐
│ Waiting for the agent to reach the controller.                                                    │
│ Waiting for the agent. Run the command on the machine; this page goes on by itself.               │
│                                                                                                  │
│ Command                                                                                          │
│ ┌ > curl -fsSL https://controller.example.test/join.sh | sh -s -- --code 7QK2-M9FX-T4VD ┐ [Copy] │
│ One-time join code   7QK2-M9FX-T4VD      The code works once and ends after 30 min.               │
│                                                                                                  │
│ Live progress                                                                                    │
│   ✓ Waiting for the agent                                                                        │
│   ☻ ● Agent connected                                                                            │
│   · Machine ready                                                                                │
│                                                                                                  │
│ [ Stop ]                                              [ Back ]  ┃ ☻ Joining the machine ┃ (busy) │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Desktop, the other three states (the panel only):

```
first-run                                 done                                      failed
┌─SYSTEM ───────────────────────────┐    ┌─DONE ─────────────────────────────┐    ┌─JOINING THE MACHINE ──────────────┐
│ Choose the system of the machine. │    │ What really happened.             │    │ ✗ No agent reached the controller │
│ No machine has joined yet. Choose │    │ ✓ build-linux-04 joined the pool  │    │   in 30 min. The code has ended.  │
│ a system to start.                │    │   with 4 slots and 4 runners.     │    │   Make a new code, then try again.│
│ ┏━━━━━━━┓ ┌─────────┐ ┌───────┐  │    │   ✓ Waiting for the agent         │    │   ✗ Waiting for the agent         │
│ ┃ Linux ┃ │ Windows │ │ macOS │  │    │   ✓ Agent connected               │    │   · Agent connected               │
│ ┗━━━━━━━┛ └─────────┘ └───────┘  │    │   ✓ Machine ready                 │    │   · Machine ready                 │
│ Nothing has changed yet.          │    │                                   │    │                                   │
│                        ┃ Next ┃   │    │                ┃ Open Machines ┃  │    │                    ┃ Try again ┃  │
└───────────────────────────────────┘▄   └───────────────────────────────────┘▄   └───────────────────────────────────┘▄
```

Phone, state `running` (the path becomes a column so every name fits; tiles 40 px):

```
 Machines ▸ Add a machine
 ADD A MACHINE
 ┌───┐
 │1 ⚑│ System
 └─▒─┘
 ┌─▒─┐
 │2 ⚑│ How to join
 └─▒─┘
 ┌─▒─┐
 │3 ⚑│ Review
 └─▒─┘
 ┏━▒━┓
 ┃4 ☻┃ Joining the machine
 ┗━▒━┛
 ┌ ▒ ┐
   5   Done
 └ ─ ┘
┌JOINING THE MACHINE ──────────────┐
│ Waiting for the agent. Run the    │
│ command on the machine; this page │
│ goes on by itself.                │
│ Command                           │
│ ┌ > curl -fsSL https://controll… ┐│
│ │   (wraps, never scrolls)       ││
│ └────────────────────────────────┘│
│ [ Copy                          ] │
│ One-time join code                │
│ 7QK2-M9FX-T4VD                    │
│ The code works once and ends      │
│ after 30 min.                     │
│ Live progress                     │
│  ✓ Waiting for the agent          │
│  ☻ ● Agent connected              │
│  · Machine ready                  │
│ ┃ ☻ Joining the machine (busy)  ┃ │
│ [ Back ]                 [ Stop ] │
└──────────────────────────────────┘▄
```

On a phone in the other states the column path stays, the bot stands on its tile as in the table, and the panel shows the same body as the desktop panel with the primary button full width.

### 3.9 Run (`run`, Pool > Jobs > a run)

**Leads:** the board's own status line, large. **Order:** the breadcrumb to Jobs; the title (`pages.run.title` and the run tag `#28400`) in the Pixel face; the repository and workflow in mono; then one panel holding the Step board, scope `run` (`?run=` picks the run). The board's status line ("Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting") is the first line inside the panel, 16 px bold. The frame adds one thing: under the six column heads a 4 px dither strip, so the columns read as a conveyor. Card structure is the part's.

Desktop:

```
 Jobs ▸ #28400
 RUN #28400     octo/app · CI
┌─WHERE THE JOBS ARE ──────────────────────────────────────────────────── [Board] Tree  Table ─────┐
│ Run 28400 on octo/app: 3 of 7 jobs finished, 2 running, 2 waiting                                 │
│ QUEUED      FINDING A RUNNER  WAITING FOR ROOM   STARTING        RUNNING           FINISHED       │
│ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ │
│                               ┌──────────────┐   ┌─────────────┐ ┌───────────────┐ ┌────────────┐ │
│                               │◷ e2e (chrom.)│   │▸ typecheck  │ │● unit (node24)│ │✓ lint      │ │
│                               │ waits for a  │   │ starting on │ │ running 2 min │ │ succeeded  │ │
│                               │ slot on …,   │   │ build-…-01  │ │ 41 s on …     │ │ after 41 s │ │
│                               │ place 1      │   └─────────────┘ └───────────────┘ └────────────┘ │
│                               └──────────────┘                   ┌───────────────┐                │
│                                                                  │● build        │                │
│                                                                  └───────────────┘                │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Phone (the part's phone form; the frame only adds the title and the panel):

```
 Jobs ▸ #28400
 RUN #28400
 octo/app · CI
┌WHERE THE JOBS ARE ───────────────┐
│ Run 28400 on octo/app: 3 of 7     │
│ jobs finished, 2 running, 2       │
│ waiting                           │
│ [Board][Tree][Table]              │
│ WAITING FOR ROOM 2                │
│  ◷ e2e (chromium)                 │
│    waits for a slot on …, place 1 │
│ STARTING 1                        │
│  ▸ typecheck                      │
│ RUNNING 2 · FINISHED 3 ...        │
└──────────────────────────────────┘▄
```

### 3.10 Runner (`runner`)

**Leads:** the runner as a character: a 64 px bot in the pose of the runner state, the runner name in the Pixel face, the state cell, its machine as a link, its labels as tag chips. Pool screen: live. **Order:** the head; the Step board scope `runner` (`?runner=` picks it) in a panel; then the Step board scope `machine` for the runner's machine in a second panel (one lane per runner of the machine; the lane of this runner has a `▸` and a `--t-accent` 4 px bar at its left). This is where the machine scope lives, because the prototype's `machine` screen is a Setup screen and shows no live job. Both boards sit inside one `PartsLive`.

Desktop:

```
 ☻☻  BUILD-LINUX-01-2    ● busy     Machine build-linux-01     ◆ self-hosted ◆ linux ◆ x64 ◆ pool-main
 ☻☻
┌─WHERE THE JOBS ARE · build-linux-01-2 ───────────────────────────────── [Board] Tree  Table ─────┐
│ build-linux-01-2: 1 running, 0 waiting, 6 finished                                                │
│ QUEUED   FINDING A RUNNER   WAITING FOR ROOM   STARTING   RUNNING            FINISHED             │
│ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒ │
│                                                           ┌──────────────┐   6                    │
│                                                           │● build       │                        │
│                                                           └──────────────┘                        │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─WHERE THE JOBS ARE · build-linux-01 ─────────────────────────────────────────────────────────────┐
│   build-linux-01-1   ·        ·                ·          ● unit (node 24)   +4                    │
│ ▸ build-linux-01-2   ·        ·                ·          ● build            +6                    │
│   build-linux-01-3   ·        ·                ·          ● unit             +2                    │
│   build-linux-01-4   ·        ·                ▸ typecheck                                         │
│   build-linux-01-5   ──────────────────────────────────────────────────── (empty lane: one line)  │
│   Not on a runner yet         ◷ e2e ◷ deploy ◷ backfill ◷ lint                                     │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
```

Phone:

```
 ☻ BUILD-LINUX-01-2
 ● busy
 Machine build-linux-01
 ◆ self-hosted ◆ linux ◆ x64
 ◆ pool-main
┌WHERE THE JOBS ARE ───────────────┐
│ build-linux-01-2: 1 running,      │
│ 0 waiting, 6 finished             │
│ RUNNING 1                         │
│  ● build                          │
│    running 3 min 24 s on …        │
│ FINISHED 6                        │
└──────────────────────────────────┘▄
┌WHERE THE JOBS ARE ───────────────┐
│ build-linux-01                    │
│ (one lane per runner, stacked;    │
│  ▸ marks this runner)             │
└──────────────────────────────────┘▄
```

### 3.11 Settings > UX (`ux`)

See section 4.

## 4. Settings > UX in this layout

One page, five panels, in the order Layout, Theme, Graphs, Text size, Mode. Each choice is saved at once and applies to the whole app at once; the page stays where it is.

- **Layout** (`ux.layout`, help under the title). One **cartridge** per layout in `data.layouts`: a panel 220 px wide (grid `repeat(auto-fill, minmax(220px, 1fr))`; two across on a phone at 156 px, one across under 340 px), with a notch cut from its top edge (two 12 px steps) so it reads as a cartridge. Inside: a live preview 96 px high, drawn only with the current theme variables (see below); the layout name in the Pixel face (scale 2); the description in mono, 13 px, three lines at most; the credits line `Design: … · Code: …` in `--t-text-3`. The whole cartridge is one button. The current one is pressed in, has a 4 px `--t-accent` edge, and carries the mark: `bot-done` (16 px), `✓` and the word `ux.current`. Hover or focus on another cartridge lifts it 2 px (the shadow grows to 6 px).
- **The live preview** is a miniature of that layout's frame made of rectangles: a header bar (`--t-bg-2`), a menu (a row or a side column, as that layout has it) with one cell in `--t-accent`, three content blocks in `--t-bg-1` with a `--t-border` edge, and one small block each in `--t-ok`, `--t-waiting` and `--t-problem`. For Pixel's own cartridge the content blocks have stepped corners and one 16 px `bot-idle` stands in the preview.
- **Theme** (`ux.theme`). First `Pixel (Default)`, then the twelve themes. Each is a row-plate: the theme name, then a swatch pair, each side labelled `ux.sides.dark` and `ux.sides.light`. A swatch is a strip of six 20 px squares with no gap (`bg-0`, `bg-1`, `text`, `accent`, `ok`, `problem` of that side) inside a 2 px `--t-border` edge. Three plates across from 1300 px, two at 768 and 1024 px, one on a phone. The current theme is pressed in with the mark. Choosing recolours the app at once; the bots and the Pixel face change colour with it because they use `currentColor`.
- **Graphs** (`ux.graphs`): its choices as a row of plates, the chosen one pressed in; help under it.
- **Text size** (`ux.textSize`): a pixel track: eleven 12 px squares in a row on a dither track, filled up to the chosen step, with the percent value in the Pixel face at the right. It is a real `input type="range"` styled this way (arrow keys move it). Help under it. The Pixel face scale steps with it (section 5).
- **Mode** (`ux.mode`): System, Dark, Light as three plates.

Desktop:

```
 SETTINGS
 [Access] [Repositories] [UX] [Networking] [Updates] [Data] [Audit log]
┌─LAYOUT ──────────────────────────────────────────────────────────────────────────────────────────┐
│ <ux.layout.help>                                                                                  │
│ ┌──┐_┌──────────┐▄ ┌──┐_┌──────────┐▄ ┏━━┓_┏━━━━━━━━━━┓  ┌──┐_┌──────────┐▄ ┌──┐_┌──────────┐▄   │
│ │ ▀▀▀▀▀▀▀▀▀▀▀▀  │  │ ▀▀▀▀▀▀▀▀▀▀▀▀  │  ┃ ▀▀▀▀▀▀▀▀▀▀▀▀  ┃  │ ▀▀▀▀▀▀▀▀▀▀▀▀  │  │ ▌ ▀▀▀▀▀▀▀▀▀▀  │    │
│ │ ▬ ▭ ▭ ▭       │  │ ▬ ▭ ▭ ▭       │  ┃ ▬ ▭ ▭ ▭    ☻  ┃  │ ▬ ▭ ▭ ▭       │  │ ▌ ▭▭▭ ▭▭▭     │    │
│ │ ▭▭▭▭ ▭▭▭▭ ■■■ │  │ ▭▭▭▭ ▭▭▭▭ ■■■ │  ┃ ▭▭▭▭ ▭▭▭▭ ■■■ ┃  │ ▭▭▭▭ ▭▭▭▭ ■■■ │  │ ▌ ▭▭▭ ■■■     │    │
│ │ CLASSIC       │  │ BULLETIN      │  ┃ PIXEL         ┃  │ PHOSPHOR      │  │ MISSION CONTR.│    │
│ │ The current   │  │ A dial-up     │  ┃ <description> ┃  │ An old        │  │ One status    │    │
│ │ layout of …   │  │ board: ANSI…  │  ┃ ☻ ✓ <current> ┃  │ terminal: …   │  │ sentence, …   │    │
│ └───────────────┘  └───────────────┘  ┗━━━━━━━━━━━━━━━┛  └───────────────┘  └───────────────┘    │
│ ... every layout, wrapping ...                                                                    │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─THEME ───────────────────────────────────────────────────────────────────────────────────────────┐
│ <ux.theme.help>                                                                                   │
│ ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ ┌─────────────────────────────┐▄ ┌─────────────────────────────┐▄ │
│ ┃ Pixel (Default) ☻ ✓ <curr.> ┃ │ Phosphor                    │  │ Tokyo Night                 │  │
│ ┃ Dark ■■■■■■   Light ■■■■■■  ┃ │ Dark ■■■■■■   Light ■■■■■■  │  │ Dark ■■■■■■   Light ■■■■■■  │  │
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ └─────────────────────────────┘  └─────────────────────────────┘  │
│ ... Catppuccin, Gruvbox, Solarized, Nord, Terminal Green, Terminal Amber, Terminal Ice,           │
│     Terminal btop, Terminal Dracula, Terminal Mocha ...                                           │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘▄
┌─<graphs.label> ───────────────┐▄┌─<textSize.label> ─────────────┐▄┌─<mode.label> ────────────────┐▄
│ ┏━━━━━━┓ ┌──────┐ ┌──────┐    │ │ ■■■■■■▒▒▒▒▒   100%            │ │ ┏━━━━━━━━┓ ┌──────┐ ┌───────┐│
│ ┃ <a>  ┃ │ <b>  │ │ <c>  │    │ │ <help>                        │ │ ┃ System ┃ │ Dark │ │ Light ││
│ ┗━━━━━━┛ └──────┘ └──────┘    │ │                               │ │ ┗━━━━━━━━┛ └──────┘ └───────┘│
│ <help>                        │ │                               │ │ <help>                       │
└───────────────────────────────┘ └───────────────────────────────┘ └──────────────────────────────┘
```

Phone:

```
 SETTINGS
 [≡ Menu: Settings > UX          ]
┌LAYOUT ───────────────────────────┐
│ <help>                            │
│ ┌──┐_┌────────┐▄ ┌──┐_┌────────┐▄│
│ │ ▀▀▀▀▀▀▀▀▀▀  │  │ ▀▀▀▀▀▀▀▀▀▀  │ │
│ │ ▭▭▭ ▭▭▭ ■■  │  │ ▭▭▭ ▭▭▭ ■■  │ │
│ │ CLASSIC     │  │ BULLETIN    │ │
│ │ The current │  │ A dial-up … │ │
│ └─────────────┘  └─────────────┘ │
│ ┏━━┓_┏━━━━━━━━┓  ┌──┐_┌────────┐▄│
│ ┃ PIXEL       ┃  │ PHOSPHOR    │ │
│ ┃ ☻ ✓ <curr.> ┃  │ …           │ │
│ ┗━━━━━━━━━━━━━┛  └─────────────┘ │
└──────────────────────────────────┘▄
┌THEME ────────────────────────────┐
│ ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓ │
│ ┃ Pixel (Default)  ☻ ✓ <curr.> ┃ │
│ ┃ Dark  ■■■■■■                 ┃ │
│ ┃ Light ■■■■■■                 ┃ │
│ ┗━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┛ │
│ ┌──────────────────────────────┐▄│
│ │ Phosphor                     │ │
│ │ Dark  ■■■■■■                 │ │
│ │ Light ■■■■■■                 │ │
│ └──────────────────────────────┘ │
│ ...                               │
└──────────────────────────────────┘▄
┌<graphs.label> ───────────────────┐▄
┌<textSize.label> ─────────────────┐▄
┌<mode.label> ─────────────────────┐▄
```

## 5. Type

Two faces. The sheet argues for the second one: the Pixel face is the identity of the layout and it carries only short, large strings, where a 5 by 7 grid reads well. Everything a person reads at length or compares in a column stays monospace.

- **Mono (all data, all body):** `"JetBrains Mono Variable", ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace`. Already a dependency of the prototypes; no new one.
- **Pixel face (titles and big numbers only):** the 5 by 7 bitmap face of appendix A1, drawn at run time, not a font file. One component `PixelText`: it renders the real text in a visually hidden `span` (so it is read, found and copied as text) and beside it an `aria-hidden` inline `svg` with `shape-rendering="crispEdges"`, one `rect` per ink cell, `fill="currentColor"`. The cell size is the **scale** in CSS pixels and is always a whole number.

**Where the Pixel face is used, and nowhere else:** the product mark in the HUD; the page title; panel titles; step column heads of the Step board frame; tile values; rank and place numbers; the one-time code; layout names on cartridges; the percent of the text size control.

| Role                                            | Face  | Size                                     | Weight | Line height |
| ----------------------------------------------- | ----- | ---------------------------------------- | ------ | ----------- |
| Page title                                      | Pixel | scale 4 (28 px high); scale 3 on a phone | —      | 1 row       |
| Tile value                                      | Pixel | scale 4; scale 3 on a phone              | —      | 1 row       |
| Product mark, code                              | Pixel | scale 3 (21 px high)                     | —      | 1 row       |
| Panel title, column heads, rank, cartridge name | Pixel | scale 2 (14 px high)                     | —      | 1 row       |
| Lead sentence, result line                      | Mono  | 18 px                                    | 700    | 1.4         |
| Body, table cells                               | Mono  | 14 px (15 px on a phone)                 | 400    | 1.5         |
| Names, links in tables                          | Mono  | 14 px                                    | 600    | 1.5         |
| Labels, table heads, tile labels                | Mono  | 12 px, capitals, letter-spacing 0.08em   | 600    | 1.3         |
| Muted notes, credits                            | Mono  | 12 px                                    | 400    | 1.4         |

- **Text size setting.** Mono sizes scale with the setting as the shell does it. The Pixel scale steps by whole numbers: under 90% each scale drops by 1 (never below 2); at 125% and over each scale rises by 1.
- **A title that does not fit** (a long machine name on a phone) drops one scale step; at scale 2 it wraps between words. It is never cut.
- **Case.** The Pixel face has capitals only, so it shows every string in capitals; the hidden real text keeps the data's case. Mono labels and table heads are capitals by CSS (`text-transform`), never retyped. All other mono text keeps the data's case. Numbers in the mono face use tabular figures and are right-aligned in tables.

## 6. Space and shape

- **Unit:** 4 px. Scale: 4, 8, 12, 16, 24, 32, 48. Everything sits on the 4 px grid, sprites and shadows included.
- **Panel:** padding 16 px (12 px on a phone); 24 px between panels (16 px on a phone); 8 px between a panel head and its body.
- **Edges:** 2 px solid, `--t-border`. Inner dividers 2 px `--t-divider`. There is no 1 px line anywhere: a hairline is not a pixel look.
- **Corners:** no radius. Panels, plates, inputs and chips have **stepped corners**: a 4 px square cut from each corner, by `clip-path: polygon(...)`. Small things under 24 px high (keycaps, tick boxes) are plain squares.
- **Shadow:** hard, no blur: 4 px right and 4 px down, `--t-divider` (a `filter: drop-shadow(4px 4px 0 var(--t-divider))` on a wrapper, since `clip-path` cuts `box-shadow`). Plates and tiles that can be pressed have it; pressed or current has none and is moved 2 px right and down. Panels have it; things inside a panel have none, so depth is two levels and no more.
- **Box-drawing characters** are not used for frames (CSS draws them). Block characters are used for meters only: `█` filled and `░` free in the mono face, ten cells wide (six on a phone), followed by the numbers. A budget mark on a meter is a `▏` in `--t-text` at its cell.
- **Sprites:** 8 by 8 cells. Sizes: 16 px (scale 2, in tables and chips), 24 px (scale 3, bays), 32 px (scale 4, yard rows and panel heads), 64 px (scale 8, the head of the machine and runner screens). A sprite has 4 px of clear space around it.
- **Density:** comfortable. Table rows 36 px (40 px on touch), tiles 96 px high, plates 40 px.
- **Measure on wide screens:** the page is a twelve-column grid with 24 px gutters, centred, 1252 px wide at 1300, 1552 px at 1600 and 1792 px at 1920. Wide screens gain columns of content, not margins: the score row stays six across with wider tiles; the yard row gains a third meter position for the bays so each machine stays one line; Next to start and Best next change sit 7 and 5; the machine page's section index takes 2 columns and the sections 10, laid out two panels across from 1600 px for short sections (Facts beside Service, Disk beside Pool size). Body text never runs wider than 80 characters; a paragraph in a wide panel is capped by `max-width: 80ch`.
- **Tablet (768 px):** two columns of panels where a pair is named above; the score row three across; tables keep their columns except Jobs and Queue plan, which drop to the phone record form under 720 px of panel width.

## 7. Decoration and terminal feeling

Allowed, and how much:

- **Prompt and caret.** The command line shows `>` and a block caret (`█`, `--t-accent`), blinking 1000 ms steps, only while it has focus. `cli` chips start with `>`.
- **Key hints.** Keycaps: a plain square edge 2 px `--t-border`, `--t-bg-2` fill, a 2 px bottom edge in `--t-divider` (a tiny key shadow), the key in mono 12 px 600. Every menu plate carries its number keycap. They are part of the design, always visible on desktop.
- **Block meters.** As in section 6. A meter over its budget is drawn in `--t-problem` with `✗` and the words.
- **Dither.** One pattern: a 4 px checker of `--t-divider` on clear, `repeating-conic-gradient(var(--t-divider) 0 25%, transparent 0 50%) 0 0 / 8px 8px`. Used for: inert menu plates, the track of the wizard path and of the text size control, the strip under the step column heads, the free part of the timeline rows, a disabled tick box. Nowhere else, and never behind text that must be read (inert labels sit on a solid `--t-bg-1` chip over the dither).
- **Sprites.** One bot or object beside a state, a name or a title. Never a row of sprites as ornament, never a sprite larger than 64 px, never a background of sprites. The yard is the only place where many bots show, and there each one is data (one per held slot).
- **Not allowed:** gradients, glow, blur, scan lines, CRT curvature, rounded corners, drop shadows with blur, more than two inks in one sprite, any sound, any score or life counter, any animation that runs with no event (the two exceptions are the caret and the work frames of a bot whose job is running now).
- **Colour.** Flat fills only. Every colour is a `--t-*` variable. The sprite's first ink is `currentColor` (set by the state colour role on its wrapper); its second ink is `--t-bg-0`. Tints for hover are `color-mix(in srgb, var(--t-accent) 12%, var(--t-bg-1))`. Nothing in this layout needs a colour outside the theme set.

## 8. Motion

All motion is stepped (`steps()` timing), never eased: things jump in whole pixels. All of it is off under `prefers-reduced-motion`, replaced by the swap named in the last column.

| Event                                   | What moves                                                                                               | Duration                      | Reduced motion                        |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------- |
| A job is running                        | Its bot alternates `bot-work-a` and `bot-work-b`                                                         | 500 ms a frame, `steps(1)`    | `bot-work-a`, still                   |
| A job starts on a slot                  | The bay shows `bot-start` (the bot rises from the floor), then the work frames                           | 300 ms, once                  | The work pose at once                 |
| A job finishes                          | Its bot shows `bot-done` (success) or `bot-failed` (any other result), then the bay turns to `slot-free` | 600 ms, once                  | The bay is free at once               |
| A machine changes state                 | Its sprite and state cell swap                                                                           | 150 ms, `steps(2)` on opacity | A swap                                |
| A live number changes (a tile, the HUD) | The numeral swaps; a 2 px `--t-accent` underline shows under it and goes                                 | 400 ms                        | A swap, no underline                  |
| Any live event                          | The ticker bot in the status line plays the two work frames once                                         | 400 ms                        | Nothing                               |
| Press of a plate                        | It moves 2 px right and down and loses its shadow                                                        | 80 ms, `steps(2)`             | The same (it is feedback, not travel) |
| A wizard step is done                   | The bot walks to the next tile: the two `bot-load` frames, moving in 8 px steps                          | 480 ms in all                 | The bot stands on the next tile       |
| The save bar or a folded section opens  | It shows in two steps of height                                                                          | 120 ms, `steps(2)`            | It shows                              |
| Focus                                   | The focus ring is drawn at once                                                                          | 0                             | The same                              |
| Step board, Pool tree                   | As the shared parts do it (a card moves in under 600 ms, one at a time)                                  | the part's                    | the part's swap                       |

One travel at a time: when two events arrive in the same tick, the second starts when the first ends. A waiting job never moves.

## 9. States

A state is always three things together: the pose, a text glyph and the word from the data. Colour is the fourth and never alone. The word is the one the data gives (`ui.jobState`, `ui.machineState`, `ui.graph.runnerState`, `ui.severity`, a wizard progress status); the table shows the family.

| State                           | Pose (sprite)                                                       | Glyph | Words (examples from the data)                                      | Colour role                       |
| ------------------------------- | ------------------------------------------------------------------- | ----- | ------------------------------------------------------------------- | --------------------------------- |
| Running                         | `bot-work-a` / `bot-work-b`                                         | `●`   | running, busy, Busy                                                 | `--t-ok`                          |
| Starting                        | `bot-start`                                                         | `▸`   | starting                                                            | `--t-note`                        |
| Waiting                         | `bot-wait` (seated, three dots above)                               | `◷`   | waiting, Reserved, Needs you, Not taking jobs, Finishing jobs       | `--t-waiting` on `--t-waiting-bg` |
| Problem                         | `bot-problem` (arms out, two eyes)                                  | `✗`   | Problem, failure, timed out, lost, over its load budget             | `--t-problem` on `--t-problem-bg` |
| Failed (a thing that fell over) | `bot-failed` (toppled) with `spark`                                 | `✗`   | failed, failure                                                     | `--t-problem`                     |
| Done                            | `bot-done` (arms up, off the ground)                                | `✓`   | success, Taking jobs, Set, On, Done                                 | `--t-ok` on `--t-ok-bg`           |
| Cancelled                       | `bot-idle`                                                          | `⊘`   | cancelled                                                           | `--t-text-2`                      |
| Idle                            | `bot-idle`                                                          | `·`   | idle                                                                | `--t-text-2`                      |
| Offline                         | `bot-off` (a hollow shell) or `machine-off`                         | `○`   | Offline, offline                                                    | `--t-text-3`                      |
| Paused                          | `bot-paused` (two bars for an antenna)                              | `‖`   | PAUSED, Paused                                                      | `--t-info`                        |
| Note                            | `bot-idle`                                                          | `ⓘ`   | Note                                                                | `--t-note` on `--t-note-bg`       |
| Empty                           | `empty` (a bare floor tile), or `bot-done` where empty is good news | `·`   | the `empty` sentence of the section (`ui.empty.*`, `section.empty`) | `--t-text-2`                      |
| Loading                         | `bot-load-a` / `bot-load-b` (walking), 400 ms a frame               | `…`   | `ui.busy.loading` and the other `ui.busy` words                     | `--t-text-2`                      |
| Error                           | `bot-failed` with `spark`                                           | `!`   | the error sentence the screen gives, then `Try again`               | `--t-problem` on `--t-problem-bg` |

- A state cell in a table is `pose glyph word` in that order; in a chip it is `glyph word` (the pose is left out under 24 px of height).
- A tinted background (`*-bg`) is used behind the state cell or the one panel that carries the state, never behind a whole table row.
- An empty section is one panel with the sprite at 32 px, the sentence, and the section's one action if it has one. An empty lane in a board is one thin line (the part does it).
- Loading: the panel frame shows at once with its title; the body is the walking bot and the busy word. No skeleton shimmer.
- Disabled: the label in `--t-text-3` on the dither chip rule of section 7, `aria-disabled="true"`, no shadow, no press.
- Focus: a 2 px `--t-focus` outline, 2 px away from the element, square. It is the only outline of that colour.

## 10. Default theme

`src/layouts/pixel/theme.ts`, listed as `Pixel (Default)`. A warm cream ink on a deep moss night, with one coral accent; light is the same family as ink on cream paper. No other colour is written anywhere in the layout.

| Variable         | Dark      | Light     | Use                           |
| ---------------- | --------- | --------- | ----------------------------- |
| `--t-bg-0`       | `#0f1a17` | `#f4ecd8` | page                          |
| `--t-bg-1`       | `#16251f` | `#fbf6e8` | surface                       |
| `--t-bg-2`       | `#22392f` | `#e6d9b8` | raised, selected, header band |
| `--t-text`       | `#f2ead3` | `#23201c` | body text                     |
| `--t-text-2`     | `#b9c4ae` | `#4d463b` | muted text                    |
| `--t-text-3`     | `#98a594` | `#5f574a` | inactive text                 |
| `--t-border`     | `#6f8a78` | `#6e6450` | control border, strong line   |
| `--t-divider`    | `#2a4237` | `#d3c7a6` | quiet line, grid, dither      |
| `--t-accent`     | `#ff9966` | `#a83a18` | primary, links, current place |
| `--t-on-accent`  | `#1a0f08` | `#fff7e8` | text on an accent fill        |
| `--t-ok`         | `#6fdc8c` | `#1f6a35` | done, healthy, running        |
| `--t-ok-bg`      | `#173524` | `#d9e6c6` | tint                          |
| `--t-waiting`    | `#ffd166` | `#7a5200` | waiting, needs you            |
| `--t-waiting-bg` | `#3a3115` | `#f0deab` | tint                          |
| `--t-problem`    | `#ff7b8e` | `#a81f36` | problem, failed               |
| `--t-problem-bg` | `#3d1c24` | `#f2d5cc` | tint                          |
| `--t-note`       | `#7cc6ff` | `#1a5a8a` | note                          |
| `--t-note-bg`    | `#152f42` | `#d5e3e0` | tint                          |
| `--t-info`       | `#c9a2ff` | `#63389f` | second accent                 |
| `--t-focus`      | `#ffd166` | `#1a5a8a` | focus ring                    |

Contrast of text on its background (WCAG ratio; the floor is 4.5 for text, 3 for control edges):

| Pair                                           | Dark | Light |
| ---------------------------------------------- | ---- | ----- |
| `text` on `bg-0`                               | 14.8 | 13.8  |
| `text` on `bg-1`                               | 13.3 | 15.0  |
| `text` on `bg-2`                               | 10.3 | 11.6  |
| `text-2` on `bg-0`                             | 9.8  | 7.9   |
| `text-2` on `bg-1`                             | 8.8  | 8.6   |
| `text-2` on `bg-2`                             | 6.8  | 6.6   |
| `text-3` on `bg-0`                             | 6.9  | 6.0   |
| `text-3` on `bg-1`                             | 6.2  | 6.6   |
| `text-3` on `bg-2`                             | 4.8  | 5.1   |
| `accent` on `bg-0`                             | 8.5  | 5.4   |
| `accent` on `bg-1`                             | 7.6  | 5.9   |
| `accent` on `bg-2`                             | 5.9  | 4.6   |
| `ok` on `bg-0`                                 | 10.4 | 5.6   |
| `ok` on `bg-1`                                 | 9.3  | 6.1   |
| `ok` on `bg-2`                                 | 7.3  | 4.7   |
| `waiting` on `bg-0`                            | 12.3 | 5.9   |
| `waiting` on `bg-1`                            | 11.0 | 6.4   |
| `waiting` on `bg-2`                            | 8.6  | 4.9   |
| `problem` on `bg-0`                            | 7.2  | 6.1   |
| `problem` on `bg-1`                            | 6.4  | 6.7   |
| `problem` on `bg-2`                            | 5.0  | 5.1   |
| `note` on `bg-0`                               | 9.6  | 6.2   |
| `note` on `bg-1`                               | 8.6  | 6.8   |
| `note` on `bg-2`                               | 6.7  | 5.2   |
| `info` on `bg-0`                               | 8.6  | 6.9   |
| `info` on `bg-1`                               | 7.7  | 7.5   |
| `info` on `bg-2`                               | 6.0  | 5.8   |
| `ok` on `ok-bg`                                | 7.8  | 5.1   |
| `text` on `ok-bg`                              | 11.1 | 12.4  |
| `waiting` on `waiting-bg`                      | 8.9  | 5.2   |
| `text` on `waiting-bg`                         | 10.7 | 12.2  |
| `problem` on `problem-bg`                      | 6.1  | 5.2   |
| `text` on `problem-bg`                         | 12.6 | 11.7  |
| `note` on `note-bg`                            | 7.5  | 5.5   |
| `text` on `note-bg`                            | 11.5 | 12.3  |
| `on-accent` on `accent`                        | 9.0  | 6.0   |
| `on-accent` on `ok` (a filled state chip)      | 11.0 | 6.2   |
| `on-accent` on `waiting` (a filled state chip) | 13.1 | 6.5   |
| `on-accent` on `problem` (a filled state chip) | 7.6  | 6.8   |
| `on-accent` on `note` (a filled state chip)    | 10.2 | 6.9   |
| `on-accent` on `info` (a filled state chip)    | 9.0  | 7.6   |
| `bg-0` on `text` (inverse band)                | 14.8 | 13.8  |
| `border` on `bg-0` (edge, floor 3)             | 4.7  | 5.0   |
| `border` on `bg-1` (edge, floor 3)             | 4.2  | 5.4   |
| `border` on `bg-2` (edge, floor 3)             | 3.3  | 4.2   |
| `focus` on `bg-0` (ring, floor 3)              | 12.3 | 6.2   |
| `focus` on `bg-1` (ring, floor 3)              | 11.0 | 6.8   |
| `focus` on `bg-2` (ring, floor 3)              | 8.6  | 5.2   |

Lowest text ratio in the set: 4.6.

Decorations derive from the variables: the hard shadow and the dither are `--t-divider`; hover is `color-mix(in srgb, var(--t-accent) 12%, var(--t-bg-1))`; the second ink of every sprite is `--t-bg-0`; a pressed plate is `--t-accent` with `--t-on-accent`. A sprite is a graphic, so its floor is 3 to 1 against its background: every state colour above clears 4.5 on all three background steps, so it clears 3 as well. In a theme whose `--t-divider` is very close to `--t-bg-0` the hard shadow is faint; that is accepted, because the 2 px `--t-border` edge carries the shape.

## 11. What the coding agent must check by eye

Open every screen in the default theme, in one other dark theme and in one light theme, at 390, 768, 1300 and 1920 px, and look for these:

1. **Crisp pixels.** Every Pixel-face glyph and every sprite sits on whole CSS pixels at every size and text size step: no blurred or half-lit cell, no gap between cells, at device scale 1 and 2.
2. **The face reads.** The page title, the tile values and the panel titles can be read at arm's length; `0` and `O`, `1` and `I`, `5` and `S`, `8` and `B` can be told apart. A long title wrapped or dropped a scale and was not cut.
3. **It is still text.** Selecting a page title with the mouse and searching the page for it both work; a screen reader reads it once, not letter by letter.
4. **The bot is not a known character.** Look at each pose at 64 px. If it recalls a figure of any existing game, change the sprite.
5. **Pose and word agree** on every row of Jobs, every bay of the yard and every wizard state; no pose shows without its glyph and word.
6. **Setup is still.** On Machines, the machine page, Pool setup and the wizard nothing moves but the wizard's own bot, no bay holds a bot, and no job name shows.
7. **Nothing twice.** Overview shows the machines once (the yard). Pool > Overview does not show the Running table open under the Step board.
8. **Shadows do not pile up.** Two levels only (panel, and a plate or tile on the page). Nothing inside a panel has a shadow. No shadow is cut off by a neighbour or by the window edge at 360 px.
9. **Stepped corners are whole** on every panel, plate and input in both modes; the 2 px edge follows the step (no missing corner pixel, no diagonal).
10. **The foot covers nothing.** Scroll each screen to its end: the last row, the primary button and the save bar are fully above the command line. On a phone the pinned primary button sits above the status line and the last row is still reachable.
11. **Phone.** No sideways scroll at 360 px on any screen or wizard state; every tap target is at least 40 px high; the wizard path as a column shows all five names in full; the join command wraps.
12. **Wide.** At 1920 px no panel is a narrow strip beside empty space, the yard rows are one line each, and no paragraph is wider than 80 characters.
13. **Themes.** In Terminal btop (dark) and Solarized (light) the inert menu plates are still readable on their dither, the pressed plate is clearly the current one, and the state colours of the bots can be told apart together with their glyphs.
14. **The wizard** in first run, running, done, failed and done after reload: later tiles cannot be pressed; Stop is there while it runs; the busy button is disabled and says so; done leads with the result.
15. **Reduced motion.** With it on, nothing animates: bots are still, the caret is solid, the wizard bot stands on its tile.

The human check no test can make: the page looks like one cartridge screen with its siblings; the bots make the state faster to read, not slower; the next action is the obvious one.

## Appendix A. Bitmaps

The specimen `design/pixel/specimen.png` shows the face and every sprite as drawn from these tables in the default dark theme.

### A1. The Pixel face (5 by 7, one row per line, `#` is ink)

Advance is 6 cells (5 plus 1 gap); a space is 4 cells. Lower-case input is drawn with the upper-case glyph. A character not in the table is drawn in the mono face at the same height.

```
0       1       2       3       4       5       6       7
.###.   ..#..   .###.   ####.   ...#.   #####   .###.   #####
#...#   .##..   #...#   ....#   ..##.   #....   #....   ....#
#..##   ..#..   ....#   ....#   .#.#.   ####.   #....   ...#.
#.#.#   ..#..   ...#.   .###.   #..#.   ....#   ####.   ..#..
##..#   ..#..   ..#..   ....#   #####   ....#   #...#   ..#..
#...#   ..#..   .#...   ....#   ...#.   #...#   #...#   ..#..
.###.   .###.   #####   ####.   ...#.   .###.   .###.   ..#..

8       9       A       B       C       D       E       F
.###.   .###.   .###.   ####.   .####   ####.   #####   #####
#...#   #...#   #...#   #...#   #....   #...#   #....   #....
#...#   #...#   #...#   #...#   #....   #...#   #....   #....
.###.   .####   #####   ####.   #....   #...#   ####.   ####.
#...#   ....#   #...#   #...#   #....   #...#   #....   #....
#...#   ....#   #...#   #...#   #....   #...#   #....   #....
.###.   .###.   #...#   ####.   .####   ####.   #####   #....

G       H       I       J       K       L       M       N
.####   #...#   #####   ..###   #...#   #....   #...#   #...#
#....   #...#   ..#..   ...#.   #..#.   #....   ##.##   ##..#
#....   #...#   ..#..   ...#.   #.#..   #....   #.#.#   #.#.#
#.###   #####   ..#..   ...#.   ##...   #....   #.#.#   #.#.#
#...#   #...#   ..#..   ...#.   #.#..   #....   #...#   #..##
#...#   #...#   ..#..   #..#.   #..#.   #....   #...#   #...#
.####   #...#   #####   .##..   #...#   #####   #...#   #...#

O       P       Q       R       S       T       U       V
.###.   ####.   .###.   ####.   .####   #####   #...#   #...#
#...#   #...#   #...#   #...#   #....   ..#..   #...#   #...#
#...#   #...#   #...#   #...#   #....   ..#..   #...#   #...#
#...#   ####.   #...#   ####.   .###.   ..#..   #...#   #...#
#...#   #....   #.#.#   #.#..   ....#   ..#..   #...#   .#.#.
#...#   #....   #..#.   #..#.   ....#   ..#..   #...#   .#.#.
.###.   #....   .##.#   #...#   ####.   ..#..   .###.   ..#..

W       X       Y       Z       .       ,       :       -
#...#   #...#   #...#   #####   .....   .....   .....   .....
#...#   #...#   #...#   ....#   .....   .....   .##..   .....
#...#   .#.#.   .#.#.   ...#.   .....   .....   .##..   .....
#.#.#   ..#..   ..#..   ..#..   .....   .....   .....   #####
#.#.#   .#.#.   ..#..   .#...   .....   .##..   .##..   .....
##.##   #...#   ..#..   #....   .##..   .##..   .##..   .....
#...#   #...#   ..#..   #####   .##..   .#...   .....   .....

/       %       $       >       (       )       +       #
....#   ##..#   ..#..   #....   ...#.   .#...   .....   .#.#.
....#   ##..#   .####   .#...   ..#..   ..#..   ..#..   .#.#.
...#.   ...#.   #.#..   ..#..   .#...   ...#.   ..#..   #####
..#..   ..#..   .###.   ...#.   .#...   ...#.   #####   .#.#.
.#...   .#...   ..#.#   ..#..   .#...   ...#.   ..#..   #####
#....   #..##   ####.   .#...   ..#..   ..#..   ..#..   .#.#.
#....   #..##   ..#..   #....   ...#.   .#...   .....   .#.#.

?       !       '
.###.   ..#..   ..#..
#...#   ..#..   ..#..
....#   ..#..   .#...
...#.   ..#..   .....
..#..   ..#..   .....
.....   .....   .....
..#..   ..#..   .....

```

### A2. The sprites (8 by 8, `#` is ink in `currentColor`, `o` is the second ink `--t-bg-0`, `.` is clear)

```
bot-idle     bot-work-a   bot-work-b   bot-start    bot-wait     bot-problem
...#....     ...#....     ...#....     ........     .#.#.#..     ...#....
.######.     .######.     .######.     ........     .######.     .######.
.#oooo#.     .#oooo#.     .#oooo#.     ........     .#oooo#.     .#o##o#.
.######.     .######.     .######.     ...#....     .######.     ########
..####..     #.####..     ..####.#     .######.     ..####..     ..####..
.######.     .######.     .######.     .#oooo#.     .######.     ..####..
..####..     ..####.#     #.####..     .######.     .##..##.     ..####..
..#..#..     ..#..#..     ..#..#..     ########     ........     ..#..#..

bot-done     bot-off      bot-failed   bot-paused   bot-load-a   bot-load-b
#..#...#     ...#....     ........     ..#.#...     ...#....     ...#....
########     .######.     ........     .######.     .######.     .######.
.#oooo#.     .#....#.     ..#.###.     .#oooo#.     .#oooo#.     .#oooo#.
.######.     .######.     #####o#.     .######.     .######.     .######.
..####..     ..#..#..     .####o##     ..####..     ..####..     ..####..
..####..     .#....#.     .####o#.     .######.     .######.     .######.
..#..#..     ..####..     #####o#.     ..####..     ..####..     ..####..
........     ..#..#..     ..#.###.     ..#..#..     ..#...#.     .#...#..

machine      machine-off  crate        slot-free    tag          hut
########     ########     ........     ##....##     ........     ...##...
#oooooo#     #......#     ########     #......#     ..######     ..####..
########     #......#     #.#..#.#     ........     .#######     .######.
#o#o####     #......#     ########     ........     ##o#####     ########
########     #......#     #.#..#.#     ........     .#######     .#o##o#.
#oooooo#     #......#     #.#..#.#     ........     ..######     .######.
########     ########     ########     #......#     ........     .##oo##.
.#....#.     .#....#.     ........     ##....##     ........     .##oo##.

flag         spark        empty
.#......     #..#..#.     ........
.#####..     .#.#.#..     ........
.######.     ..###...     ........
.#####..     #######.     ........
.#......     ..###...     ........
.#......     .#.#.#..     ...#....
.#......     #..#..#.     .#.#.#..
###.....     ........     ########

```

How each sprite is used: `bot-*` are the poses of section 9; `machine` and `machine-off` stand for a machine (online or not); `slot-free` is an empty bay; `crate` is a waiting job in a numbered line (Next to start, Queue plan on a phone); `tag` is a routing label; `hut` is a repository; `flag` marks a finished wizard step; `spark` sits beside a failure; `empty` is the bare floor of an empty section.
