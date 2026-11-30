# Bento (design sheet, LOOK79)

Design: Fable 5.2 · Code: Sonnet 5.5

Read with `V3-BRIEF.md`. Where this sheet is silent, pick the plainest option. Every visible word comes from `src/data.ts` and `src/pages.ts`; the wireframes below use those words and name the data key where it is not obvious. Glyphs and numbers are free.

## 1. Name, slug, one line

- **Name:** Bento. **Slug:** `bento`.
- **One line:** the pool served on a tray: every fact sits in its own soft, rounded tile, and the size and fill of a tile say how much it matters, so the eye lands on the biggest, tinted tile first and reads terminal type inside it.
- **Unmistakable at a glance because:** there is not one line on the page. No borders, no rules, no boxes drawn with strokes: only rounded tiles of mixed sizes on a darker tray, separated by an even 12 px gap, with one tinted tile per screen. Every other layout of rounds one to three draws lines (panes, frames, tables, rings, gates); Neon has rounded cards but outlines and glows them, and all its cards are one size.
- **Where it sits:** serious, modern-cool. Not vintage: no scan lines, no ANSI, no box-drawing frames. The terminal lives inside the tiles: a prompt, a caret, mono type, block meters, the `crsp` command at the foot of a tile.
- **Not a copy of a known product.** The tile grid is a general pattern; the tile anatomy (head line, body, command foot), the size-means-weight rule and the action tile are this layout's own.

### The three ideas the coder must not lose

1. **Size is weight.** Each screen has exactly one lead tile (the biggest, tinted). Small square tiles hold one number. Nothing is the same size as its neighbour unless the two are a set (the four counts, the machines).
2. **Fill is state.** A tile is filled with a tone, never outlined: plain (`bg-1`), lead (accent tint), needs you (`waiting-bg`), problem (`problem-bg`), done (`ok-bg`), note (`note-bg`). The head line always carries the glyph and the word too.
3. **The primary action is a tile.** One per screen, filled solid with the accent (`Add a machine`, `Review the first change`, the wizard's Next). It is a button the size of a small tile, so "what do I do here" is answered by the one bright tile.

## 2. The frame

The frame is made of tiles too; it is the first rows of the tray.

### Parts

| Part             | What it holds                                                                                                                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Brand tile**   | `nav.header.product`, under it the status line: glyph + `nav.header.status`, glyph + `nav.header.live`.                                                                                                                             |
| **Menu tile**    | The seven areas (`nav.areas`) as text segments in one row. The current one is a pill filled `bg-2` with an accent 2 px underline inside the pill and `aria-current="page"`. Inert items: `text-3`, `aria-disabled`.                 |
| **Command tile** | The command line: `❯`, a block caret, the placeholder `ui.shell.commandsSearch`, and at the right the keycap `Ctrl+K`. Press or focus opens the palette. Next to it the user chip (`nav.header.login`, `nav.header.role`).          |
| **Place tile**   | Line 1, the prompt: `crsp ❯ <area> ❯ <sub-page>` then the trail (`nav.trail`) as further `❯` steps, each a link. Line 2: the page title (`pages[screen].title`), 28 px. Line 3: the lead. Right side: the sub-page row (`nav.sub`). |
| **Sub-page row** | Inside the place tile, pills in one wrapping row; current pill filled `bg-2`, accent text. Never a second menu bar.                                                                                                                 |
| **Action tile**  | The one primary action of the screen, solid accent, at the right end of the place row. Absent when the screen has none.                                                                                                             |
| **Keys tile**    | `nav.keys` as keycaps with their words (`/ search`, `Enter open`, `? keys`, `j / k Move`). Static, last row of the tray. Never fixed over content.                                                                                  |
| **Data-as-of**   | `ui.asOfLabel` + `data.asOf`, in the keys row, right.                                                                                                                                                                               |
| **Palette**      | A centred tile (max 640 px, radius 20 px) over a dimmed tray: the command line on top, then `nav.commands` as rows with the hint word at the right. Inert rows show `ui.shell.notBuilt`. Empty search: `ui.shell.commandsEmpty`.    |
| **Status line**  | There is no separate status bar. The pool status lives in the brand tile; a board's status line lives in the head of its tile.                                                                                                      |
| **Command echo** | The foot of a tile shows the read-only command that reads the same thing (`cli` strings) as `❯ crsp job list` in `text-3`, with `ui.actions.copy` shown on hover and focus. No foot when `cli` is null.                             |

The tray leaves 72 px of empty space at its bottom so the shell's review bar never covers a tile.

### The tray grid

| Width   | Columns | Gap   | Side padding | Tile radius | Frame rows                                                                                             |
| ------- | ------- | ----- | ------------ | ----------- | ------------------------------------------------------------------------------------------------------ |
| 360/393 | 2       | 8 px  | 12 px        | 14 px       | Row 1: menu button tile (2). Row 2: place tile (2), no sub-row (it is in the menu sheet). Action tile. |
| 768     | 6       | 12 px | 20 px        | 16 px       | Row 1: brand (3), command (3). Row 2: menu (6). Row 3: place (6, or 4 + action 2).                     |
| 1024    | 8       | 12 px | 24 px        | 16 px       | Row 1: brand (3), command (5). Row 2: menu (8). Row 3: place (6 + action 2, or 8).                     |
| 1300    | 12      | 12 px | 28 px        | 18 px       | Row 1: brand (3), menu (6), command (3). Row 2: place (9 + action 3, or 12).                           |
| 1600    | 16      | 12 px | 32 px        | 18 px       | As 1300 on the left 12 columns; the right 4 columns are the **side stack** (see below). Brand widens.  |
| 1920    | 16      | 16 px | 40 px        | 20 px       | As 1600. The tray is capped at 1840 px and centred.                                                    |

- The tray is one CSS grid per screen with named areas per breakpoint. Rows are `auto`: every tile in a row stretches to the tallest, so tile edges always line up. No masonry, no absolute positions.
- **Side stack (1600 and up):** each screen names which tiles move into the right four columns (`side:` in section 3). They stack there, top-aligned, and stay in view (`position: sticky` under the frame) while the main twelve columns scroll. Under 1600 they return to the place the wireframe gives them. This is how a wide window is used: more tiles side by side, never wider text.
- Row 1 of the frame is sticky at 768 px and up (56 px tall, on a `bg-0` strip so tiles scroll under it cleanly).
- Phone: nothing is fixed at the bottom (the review bar lives there).

### Desktop frame, 1300 px

```
 tray (bg-0)
 ╭ brand ───────────────╮ ╭ menu ──────────────────────────────────────────╮ ╭ command ───────────────╮
 │ CI Runners Shared Pool│ │ (Overview) Setup  Pool  Doctor  Analytics       │ │ ❯ ▍Search areas, it…   │
 │ ✓ 4 of 5 online ● live│ │            Settings  Help                       │ │        [Ctrl+K] demo-ad│
 ╰──────────────────────╯ ╰────────────────────────────────────────────────╯ ╰────────────────────────╯
 ╭ place ───────────────────────────────────────────────────────────────────╮ ╭ action (accent) ───────╮
 │ crsp ❯ setup ❯ machines                                                   │ │                        │
 │ Setup                              Summary (Machines) Runners  Images and │ │   + Add a machine      │
 │ <lead sentence>                    caches  Size and backends  Pool setup  │ │                     ↵  │
 ╰──────────────────────────────────────────────────────────────────────────╯ ╰────────────────────────╯
   … the screen's tiles …
 ╭ keys ────────────────────────────────────────────────────────────╮ ╭ data as of ──────────────────╮
 │ [/] search   [Enter] open   [?] keys   [j / k] Move               │ │ Data as of 2026-11-29 14:32  │
 ╰──────────────────────────────────────────────────────────────────╯ ╰──────────────────────────────╯
```

(The wireframes draw tile edges with thin lines so the tiles can be told apart in text. On screen a tile has no stroke: it is a filled, rounded shape.)

### Phone frame, 360 px

```
╭────────────────────────────────╮
│ ☰ Menu: Overview   ◷ 2   ❯     │  one tile, 48 px: Menu button (wide),
╰────────────────────────────────╯  Needs you count (link), command button
╭────────────────────────────────╮
│ crsp ❯ pool ❯ jobs             │  place tile
│ Pool                           │
│ <lead, at most three lines>    │
╰────────────────────────────────╯
╭ action (accent), 48 px ────────╮
│ + Add a machine              ↵ │
╰────────────────────────────────╯
```

- **Menu sheet (phone):** opens as a full-screen tray. Top tile: brand and status, with `ui.shell.menuClose`. Then the seven areas as half-width tiles, two per row (the seventh is full width). The current area tile is full width and lists its sub-pages as rows 44 px high; the current sub-page has the accent mark. Then the keys tile and the user tile.
- The Needs you count in the phone frame is `◷` + the number of `data.needsYou`, labelled `ui.shell.needsYou`; it opens Overview. With nothing waiting it shows `✓` and no number.
- 768 and 1024: the menu tile is its own row, so all seven areas show with 44 px targets; the brand tile shows the status line beside the name.

### Focus and keys

- `j` / `k` move the focus from tile to tile in reading order; `Enter` opens the tile's link; inside a list tile the arrow keys move by row. `/` puts the caret in the command tile; `?` opens the keys in the palette tile.
- Focus ring: 2 px `--t-focus`, 3 px outside the tile, following its radius. A focused tile also lifts one tone (`bg-2`).
- Skip link target: the first tile after the place tile.

## 3. Every screen

How to read a map: each line is a grid row at 1300 px (12 columns); the number after a name is its column span. `side:` lists the tiles that move into the side stack at 1600 px and up. At 1024 (8 columns) and 768 (6 columns) the tiles keep their order and take the spans in brackets `[8-col, 6-col]`; where no bracket is given a tile is full width. On a phone a tile is full width (2) unless marked `½`.

**Tile anatomy, used everywhere:**

```
╭──────────────────────────────────────╮
│ ◷ queue plan                      7  │  head: state glyph, title (lower case), count at the right
│                                      │
│  body: mono, 13 px                   │
│                                      │
│ ❯ crsp job list             Open  →  │  foot: command echo left, the tile's one link right
╰──────────────────────────────────────╯
```

A **number tile** is the small square: label on top, the numeral at 40 px (56 px for the lead), the link as the whole tile.

A **list tile** holds rows, never a ruled table: a row is a line of aligned mono columns, 40 px high (44 on a phone), with a `bg-2` rounded well on hover, focus and selection. The column heads are one `text-3` line. It is still a real `table` in the markup. On a phone each row restacks: name line, then `label value` pairs, two per line.

### overview (Overview)

**Leads:** Needs you. It is the lead tile, filled `waiting-bg` (or `ok-bg` with `ui.empty.needsYou` when nothing waits, and then it shrinks to one row high and the Step board becomes the lead).

**Order:** Needs you, the four counts, Where the jobs are (Step board, scope `overview`), Next to start, Machines, Best next change, the two savings, Routing labels, Jobs over time.

```
1300 px
╭ ◷ needs you ──────────────────── 2 ╮ ╭ running ────╮ ╭ starting ───╮
│ build-linux-03 is offline since     │ │ ▸           │ │ ▹           │
│ 2026-11-28 22:14. Open it to bring  │ │  8          │ │  1          │
│ it back.                    Open →  │ ╰─────────────╯ ╰─────────────╯
│ octo/infra waits for a runner with  │ ╭ queued ─────╮ ╭ no runner f.╮
│ the label pool-infra. …     Open →  │ │ ◷           │ │ ✗           │
│ ✗ doctor 4                 Open →   │ │  11         │ │  5          │
╰─────────────────────────────────────╯ ╰─────────────╯ ╰─────────────╯
  needs you 6 (two rows high)             four number tiles, 3 each, two rows of two

╭ where the jobs are ─────────────────────────────────╮ ╭ next to start ──── 3 ╮
│ <status line of the board>                          │ │ 1 e2e (chromium)     │
│ Queued │Finding a…│Waiting f…│Start…│Running│Finish.│ │   ◷ waits… 14:36     │
│ <StepBoard scope="overview" bare>                   │ │ 2 deploy check       │
│                                                     │ │   ◆ Reserved 14:39   │
╰─────────────────────────────────────────────────────╯ │ ❯ …   Open the queue…│
  step board 8                                          ╰──────────────────────╯  next 4

╭ build-linux-01 ───────╮ ╭ build-linux-02 ───────╮ ╭ win-build-01 ─────────╮
│ ▸ Busy   8 CPU/24 GiB │ │ ✗ over its load budget│ │ ✓ Taking jobs         │
│ CPU ▰▰▰▰▰▰▱▱▱▱ 5 of 8 │ │ CPU ▰▰▰▰▰▰▰▰▰▱ 5.5/6  │ │ CPU ▰▰▰▱▱▱▱▱▱▱ 2.1/6  │
│ Mem ▰▰▰▰▰▰▱▱▱▱ 14.9/24│ │ Mem ▰▰▰▰▰▰▰▰▰▰ 18.2/20│ │ Mem ▰▰▰▱▱▱▱▱▱▱ 5.6/16 │
╰───────────────────────╯ ╰───────────────────────╯ ╰───────────────────────╯
╭ mac-mini-01 ──────────╮ ╭ build-linux-03 ───────╮ ╭ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ╮
│ ◌ Not taking jobs     │ │ ○ Offline             │ ┆  + Add a machine      ┆
│ …                     │ │ …                     │ ┆                       ┆
╰───────────────────────╯ ╰───────────────────────╯ ╰ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ┄ ╯
  machine tiles 4 each; the last cell of the set is the ghost tile (dashed, the addLink)

╭ best next change ─────────────╮ ╭ minutes s.╮ ╭ money sav.╮ ╭ routing labels ───╮
│ Jobs wait a median of 4 min…  │ │ 1 384 min │ │ $11.07    │ │ pool-main  linux  │
│ Saves about 190 min a week    │ │           │ │ estimate  │ │ macos  windows …  │
│ Open it in Analytics > Sugg. →│ ╰───────────╯ ╰───────────╯ ╰───────────────────╯
╰───────────────────────────────╯   best next 5, savings 2 + 2, routing 3
╭ jobs over time ────────────────────────────────────────────────────────────────╮
│ <timeline, 12, folded to the machines that have a span; Show as table>         │
╰────────────────────────────────────────────────────────────────────────────────╯
side: needs you, next to start, best next change   (main then starts with the four counts in one row, 3 each)
```

- 1024 / 768: needs you `[8, 6]`; counts `[2 each, 3 each in two rows]`; step board `[8, 6]`; next to start `[4, 6]` beside best next `[4, 6]`; machines `[4 each (two per row), 3 each]`; savings `[2 each, 3 each]`; routing `[4, 6]`; timeline full.
- The machine tile shows the state word only when the data gives one (`OverviewCard.status`). A machine with a problem is filled `problem-bg`; offline or not taking jobs is filled plain with `text-2` content. The set keeps its order (identity), never sorts by state.
- The ghost tile is the only dashed shape in the layout: a `divider` dashed 1.5 px outline, no fill. If the set fills its row exactly, the ghost tile takes a new row at the width of one machine tile.
- Rule 2: the Step board tile shows no machine cards and the machines set shows no jobs.

```
360 px
╭ ◷ needs you ─────────────── 2 ╮
│ build-linux-03 is offline     │
│ since 2026-11-28 22:14. …     │
│                       Open →  │
│ octo/infra waits for a runner │
│ …                     Open →  │
╰───────────────────────────────╯
╭ running ─────╮ ╭ starting ────╮   ½ + ½
│ ▸  8         │ │ ▹  1         │
╰──────────────╯ ╰──────────────╯
╭ queued ──────╮ ╭ no runner f. ╮
│ ◷  11        │ │ ✗  5         │
╰──────────────╯ ╰──────────────╯
╭ where the jobs are ───────────╮
│ <StepBoard overview, phone    │
│  form of the part>            │
╰───────────────────────────────╯
╭ next to start ───────────── 3 ╮
╰───────────────────────────────╯
╭ build-linux-01 ───────────────╮   machines, one per row
╰───────────────────────────────╯
 … ghost tile, best next change,
╭ minutes s. ──╮ ╭ money saved ─╮   ½ + ½
╰──────────────╯ ╰──────────────╯
 routing labels, jobs over time (Show as table is the default on a phone)
```

### machines (Setup > Machines)

Setup: no live jobs, no queue, no load now. **Leads:** the one list. **Order:** search, state chips, the list. Action tile: `machinesList.primary` (Add a machine).

```
1300 px
╭ / search ─────────────────────╮ ╭ state ───────────────────────────────────────────╮
│ ❯ ▍<machinesList.search>      │ │ (All 5)  Online 3  Finishing jobs 0  Not taking 1 │
╰───────────────────────────────╯ ╰──────────────────────────────────────────────────╯
  search 4                          chips 8
╭ machines ─────────────────────────────────────────────────────────────────── 5 ╮
│ Machine          System        Pool size                 Load budget  State    │
│ build-linux-01   Linux amd64   CPU ▰▰▰▰▰▱▱▱▱▱ 8 of 16     80%          ✓ Online │
│                                Mem ▰▰▰▰▱▱▱▱▱▱ 24 of 64 GiB        Change the… →│
│ build-linux-02   Linux amd64   CPU ▰▰▰▰▰▰▰▱▱▱ 6 of 8      75%          ✓ Online │
│                                Mem ▰▰▰▰▰▰▱▱▱▱ 20 of 32 GiB        Change the… →│
│ mac-mini-01      macOS arm64   not set                    70%          ◌ Not ta…│
│ …                                                                              │
│ ❯ crsp machine list                                      <machinesList.countText>│
╰────────────────────────────────────────────────────────────────────────────────╯
side: none (the list takes all 16 columns; its rows gain room, the meters widen to 16 segments)
```

- One list, one row per machine: machine, system, pool size as two small meters with their numbers, load budget, state, and the action `Change the pool size`. No card per machine anywhere.
- A row is two text lines high (56 px). The action is a text link at the end of the row, 40 px target.
- Empty: the list tile holds `machinesList.empty` and the ghost tile `+ Add a machine` inside it.

```
360 px
╭ ❯ ▍search ────────────────────╮
╰───────────────────────────────╯
╭ (All 5) Online 3 Finishing 0 …╮   chips wrap, 40 px each
╰───────────────────────────────╯
╭ machines ────────────────── 5 ╮
│ build-linux-01      ✓ Online  │
│ Linux amd64    budget 80%     │
│ CPU ▰▰▰▰▰▱▱▱▱▱ 8 of 16        │
│ Mem ▰▰▰▰▱▱▱▱▱▱ 24 of 64 GiB   │
│ Change the pool size →        │
│ ─ ─ ─ (a 12 px gap, no rule)  │
│ build-linux-02      ✓ Online  │
│ …                             │
╰───────────────────────────────╯
```

### machine (Setup > Machines > one machine)

Setup: settings and the actions that change them; no jobs. **Leads:** Pool size (the tile the list's action lands on): lead tile, accent tint. **Order:** the nine sections in the real order, as nine tiles of mixed sizes, under a jump tile.

```
1300 px
╭ jump ──────────────────────────────────────────────────────╮ ╭ ⏸ Stop new jobs ╮
│ 1 Facts 2 Uptime 3 Service 4 When it works 5 Backends      │ │ <machinePage.hint>│
│ 6 Budget and slots 7 Disk 8 Pool size 9 Remove crsp        │ ╰──────────────────╯
╰────────────────────────────────────────────────────────────╯   jump 9, stop 3
╭ 1 facts ───────────────╮ ╭ 8 pool size (lead) ────────────────────────────────╮
│ label ········· value  │ │ CPU    [ 8 ] of 16      ▰▰▰▰▰▱▱▱▱▱                 │
│ label ········· value  │ │ Memory [ 24 ] of 64 GiB ▰▰▰▰▱▱▱▱▱▱                 │
│ …                      │ │ <help text>                                        │
╰────────────────────────╯ ╰────────────────────────────────────────────────────╯
  facts 4 (two rows high)     pool size 8
                           ╭ 6 budget and slots ──────╮ ╭ 3 service ────────────╮
                           │ fields, a switch         │ │ facts, a button       │
                           ╰──────────────────────────╯ ╰───────────────────────╯
                             budget 4                     service 4
╭ 4 when it works ───────╮ ╭ 5 backends ──────────────╮ ╭ 7 disk ───────────────╮
│ choice (radio rows)    │ │ checks with help         │ │ tiles + facts         │
╰────────────────────────╯ ╰──────────────────────────╯ ╰───────────────────────╯
  4 + 4 + 4
╭ 2 uptime ──────────────────────────────────────────────────────────────────────╮
│ the table, first 6 rows; See all opens the rest in place                       │
╰────────────────────────────────────────────────────────────────────────────────╯
╭ 9 remove crsp (problem-bg) ────────────────────────────────────────────────────╮
│ <text>                                                        [ danger button ]│
╰────────────────────────────────────────────────────────────────────────────────╯
side: jump (as a vertical list), stop new jobs, save bar
```

- The numbers 1 to 9 stay on the tiles in the real order even though the tray places Pool size early: the jump tile and the tab order follow the numbers; only the visual place changes. On a phone and at 768 px the tiles are in plain numeric order, with Pool size still tinted.
- The jump tile is sticky under the frame; the current section's chip is filled `bg-2`.
- Blocks: `facts` are leader lines (`label ····· value`, dots in `text-3`); `field` is a mono input in a `bg-0` well, radius 10 px, 40 px high; `switch` is a two-cell pill; `choice` is radio rows; `check` is a square mark `▣` / `□` with its word; `tiles` are number tiles nested at radius 10 px on `bg-2`; `table` is a list; `button` is a pill, danger in `problem`.
- **Save bar:** when a field changes, a tile slides in at the bottom of the main column, sticky 80 px above the window bottom: `saveBar.unsaved`, `saveBar.cancel`, and `saveBar.save` as the accent button. It is the action tile of this screen and exists only while something is unsaved.
- `Stop new jobs` is a quiet tile (plain fill) with the hint under the word. It is a setting, not a live view.

```
360 px
╭ jump: 8 Pool size ▾ ──────────╮   one 44 px tile that opens the nine as a list
╰───────────────────────────────╯
╭ ⏸ Stop new jobs ──────────────╮
╰───────────────────────────────╯
╭ 1 facts ──────────────────────╮
│ label                         │   leader lines restack: label over value
│   value                       │   when a pair is longer than 30 characters
╰───────────────────────────────╯
╭ 2 uptime ──── 6 of 50 See all ╮
╰───────────────────────────────╯
 3 … 7
╭ 8 pool size (lead) ───────────╮
╰───────────────────────────────╯
╭ 9 remove crsp ────────────────╮
╰───────────────────────────────╯
```

### pool (Pool > Overview)

Pool: watching. **Leads:** the view tile, which holds the Pool tree (default) or the Step board. **Order:** counts, the view tile, Queue plan, Running, Machines (live), Routing labels in use.

```
1300 px
╭ running ─╮ ╭ starting ╮ ╭ queued ──╮ ╭ no runne.╮   four number tiles, 3 each, one row
╰──────────╯ ╰──────────╯ ╰──────────╯ ╰──────────╯
╭ the pool as a map (lead) ────────── View (Tree) Board Table ── ⏸ Pause ────────╮
│ <PoolTree env> : demand tree │ gutter │ supply tree                            │
│ or <StepBoard scope="overview"> when View is Board                             │
╰────────────────────────────────────────────────────────────────────────────────╯
╭ ◷ queue plan ─────────────────────────────── 11 ╮ ╭ ▸ running ───────────── 8 ╮
│ #  Job             Why it waits      Start      │ │ Job          Where  Time  │
│ 1  e2e (chromium)  waits for a slot  14:36      │ │ unit (node…) L1 #1  2 m 41│
│ 2  terraform plan  no runner… ◷ Needs you       │ │ …                         │
│ ❯ …                      Open the queue plan →  │ ╰───────────────────────────╯
╰─────────────────────────────────────────────────╯   queue plan 7, running 5
╭ machines ─────────────────────────────────── 5 ╮ ╭ routing labels in use ──── ╮
│ Machine  State  Slots  Now  (why, when not ta…) │ │ Label  Jobs  Runners      │
╰─────────────────────────────────────────────────╯ ╰───────────────────────────╯
  machines 7, routing 5
side: the part's details pane (as a tile: `ui.graph.pane.title`), running
```

- The view tile has no inner padding for the part: the part's own frame is restyled to no border and the tile's radius; its view switch and Pause sit in the tile head. The switch offers Tree, Board and Table; the choice is remembered. The part's side pane renders in the side stack at 1600 px and up, as an overlay tile at the right edge from 1100 to 1599 px, and as the part's own sheet under 1100 px.
- When paused the tile head shows `‖ PAUSED` and the held count, filled `note-bg`; it stays until resumed.
- A queue row that needs you is filled `waiting-bg` across the row (rounded well) and says `◷ Needs you`.
- Rule 2: the counts are number tiles here and nowhere else on this screen; the Board view's column heads give totals per step, which are different numbers (six steps), so the board is offered as a view, not shown next to the tree.

```
360 px
╭ running ─────╮ ╭ starting ────╮
╰──────────────╯ ╰──────────────╯
╭ queued ──────╮ ╭ no runner f. ╮
╰──────────────╯ ╰──────────────╯
╭ the pool as a map ──── ⏸ Pause╮
│ (Tree) Board Table            │
│ <PoolTree, trees stacked,     │
│  route as a line of chips>    │
╰───────────────────────────────╯
 queue plan (rows restack: # and job, why, start, place), running, machines, routing
```

### jobs (Pool > Jobs)

Pool. **Leads:** the jobs list. **Order:** state chips with the view switch, search and filters, the list.

```
1300 px
╭ status ──────────────────────────────────────────────╮ ╭ view ──────────────────╮
│ (All 48) Queue 11  Running 8  Done 28  Runs           │ │ <jobsList.view options>│
╰──────────────────────────────────────────────────────╯ ╰────────────────────────╯
  chips 8, view 4
╭ / search ────────────────╮ ╭ filters ─────────────────────────────────────────╮
│ ❯ ▍Job, workflow or repo…│ │ Repository: All ▾  Machine: All ▾  <summary>     │
╰──────────────────────────╯ ╰──────────────────────────────────────────────────╯
  search 4, filters 8 (folded to its summary line; opens in place)
╭ jobs ─────────────────────────────────────────────────────────────────────── 48 ╮
│ Job                 Status        Machine          Start    Why                 │
│ ◷ e2e (chromium)    waiting       not placed yet   14:36    waits for a slot  ? │
│   octo/app #4121                                                                │
│ ▸ build             running       build-linux-01   14:27                        │
│ ✗ migrations        failure       build-linux-02   13:58                        │
│ ❯ crsp job list                                     <footer>      <export>      │
╰─────────────────────────────────────────────────────────────────────────────────╯
side: filters (open, as a tall tile), then a job's Why as a tile when a row is chosen
```

- A row is the job name with repository and run under it in `text-2`, status as glyph + word, machine, start, and the Why sentence; `?` (`jobsList.why`) opens the full sentence in place under the row (in the side stack at 1600 px). The run number is a link to the `run` screen.
- A waiting row that needs you is filled `waiting-bg`; a failed row has the `✗` and the word in `problem`, the row itself plain. Thirty rows of red wells would shout.
- Groups: a thin 20 px gap and a `text-3` head line between waiting, running and finished when the chip is All.

```
360 px
╭ (All 48) Queue 11 Running 8 … ╮
╰───────────────────────────────╯
╭ ❯ ▍search ───╮ ╭ filters ▾ ───╮
╰──────────────╯ ╰──────────────╯
╭ jobs ────────────────────── 48╮
│ ◷ e2e (chromium)     waiting  │
│   octo/app #4121      14:36   │
│   waits for a slot         ?  │
│                               │
│ ▸ build              running  │
│   octo/app #4121      14:27   │
│   build-linux-01              │
╰───────────────────────────────╯
```

### repositories (Setup > Pool setup)

Setup. **Leads:** the Needs you group when it has rows, else Using the pool. **Order:** four tiles, the note, the three groups, GitHub App, Switch to crsp runners. Action tile: `repoSetup.actionBar.primary`, with `actionBar.add` as a quiet pill in the place tile.

```
1300 px
╭ machines ╮ ╭ runners ─╮ ╭ github a.╮ ╭ reposit. ╮   four number tiles, 3 each
╰──────────╯ ╰──────────╯ ╰──────────╯ ╰──────────╯
╭ ◇ note (note-bg) ──────────────────────────────────────────────── <note.action> ╮
╰─────────────────────────────────────────────────────────────────────────────────╯
╭ ◷ needs you (lead, waiting-bg) ──── 1 ╮ ╭ ✓ using the pool ───────────────── 6 ╮
│ □ octo/infra    <aside>               │ │ ▣ octo/app                           │
│                 <header action>       │ │ ▣ octo/api                           │
╰───────────────────────────────────────╯ │ □ octo/mobile          <aside>       │
╭ ○ not using the pool ────────────── 1 ╮ │ …                    <header action> │
│ □ octo/docs    <locked>               │ ╰──────────────────────────────────────╯
╰───────────────────────────────────────╯   needs you 6 and not using 6 stacked; using 6, two rows
╭ github app ───────────────────────────╮ ╭ switch to crsp runners ──────────────╮
│ label ······ value (three facts)      │ │ <text>                    [ button ] │
╰───────────────────────────────────────╯ ╰──────────────────────────────────────╯
side: note, github app, switch to crsp runners
```

- Tick rows are 40 px, the tick is a square glyph `▣` / `□` drawn as a real checkbox. A locked row shows `locked` in `text-3` and its box is inert.
- When any box is ticked, the selection tile slides in, sticky above the window bottom like the save bar: `actionBar.selected` with the count, then Turn on / Turn off. It replaces the action tile's label, so there is still one primary.
- No repository activity here (jobs today, waits): that is Pool. Only what is set.

```
360 px
 ½ ½ / ½ ½ number tiles, note, needs you, using the pool, not using the pool,
 github app, switch to crsp runners; the selection tile sticks above the review bar
╭ ◷ needs you ─────────────── 1 ╮
│ □ octo/infra                  │
│   <aside>                     │
│              <header action>  │
╰───────────────────────────────╯
```

### suggestions (Analytics > Suggestions)

**Leads:** suggestion 1, as the lead tile. Then the rest shrink by rank. Action tile: `suggestions.primary` (Review the first change).

```
1300 px
╭ view ────────────────────────╮ ╭ repository ──────────────────────────────────────╮
│ (Do next) Tests  Guardrails  │ │ (All) octo/app  octo/api  octo/data  …           │
╰──────────────────────────────╯ ╰──────────────────────────────────────────────────╯
  view 4, chips 8
╭ 1 (lead, accent tint) ─────────────────────────────╮ ╭ 2 ──────────────────────╮
│ Jobs wait a median of 4 min for a slot on the      │ │ <title>                 │
│ linux pool                              octo/app   │ │ <fix>                   │
│ <fixLabel> Add 1 job slot to build-linux-01. The   │ │ sure   190 min   admin  │
│ p95 wait would fall from about 9 min to about 3 min│ ╰─────────────────────────╯
│                                                    │ ╭ 3 ──────────────────────╮
│ Sure?  sure     Saves a week  190 min    Who  …    │ │ …                       │
╰────────────────────────────────────────────────────╯ ╰─────────────────────────╯
  first 8 (two rows high)                                second and third 4 each
╭ 4 ──────────────────────╮ ╭ 5 ──────────────────────╮ ╭ 6 ──────────────────────╮
╰─────────────────────────╯ ╰─────────────────────────╯ ╰─────────────────────────╯
  the rest 4 each, three per row
side: view, repository chips, then a tile with the Pool tree local piece:
      <PoolTree compact only="pool" marks={…}> marking where each change acts
```

- A suggestion tile: rank as a 20 px numeral in the head, title 15 px weight 600, the repository right; the fix sentence; a foot of three facts with their column labels (`Sure?`, `Saves a week`, `Who decides`).
- The "Saves a week" value in the lead tile is the 40 px numeral. In the other tiles it is 20 px. Size is weight: the eye reads the savings in rank order without a table.
- The same content as a table is one switch away: a `Table` pill at the right of the view tile shows the real table (`suggestions.columns`) as a list tile. The choice is remembered.
- Under 1600 px the marked Pool tree piece sits as the last tile, full width, folded to its head line.

```
360 px
╭ (Do next) Tests Guardrails ───╮
╰───────────────────────────────╯
╭ (All) octo/app octo/api … ────╮
╰───────────────────────────────╯
╭ + Review the first change   ↵ ╮  action tile
╰───────────────────────────────╯
╭ 1 (lead) ─────────────────────╮
│ Jobs wait a median of 4 min … │
│ Add 1 job slot to build-lin…  │
│ sure · 190 min · <who>        │
╰───────────────────────────────╯
╭ 2 ────────────────────────────╮
╰───────────────────────────────╯
```

### add-machine (Setup > Machines > Add a machine)

Setup wizard. The step, lock, Stop and busy state come from the shared wizard part; this sheet only says how they look. **Leads:** the current step's tile.

**The step row is a row of five tiles, and the current step is the wide one.** Done steps are narrow and filled `ok-bg` with `✓`; later steps are narrow, `text-3`, `aria-disabled`, and cannot be pressed.

```
1300 px, first run (step 1 current)
╭ 1 System (lead) ─────────────────────╮ ╭ 2 How ──╮ ╭ 3 Review╮ ╭ 4 Join.╮ ╭ 5 Done ╮
│ <step line>                          │ │ ·       │ │ ·       │ │ ·      │ │ ·      │
╰──────────────────────────────────────╯ ╰─────────╯ ╰─────────╯ ╰────────╯ ╰────────╯
  current 4, the others 2 each
╭ work tile ──────────────────────────────────────────╮ ╭ one-time join code ──────╮
│ System                                              │ │ <oneTimeCode>            │
│ ( Linux )  ( Windows )  ( macOS )   choice tiles    │ │ <codeLine>               │
│                                                     │ ╰──────────────────────────╯
│ Nothing has changed yet.                            │ ╭ Next (accent) ───────── ↵╮
╰─────────────────────────────────────────────────────╯ ╰──────────────────────────╯
  work 8                                                  side column 4: code tile, action tile

running (step 4 current)
╭ ✓ 1 ───╮ ╭ ✓ 2 ───╮ ╭ ✓ 3 ───╮ ╭ ▸ 4 Joining (lead) ─────────────────╮ ╭ 5 Done ╮
╰────────╯ ╰────────╯ ╰────────╯ ╰─────────────────────────────────────╯ ╰────────╯
╭ live progress ──────────────────────────────────────╮ ╭ command ─────────────────╮
│ ✓ <progress 1>                                      │ │ ❯ <joinCommand>   Copy   │
│ ▸ <progress 2> ▍                                    │ ╰──────────────────────────╯
│ · <progress 3>                                      │ ╭ Waiting for the agent ───╮
│ <state line>                              [ Stop ]  │ │ (action tile, disabled,  │
╰─────────────────────────────────────────────────────╯ │  says the busy word)     │
                                                        ╰──────────────────────────╯
done (step 5 current)
╭ ✓ 1 ───╮ ╭ ✓ 2 ───╮ ╭ ✓ 3 ───╮ ╭ ✓ 4 ───╮ ╭ ✓ 5 Done (lead, ok-bg) ─────────────╮
╭ result (ok-bg) ─────────────────────────────────────╮ ╭ <primary> (accent) ───── ↵╮
│ ✓ <state line: the machine that joined>             │ ╰──────────────────────────╯
│ ✓ ✓ ✓ the three progress lines, all done            │
╰─────────────────────────────────────────────────────╯
failed (step 4 current)
╭ ✓ 1 ───╮ ╭ ✓ 2 ───╮ ╭ ✓ 3 ───╮ ╭ ✗ 4 Joining (lead, problem-bg) ─────╮ ╭ 5 Done ╮
╭ what happened (problem-bg) ─────────────────────────╮ ╭ Try again (accent) ───── ↵╮
│ ✓ <progress 1>   ✗ <progress 2>   · <progress 3>    │ ╰──────────────────────────╯
│ <state line>                                        │
│ Nothing has changed yet.                            │
╰─────────────────────────────────────────────────────╯
```

- The step row keeps its five tiles in every state; only the wide one moves. The width change animates 180 ms (reduced motion: a swap).
- The action tile carries `states[id].primary`. While work runs it is disabled, filled `bg-2`, shows a caret and the busy word (`ui.busy.joining`), and `aria-disabled`. Stop is present exactly while `states[id].stop` is not null, inside the live progress tile, as a pill outlined in `border`.
- Back (`ui.actions.back`) is a quiet pill in the place tile beside the trail. It is hidden while work runs.
- The systems and the join methods are choice tiles (radio): three small tiles in a row inside the work tile, the chosen one filled `bg-2` with the accent mark `◉`.
- Paused, stopped and done after reload (the checklist in `AGENTS.md`) use the same shapes when the shell gives those states: paused is the running layout with the lead tile filled `note-bg`, glyph `‖`, and Resume as the action tile; stopped is the failed layout filled `waiting-bg`, glyph `◷`, with Start again; done after reload is the done layout unchanged.
- No pool activity on this screen: no jobs, no queue.

```
360 px, running
╭ ✓1 ╮╭ ✓2 ╮╭ ✓3 ╮╭ ▸ 4 Joining ╮╭ 5 ╮   one row; narrow steps show the number and glyph only,
╰────╯╰────╯╰────╯╰─────────────╯╰───╯   each 44 px high; the name shows in the wide one
╭ live progress ────────────────╮
│ ✓ <progress 1>                │
│ ▸ <progress 2> ▍              │
│ · <progress 3>                │
│                      [ Stop ] │
╰───────────────────────────────╯
╭ ❯ <joinCommand, wraps>  Copy ─╮
╰───────────────────────────────╯
╭ Waiting for the agent ────────╮  action tile, disabled
╰───────────────────────────────╯
```

### run (Pool > Jobs > a run)

Pool. **Leads:** the Step board, scope `run`, subject from `?run=`. It is the lead tile and takes the full twelve columns: six steps need the width.

```
1300 px
╭ run #4118 (lead) ───────────────────────────── View (Board) Tree Table ─────────╮
│ Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting   (status line)│
│ Queued │ Finding a runner │ Waiting for room │ Starting │ Running │ Finished    │
│        │ ╭──────────────╮ │ ╭──────────────╮ │          │ ╭─────╮ │ ╭─────────╮ │
│        │ │◷ tflint      │ │ │◷ integration │ │          │ │▸ uni│ │ │✓ lint   │ │
│        │ │no runner wit…│ │ │machine load …│ │          │ │runni│ │ │succeeded│ │
│        │ ╰──────────────╯ │ ╰──────────────╯ │          │ ╰─────╯ │ ╰─────────╯ │
╰─────────────────────────────────────────────────────────────────────────────────╯
side: the chosen job's details pane (`ui.steps.pane`: Step, Gate, Why, Where, Run)
```

- The board's status line is the tile's first line, 15 px. The board's cards are restyled as nested tiles: `bg-2`, radius 10 px, no border; the part's two lines stay as they are. Column heads are `text-3` lower-case lines with the count at the right; an empty column is the part's thin line.
- Under 1600 px the details pane is an overlay tile at the right edge; on a phone the part's sheet.
- Nothing else is on this screen. No job table under the board: Table is a view of the same tile.

```
360 px
╭ run #4118 ────────────────────╮
│ Run 4118 on octo/api: 3 of 7 …│
│ (Board) Tree Table            │
│ <StepBoard run, phone form:   │
│  steps as stacked groups,     │
│  each card two lines>         │
╰───────────────────────────────╯
```

### runner (Pool > Machines > a machine > a runner)

Pool. **Leads:** the runner's Step board (scope `runner`, subject from `?runner=`). Under it the machine's board (scope `machine`): one lane per runner of that machine. This screen is the machine's live page; the Setup machine page stays free of jobs.

```
1300 px
╭ runner build-linux-01-2 (lead) ──────────────── View (Board) Tree Table ────────╮
│ <status line of the runner board>                                               │
│ <StepBoard scope="runner">                                                      │
╰─────────────────────────────────────────────────────────────────────────────────╯
╭ build-linux-01 ─────────────────────────────────────────────────────────────────╮
│ <status line of the machine board>                                              │
│ <StepBoard scope="machine" headingLevel=3>: a lane per runner; an empty lane is │
│ one thin line                                                                   │
╰─────────────────────────────────────────────────────────────────────────────────╯
side: details pane; a facts tile of the runner (kind, size, labels, state) as leader lines
```

- The current runner's lane in the machine board is marked with the accent bar at its left and `aria-current`; choosing another lane heading goes to that runner.
- Under 1600 px the runner facts tile sits between the two boards, 12 wide, as one line of `label value` pairs.
- Phone: the two tiles stack; each board uses the part's phone form.

### ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

**Leads:** Layout. The current layout's card is the lead tile. **Order:** Layout, Theme, then Graphs, Text size, Mode as three small tiles in one row.

```
1300 px
╭ layout ─────────────────────────────────────────────────────────────────────────╮
│ <ux.layout.help>                                                                │
│ ╭ ✓ Bento (Current) ──────────────╮ ╭ Classic ──────╮ ╭ Bulletin ─────╮ ╭ Missi.│
│ │ ╭────╮╭──╮╭──╮  live preview    │ │ ▭▭▭ preview   │ │ ▭▭▭ preview   │ │       │
│ │ │    │╰──╯╰──╯  drawn with the  │ │ <description> │ │ <description> │ │       │
│ │ ╰────╯╭─────╮   current theme   │ ╰───────────────╯ ╰───────────────╯ ╰───────│
│ │ <description>                   │ ╭ Phosphor ─────╮ ╭ Radar ────────╮ ╭ Pool …│
│ ╰─────────────────────────────────╯ ╰───────────────╯ ╰───────────────╯ ╰───────│
│   current card: 4 of 12 columns, two rows high; the others 2 or 3 columns, one row high │
╰─────────────────────────────────────────────────────────────────────────────────╯
╭ theme ──────────────────────────────────────────────────────────────────────────╮
│ <ux.theme.help>                                                                 │
│ ╭ ✓ Bento (Default) ─╮ ╭ Phosphor ─────────╮ ╭ Tokyo Night ──────╮ ╭ Catppuccin …│
│ │ ╭ Dark ─╮╭ Light ─╮│ │ ╭ Dark ─╮╭ Light ─╮│ │ ╭ Dark ─╮╭ Light ─╮│ │            │
│ │ │▰ ▰ ▰ ▰││▰ ▰ ▰ ▰ ││ │ │▰ ▰ ▰ ▰││▰ ▰ ▰ ▰ ││ │ │▰ ▰ ▰ ▰││▰ ▰ ▰ ▰ ││ │            │
│ │ ╰───────╯╰────────╯│ │ ╰───────╯╰────────╯│ │ ╰───────╯╰────────╯│ │            │
│ ╰────────────────────╯ ╰───────────────────╯ ╰───────────────────╯ ╰────────────│
│   thirteen theme tiles, 3 columns each, four per row                            │
╰─────────────────────────────────────────────────────────────────────────────────╯
╭ graphs ──────────────────╮ ╭ text size ───────────────╮ ╭ mode ─────────────────╮
│ (Blocks) Dots            │ │ [ − ]  100%  [ + ]       │ │ (System) Dark  Light  │
│ ▰▰▰▱▱  ⣿⣿⣿⣀⣀  sample     │ │ sample line at the size  │ │ <help>                │
│ <help>                   │ │ <help>                   │ ╰───────────────────────╯
╰──────────────────────────╯ ╰──────────────────────────╯   4 + 4 + 4
side: graphs, text size, mode (stacked), so Layout and Theme take the twelve
```

- **Layout cards** are nested tiles on `bg-2`, radius 12 px. Each: the name (15 px, weight 600), the description, and a live preview: a 16:10 miniature drawn in CSS with the current theme's variables. Every layout's preview is a few shapes that say its structure (Bento: one big and three small rounded tiles on a darker ground; Zen: one narrow column of lines with one accent line). The preview is `aria-hidden`; the name and description carry the meaning.
- The current layout card is the big one, filled with the accent tint, marked `✓` + the name + `(` `ux.current` `)`. Choosing another card switches the app at once and stays on this screen; the new layout then draws this page its own way.
- **Theme tiles:** first `<Layout name> (Default)`, then the twelve. Each is a nested tile holding a pair of swatch wells, labelled `ux.sides.dark` and `ux.sides.light`. A well is a 44 px high rounded shape filled with that side's `bg-0`, with four dots in its `text`, `accent`, `ok` and `problem`. Each well is its own radio: choosing the dark well of a theme sets theme and mode together. The current theme tile is filled `bg-2` with an accent 2 px inner ring and `✓`; the current side's well has the ring.
- The theme named Phosphor and the layout named Phosphor never meet: layouts are in the Layout tile with previews, themes in the Theme tile with swatches, and the layout's own theme is always written with `(Default)`.
- **Graphs, Text size, Mode** are three small tiles: segmented pills for the choices; text size is a stepper with the percent in a 28 px numeral and a sample line. Each choice applies at once; no save button and no action tile on this screen.

```
360 px
╭ layout ───────────────────────╮
│ ╭ ✓ Bento (Current) ─────────╮│  current card full width with preview
│ │ preview    <description>   ││
│ ╰────────────────────────────╯│
│ ╭ Classic ───╮ ╭ Bulletin ───╮│  the others ½ + ½: preview over the name;
│ ╰────────────╯ ╰─────────────╯│  the description is under the name, 12 px
╰───────────────────────────────╯
╭ theme ────────────────────────╮
│ ╭ ✓ Bento (Default) ─────────╮│  one theme per row:
│ │ ╭ Dark ─────╮ ╭ Light ────╮││  two wells side by side, 48 px high
│ ╰────────────────────────────╯│
│ ╭ Phosphor ──────────────────╮│
╰───────────────────────────────╯
╭ graphs ───────────────────────╮
╭ text size ────────────────────╮
╭ mode ─────────────────────────╮
```

## 5. Type

- **One face, monospace, everywhere:** `'JetBrains Mono Variable', ui-monospace, 'SF Mono', 'Cascadia Mono', Menlo, Consolas, monospace` (the package is already a dependency). No second face: the brief asks for terminal type inside each tile, and the contrast in this layout comes from tile size and numeral size, not from a second font.
- `font-variant-numeric: tabular-nums` everywhere; `font-feature-settings: 'zero'` (slashed zero) in numerals and tables.

| Step  | Size / line height | Weight | Used for                                                       |
| ----- | ------------------ | ------ | -------------------------------------------------------------- |
| `xs`  | 12 / 16            | 500    | tile head, column heads, command foot, keycaps, chips          |
| `s`   | 13 / 20            | 400    | body, rows, facts, help text                                   |
| `m`   | 15 / 22            | 600    | row names, status lines, the lead sentence of a needs-you item |
| `l`   | 20 / 26            | 600    | rank numerals, text-size percent, card names on the lead tile  |
| `xl`  | 28 / 32            | 700    | page title                                                     |
| `2xl` | 40 / 40            | 700    | numerals in number tiles                                       |
| `3xl` | 56 / 56            | 700    | the numeral of a lead number tile, 1300 px and up only         |

- **Case:** tile heads are shown in lower case (CSS `text-transform: lowercase`, letter-spacing 0.02 em): they read as file names in a shell, and it is the one typographic signature. Everything else keeps the case the data gives. Never upper-case a sentence. `PAUSED` stays as the data writes it.
- Numerals: letter-spacing −0.02 em at 40 px and up. Units (`min`, `GiB`, `estimate`) follow the numeral at `xs`, `text-2`.
- Text-size setting scales the root; the tray columns do not change, tiles grow taller.
- Phone: `xl` is 24 / 28; `2xl` is 32 / 34; nothing under 12 px.

## 6. Space and shape

- **Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 48, 72 px.
- **Tile padding:** 16 px (phone 14 px); number tiles 14 px; the head line sits 12 px above the body; the foot 12 px under it.
- **Gap** between tiles: 12 px (8 px phone, 16 px at 1920). The gap is the only separator on the page. Never a rule between tiles, never a divider line inside a tile: groups inside a tile are parted by 12 or 20 px of space, rows by their wells.
- **Corners:** tile 18 px (table in section 2 for each width); nested tile, well, input 10 px; pill and chip 999 px; keycap 6 px; meter segment 2 px. A nested shape's radius is the tile's radius minus its inset, never larger than its parent's.
- **Borders:** none on tiles. Exactly three strokes exist: the focus ring (2 px `focus`); the outline of an input, a quiet pill button and an unticked checkbox (1 px `border`, for the 3 to 1 control edge); the dashed ghost tile (`divider`, 1.5 px). `divider` is otherwise unused: that is the point.
- **Depth:** by tone only. Tray `bg-0`, tile `bg-1`, well and nested tile `bg-2`. No shadow, except the palette and overlay tiles: `0 24px 64px` of `bg-0` at 60% (a `color-mix`), so they part from the tray.
- **Tints:** lead tile `color-mix(in srgb, var(--t-accent) 12%, var(--t-bg-1))`; hover on a link tile `color-mix(in srgb, var(--t-text) 5%, var(--t-bg-1))`; state tiles use the theme's `*-bg` variables as they are.
- **Box-drawing:** not used for frames. Used only as characters inside text: the prompt `❯`, leader dots `·`, tree lines inside the Pool tree part.
- **Density:** medium. Rows 40 px; a number tile is at least 96 px high; at 1300 px Overview shows needs you, the counts, the board and the first machine row without scrolling.
- **Measure:** text in a tile never runs past 76 characters: a wide tile sets its sentence in a 76 ch block and leaves the rest of the tile to numbers or the link. Wide windows get more tiles in a row (16 columns), not wider text. Tray cap 1840 px.

## 7. Decoration and terminal feeling

Allowed, and how much:

- **Prompt `❯`** in `accent`: in the command tile, in the place tile between steps, and before a command echo. Nowhere else.
- **Caret `▍`:** one on the page at rest (the command tile), blinking 1000 ms. A second, steady caret marks the active line of live progress in the wizard.
- **Command echo** at the foot of a tile with Copy. It is the detail that tells a person "this tile is the output of a command".
- **Keycaps:** `xs` text in a `bg-2` shape, radius 6 px, with a 2 px darker bottom edge made by `color-mix(in srgb, var(--t-bg-0) 50%, var(--t-bg-2))`. In the keys tile, the command tile and the palette.
- **Block meters:** ten rounded segments (sixteen in wide list rows), 8 × 14 px, 2 px apart: filled segments in the state colour of the value (`accent` normal, `waiting` near the budget, `problem` over), empty ones `bg-2` (on a `bg-2` well: `color-mix(in srgb, var(--t-text) 12%, var(--t-bg-2))`). The budget mark is a 2 px `text` tick above the segment it falls in. The number always stands beside the meter. With Graphs set to Dots the segments are circles.
- **Glyphs with meaning** (section 9), always with their word.
- **Leader dots** in facts lists.
- **Not allowed:** scan lines, glow, gradients, ANSI colour bars, ASCII art, box-drawing frames, shadows on tiles, icons that are not text glyphs, any sparkline without data behind it, a tile that only decorates.

## 8. Motion

| Event                                       | What moves                                                     | Time                | Reduced motion  |
| ------------------------------------------- | -------------------------------------------------------------- | ------------------- | --------------- |
| A live number changes                       | The numeral's changed digits roll up 8 px and fade in          | 160 ms              | swap            |
| A tile's state changes (plain to needs you) | The fill cross-fades; the head glyph swaps                     | 150 ms              | swap            |
| A new needs-you item arrives                | The lead tile's fill brightens once (tint 12% to 24% and back) | 600 ms, once        | none            |
| A meter value changes                       | Segments fill or empty one after another                       | 20 ms each, max 200 | swap            |
| A job changes step (Step board)             | The part's own card move                                       | under 600 ms        | the part's swap |
| Hover or focus a link tile                  | Fill lifts one tone                                            | 100 ms              | swap            |
| Press a tile or button                      | Scale 0.985                                                    | 80 ms               | none            |
| Wizard step changes                         | The wide step tile narrows, the next widens                    | 180 ms              | swap            |
| Save bar, selection tile, palette appear    | Rise 12 px and fade in                                         | 160 ms              | swap            |
| Side stack tile changes its content         | Cross-fade                                                     | 120 ms              | swap            |
| Caret                                       | Blink                                                          | 1000 ms steps       | steady          |

- Tiles never change place or size because data changed (only the wizard's step row, which is a state the person caused). No tile enters with a stagger on page load. No idle motion except the one caret.
- Easing: `cubic-bezier(0.2, 0, 0, 1)` for all.

## 9. States

Colour never stands alone: every state is glyph + word, and the tile or row fill repeats it.

| State                        | Glyph | Word (data)                                   | Colour role        | Fill of its tile or row                                                      |
| ---------------------------- | ----- | --------------------------------------------- | ------------------ | ---------------------------------------------------------------------------- |
| Running                      | `▸`   | `ui.jobState.running`                         | `accent`           | plain                                                                        |
| Starting                     | `▹`   | `ui.jobState.starting`                        | `info`             | plain                                                                        |
| Waiting                      | `◷`   | `ui.jobState.queued` and the wait reason      | `waiting`          | plain; `waiting-bg` when it needs you                                        |
| Reserved                     | `◆`   | `ui.jobState.reserved`                        | `info`             | plain                                                                        |
| Needs you                    | `◷`   | `ui.severity['needs-you']`                    | `waiting`          | `waiting-bg`                                                                 |
| Problem, failed, timed out   | `✗`   | `ui.severity.problem`, `failure`, `timed out` | `problem`          | `problem-bg` for a tile; a row stays plain                                   |
| Lost                         | `?`   | `ui.jobState.lost`                            | `problem`          | plain                                                                        |
| Cancelled                    | `⊘`   | `ui.jobState.cancelled`                       | `text-2`           | plain                                                                        |
| Done, success, taking jobs   | `✓`   | `success`, `ui.machineState.online`           | `ok`               | plain; `ok-bg` for a result tile                                             |
| Note                         | `◇`   | `ui.severity.note`                            | `note`             | `note-bg`                                                                    |
| Busy machine                 | `▸`   | `ui.machineState.busy`                        | `accent`           | plain                                                                        |
| Not taking jobs              | `◌`   | `ui.machineState.drained`                     | `text-2`           | plain, content in `text-2`                                                   |
| Offline                      | `○`   | `ui.machineState.offline`                     | `text-2`           | plain, content in `text-2`, meters all empty                                 |
| Over budget                  | `✗`   | `ui.overBudget`                               | `problem`          | `problem-bg`                                                                 |
| Paused                       | `‖`   | `ui.graph.live.paused`                        | `note`             | head filled `note-bg`, lasting                                               |
| Empty                        | `·`   | the section's `empty` sentence                | `text-2`           | plain, one row high; a ghost tile if an action exists                        |
| Loading                      | `▍`   | `ui.busy.loading`                             | `text-2`           | the tile keeps its size; body is the caret and the word; no skeleton shimmer |
| Error                        | `✗`   | the error sentence + `ui.actions.tryAgain`    | `problem`          | `problem-bg`                                                                 |
| Inert (not in the prototype) | none  | `ui.shell.notBuilt` as the title              | `text-3`           | none                                                                         |
| Disabled while busy          | `▍`   | the busy word                                 | `text-2` on `bg-2` | `bg-2`                                                                       |

On a `*-bg` fill, body text stays `text`; only the glyph and the state word take the state colour.

## 10. Default theme: Bento (Default)

`src/layouts/bento/theme.ts`. Cool graphite with one periwinkle accent. Ratios are WCAG contrast against the three surfaces (`bg-0` tray, `bg-1` tile, `bg-2` well); a state colour is also checked on its own tint.

### Dark

| Variable         | Value     | On `bg-0` | On `bg-1` | On `bg-2` | On its tint    |
| ---------------- | --------- | --------- | --------- | --------- | -------------- |
| `--t-bg-0`       | `#0b0d10` |           |           |           |                |
| `--t-bg-1`       | `#15181d` |           |           |           |                |
| `--t-bg-2`       | `#20252d` |           |           |           |                |
| `--t-text`       | `#e7eaf0` | 16.15     | 14.76     | 12.78     |                |
| `--t-text-2`     | `#a4acba` | 8.51      | 7.79      | 6.74      |                |
| `--t-text-3`     | `#8891a0` | 6.12      | 5.60      | 4.84      |                |
| `--t-border`     | `#6b7587` | 4.19      | 3.83      | 3.31      |                |
| `--t-divider`    | `#272c35` | 1.39      | 1.27      |           |                |
| `--t-accent`     | `#9fb4ff` | 9.68      | 8.85      | 7.66      |                |
| `--t-on-accent`  | `#0b0d10` |           |           |           | 9.68 on accent |
| `--t-ok`         | `#6fd6a4` | 10.96     | 10.02     | 8.67      | 8.66           |
| `--t-ok-bg`      | `#14291f` |           |           |           |                |
| `--t-waiting`    | `#f0c35a` | 11.73     | 10.73     | 9.28      | 9.08           |
| `--t-waiting-bg` | `#2c2614` |           |           |           |                |
| `--t-problem`    | `#ff8577` | 8.22      | 7.52      | 6.51      | 6.82           |
| `--t-problem-bg` | `#331a18` |           |           |           |                |
| `--t-note`       | `#72cfe6` | 10.92     | 9.98      | 8.64      | 8.69           |
| `--t-note-bg`    | `#13272d` |           |           |           |                |
| `--t-info`       | `#c3a6ff` | 9.47      | 8.66      | 7.49      |                |
| `--t-focus`      | `#9fb4ff` | 9.68      | 8.85      | 7.66      |                |

### Light

| Variable         | Value     | On `bg-0` | On `bg-1` | On `bg-2` | On its tint    |
| ---------------- | --------- | --------- | --------- | --------- | -------------- |
| `--t-bg-0`       | `#e6e8ed` |           |           |           |                |
| `--t-bg-1`       | `#ffffff` |           |           |           |                |
| `--t-bg-2`       | `#d5d9e2` |           |           |           |                |
| `--t-text`       | `#14171c` | 14.65     | 17.96     | 12.70     |                |
| `--t-text-2`     | `#454c59` | 7.05      | 8.64      | 6.11      |                |
| `--t-text-3`     | `#565d6b` | 5.40      | 6.62      | 4.68      |                |
| `--t-border`     | `#6a7282` | 3.95      | 4.84      | 3.42      |                |
| `--t-divider`    | `#cfd3db` | 1.22      | 1.50      |           |                |
| `--t-accent`     | `#2f45c5` | 6.17      | 7.56      | 5.35      |                |
| `--t-on-accent`  | `#ffffff` |           |           |           | 7.56 on accent |
| `--t-ok`         | `#17683f` | 5.55      | 6.80      | 4.81      | 5.51           |
| `--t-ok-bg`      | `#dcebe2` |           |           |           |                |
| `--t-waiting`    | `#7d5200` | 5.56      | 6.82      | 4.82      | 5.50           |
| `--t-waiting-bg` | `#f0e6cf` |           |           |           |                |
| `--t-problem`    | `#b3261e` | 5.33      | 6.54      | 4.62      | 5.09           |
| `--t-problem-bg` | `#f5dedb` |           |           |           |                |
| `--t-note`       | `#0c6078` | 5.79      | 7.09      | 5.02      | 5.69           |
| `--t-note-bg`    | `#d9e9ee` |           |           |           |                |
| `--t-info`       | `#5d3bb5` | 6.21      | 7.61      | 5.38      |                |
| `--t-focus`      | `#2f45c5` | 6.17      | 7.56      | 5.35      |                |

- Every text and state colour is at least 4.5 to 1 on all three surfaces and on its own tint. `border` is at least 3 to 1 on all three (control edges). `divider` is a quiet line by design and is used only for the dashed ghost tile, which also carries a word.
- The lead tint (accent 12% over `bg-1`) is `#262b38` in dark and `#e6e9f8` in light; `text` on it is 11.73 and 14.86 to 1, `text-2` 6.19 and 7.15, `accent` 7.03 and 6.25. `text-3` on it is 4.45 in dark, under the bar: **on the lead tint and on every state fill, `text-3` is never used; the head, column heads and command foot take `text-2` there.** In another theme the coder must re-check `text-2` on the lead tint by eye; the tint stays at 12%, never more.
- Layout-derived colours, all from the variables: lead tint, hover tint, keycap edge, empty meter segment on a well, overlay shadow (formulas in sections 6 and 7). No colour literal outside `theme.ts`.
- Themes whose tile and tray are nearly the same tone (Terminal btop, Dracula and Mocha dark: `#000000` and `#0a0a0a`): the tiles would vanish. In any theme where `bg-0` and `bg-1` differ by less than 1.15 to 1, the layout draws tiles in `color-mix(in srgb, var(--t-bg-2) 35%, var(--t-bg-1))` instead of `bg-1` (one CSS rule keyed on a data attribute the layout sets after measuring the two variables). Wells stay `bg-2`.

## 11. What the coding agent must check by eye

1. Squint at each screen at 1300 px: exactly one tile is tinted and biggest, and it is the one this sheet names as the lead. If two tiles compete, shrink or untint the wrong one.
2. No line anywhere: no border on a tile, no rule between rows, no divider. Only the three strokes of section 6.
3. Tile edges line up in every row and the gap is the same everywhere (12 px; 8 px on a phone). No tile with a ragged bottom next to a taller neighbour.
4. Mixed sizes are real: on Overview at 1300 px there are at least four different tile widths in view. A screen of equal cards is a fail.
5. The side stack at 1600 and 1920 px: its tiles stay in view while the main columns scroll, and the main twelve columns are not stretched thin. At 1920 px no sentence is longer than 76 characters.
6. 768 px and 1024 px are designed, not squeezed: the menu tile shows all seven areas in one row with 44 px targets; number tiles sit three or four in a row; nothing is a single stretched phone column.
7. Phone, 360 px: half-width number tiles hold their numeral and label without wrapping to three lines; every tap target is at least 40 px high (44 preferred); nothing is fixed at the bottom; the review bar covers no tile when scrolled to the end; no sideways scroll.
8. Setup screens (machines, machine, repositories, add-machine) show no job, queue or load now. Pool screens show them. Nothing appears twice on one screen; the machines list is one list.
9. The wizard in first run, running, done and failed (and paused, stopped, done after reload when the shell has them): later step tiles cannot be pressed; Stop is there exactly while work can stop; the action tile is disabled and says the busy word while work runs; Done shows the result.
10. The shared parts sit inside their tiles without a second frame around them: no border from the part's own CSS shows; their cards read as nested tiles; the view switch and Pause are in the tile head once, not twice.
11. Settings > UX: choosing a layout card or a swatch well changes the app at once and the page stays; the current marks move; Phosphor the theme and Phosphor the layout cannot be mixed up.
12. Three themes at least (Bento default; one dark, such as Tokyo Night; one light, such as Solarized light; and one of the near-black Terminal themes for the tile fallback) at 390, 768, 1300 and 1920 px: tiles part from the tray, state fills are told apart, text on every fill reads.
13. Reduced motion: nothing moves but the page; the caret is steady.
14. Keyboard: `j` / `k` walk the tiles in reading order, the focus ring follows the tile's radius and is never clipped by a neighbour, `/` reaches the command tile, the palette traps and returns focus.
15. The human check no test can make: the tray looks like one object, the words read as a person would say them, and the next action is the one bright tile.
