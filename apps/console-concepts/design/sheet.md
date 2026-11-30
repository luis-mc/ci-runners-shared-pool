# Sheet (design sheet, LOOK79)

Design: Fable 5.2 · Code: Sonnet 5.5. The coding agent builds what this sheet says. Where it is silent, pick the plainest option. Every word on screen comes from `src/data.ts` and `src/pages.ts`; the wireframes below use those words. Column letters, row numbers, cell addresses and glyphs are not words: build the letters at run time (`String.fromCharCode`), never as literals in the source.

## 1. Name, slug, one line

- **Name:** Sheet. **Slug:** `sheet`.
- **One line:** the whole console is one worksheet. Every value sits in a cell with an address, the bar above the grid shows the full content of the cell you are on and is also the command line, and a setting is changed by typing into its cell.
- **What the person feels:** control and calm. Nothing floats, nothing is a card. The eye runs down a column and across a row, as in the first spreadsheets, and the hands stay on the keyboard.
- **Unmistakable at a glance:** a ruler of column letters under the bar, a gutter of row numbers down the left, quiet grid lines through the whole page, and one bright cell cursor with its row number and column letter lit.
- **On the owner's range:** serious 5 of 5, vintage 4 of 5 (the early spreadsheet era: character cells, a status line, a cursor you drive with keys). The usability is today's: real links, real tables, wrap instead of cut, 40 px rows on touch.
- **Never a copy:** no menu, key map, colour set, name or screen of any spreadsheet product is used. The navigation is the console's own menu, the commands are the console's own (`nav.commands`), the keys are the console's own (`nav.keys`). The grid, the address and the bar are the generic idea of a worksheet, drawn fresh.

**The seed, sharpened.** The seed said "cells, column letters, the formula bar as the command line, edit in place". The sheet gives each of them a job:

- **The grid answers "hard to scan".** One alignment for the whole page. Sections are ranges with a head band and an empty row between them; no boxes.
- **The bar answers truncation.** A cell may be narrow; the bar always shows its full sentence, where its link goes, and the `crsp` command that reads the same thing (`= crsp machine list`).
- **Edit in place is only for Setup.** Pool screens are read-only sheets; Setup screens have cells you type into. That makes the owner's rule 1 visible: a cell with a dotted underline can be changed, and such cells exist only where the pool is configured.

## 2. The frame

Top to bottom: **header**, **area menu**, **sub-page tabs**, **bar** (address box and content), **ruler** (column letters), **grid** with its **gutter** (row numbers), **status line**. The bar and the ruler stay at the top of the window while the page scrolls (frozen panes); the status line stays at the bottom. All three are in the layout flow and the grid reserves their height, so they cover nothing.

### Pieces

- **Header, one row, 28 px.** `nav.header.product`; `✓` and `nav.header.status`; `●` and `nav.header.live`; `◷ Needs you 2` as a link when `data.needsYou` is not empty; at the right `Commands  Ctrl+K` and the user (`nav.header.login`, role muted). Plain text on `--t-bg-1`, a 1 px `--t-border` line under it.
- **Area menu, one row, 32 px.** The seven `nav.areas` as words in a row, each with its number 1 to 7 before it in `--t-text-3`. The current one is an inverse cell (`--t-accent` fill, `--t-on-accent` text, `aria-current="page"`). An inert one (`href: null`) is `--t-text-3` with `aria-disabled="true"`.
- **Sub-page tabs, one row, 32 px.** `nav.sub` as tabs: each a cell with a 1 px `--t-border` top and sides. The current tab has `--t-bg-0` fill, bold text and no bottom line, so it opens into the bar below; the others have `--t-bg-1` fill. Inert tabs as above. Absent when the area has none.
- **Bar, 36 px, grows to three lines.** Left, the **address box** (88 px): the address of the cell under the cursor (`C7`); pressing it opens the list of named ranges of the page (its sections) to jump to. Then `=` as a fixed glyph. Then the **content**: the full text of the cell under the cursor, never cut (it wraps; past three lines a `▾` opens the rest). For a link cell the text is followed by `→` and the place it opens (`Setup > Machines > build-linux-02`). For a section head or a page whose data has a `cli` string, the content is that command (`crsp machine list`) with a `Copy` button. For a cell that can be changed, `✎` shows at the right end.
- **The bar is the command line.** `/` or `Ctrl+K` puts the cursor in the bar: the address box shows `/`, the content is an input with the placeholder `ui.shell.commandsSearch`, and the list of `nav.commands` drops from the bar, grouped by `hint`. Typing filters; `Enter` opens; `Esc` returns to the grid. A cell address (`B12`) moves the cursor there; a node name (`machine build-linux-02`) jumps to it on the Pool tree. Nothing found: `ui.shell.commandsEmpty`.
- **Ruler, 22 px.** One letter per grid track, centred, `--t-text-2` on `--t-bg-1`, a 1 px `--t-border` line under it. The letter of the cursor's column is lit: `--t-bg-2` fill, `--t-accent` text.
- **Gutter, 36 px wide (28 px on a phone).** One number per grid row, right-aligned, `--t-text-2` on `--t-bg-1`, a 1 px `--t-border` line at its right. The number of the cursor's row is lit as the letter is. A folded group shows `+` in the gutter and an open one `−` (section 3.4).
- **Grid.** A CSS grid of equal tracks (12 at 1300 px). Every piece of a screen is placed on it. A value that needs more room than one track is a merged cell over several tracks; its address is its first track.
- **Cursor.** One cell is the current cell: a 2 px `--t-accent` outline inside its edge. Arrow keys and `h j k l` move it inside a table; `Tab` goes to the next range; `Enter` opens the cell's link, presses its button or starts an edit; a click or tap selects a cell. Each table is one tab stop and follows the grid keyboard pattern (`role="grid"`).
- **Status line, 28 px.** Left: the live cell (`● live updates`, or `‖ PAUSED` and the count of held events while a part is paused). Then `nav.place.words`. Then the count text of the range under the cursor (`5 machines`). Then `nav.keys` as plain pairs (`/ search   Enter open   ? keys   j / k Move`). Right: `ui.asOfLabel` and `data.asOf`. Cells divided by 1 px `--t-divider` lines.

### How it changes with width

| Width          | Tracks      | Header                                                          | Area menu                                                 | Sub-page tabs                          | Bar and ruler                                     | Status line                                   |
| -------------- | ----------- | --------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------- | ------------------------------------------------- | --------------------------------------------- |
| 360 and 393 px | 2 (A, B)    | Two rows: product; then status as "4 of 5", live dot, needs-you | One cell `Menu: <area>` (40 px), opens a full-screen list | Inside the Menu list, indented         | Bar 40 px, address box 56 px, sticky; ruler `A B` | Live cell and place only                      |
| 768 px         | 6 (A to F)  | One row; product name shortened to `ui.product`                 | Seven words in one row, 40 px                             | One row, wraps to two if needed, 40 px | Sticky                                            | Live, place, count; key hints hidden on touch |
| 1024 px        | 8 (A to H)  | One row, full                                                   | One row, 40 px                                            | One row                                | Sticky                                            | Full                                          |
| 1300 px        | 12 (A to L) | One row, full                                                   | One row, 32 px                                            | One row                                | Sticky                                            | Full                                          |
| 1600 px        | 14 (A to N) | As 1300                                                         | As 1300                                                   | As 1300                                | Sticky                                            | Full                                          |
| 1920 px        | 16 (A to P) | As 1300                                                         | As 1300                                                   | As 1300                                | Sticky                                            | Full                                          |

The grid always spans the window (8 px side margin, none on a phone). Tables span every track: on wider windows the text columns gain the extra tracks (section 6), so there is never a narrow column beside empty space. Rows are 28 px high from 1300 px up and 40 px from 360 to 1024 px (touch).

### Wireframe, desktop (1300 px)

```
 CI Runners Shared Pool   ✓ 4 of 5 machines online   ● live updates   ◷ Needs you 2    Commands Ctrl+K  demo-admin
─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
 1 Overview  █2 Setup█  3 Pool  4 Doctor  5 Analytics  6 Settings  7 Help
 │Summary│╔Machines╗│Runners│Images and caches│Size and backends│Pool setup│
┌────────╨────────╨──────────────────────────────────────────────────────────────────────────────────────────────┐
│ B6     │ = build-linux-02 → Setup > Machines > build-linux-02                                                  │
├────┬────────┬────────┬────────┬────────┬────────┬────────┬────────┬────────┬────────┬────────┬────────┬────────┤
│    │   A    │  ▐B▌   │   C    │   D    │   E    │   F    │   G    │   H    │   I    │   J    │   K    │   L    │
├────┼────────┴────────┴────────┴────────┴────────┴────────┴────────┴────────┴────────┴────────┴────────┴────────┤
│  1 │ Setup                                                                                                     │
│  2 │ Machines, runners and sizes. Change things here.                                                          │
│  3 │                                                                                                           │
│  4 │ MACHINES 5                                                                          = crsp machine list   │
│  5 │ Machine          System           Pool              Load budget       State             Action            │
│ ▐6▌│┏━━━━━━━━━━━━━━━━┓linux amd64      ...               ...               ...               ...               │
│    │┃build-linux-02  ┃                                                                                        │
│    │┗━━━━━━━━━━━━━━━━┛                                                                                        │
│  7 │ ...                                                                                                       │
├────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ ● live updates │ Setup > Machines │ 5 machines │ / search  Enter open  ? keys  j / k Move │ Data as of 2026-11-29 14:32 │
└────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

`▐B▌` and `▐6▌` are the lit letter and number of the cursor; the heavy box is the cursor.

### Wireframe, phone (360 px)

```
 CI Runners Shared Pool
 ✓ 4 of 5   ●   ◷ Needs you 2   [/]
────────────────────────────────────
│ Menu: Setup > Machines         ▾ │  40 px
├──────┬───────────────────────────┤
│ A6   │ = build-linux-02 →        │  sticky
│      │   Setup > Machines > …    │
├───┬──┴──────────┬────────────────┤
│   │      A      │       B        │
├───┼─────────────┴────────────────┤
│ 1 │ Setup                        │
│ 2 │ Machines, runners and sizes. │
│   │ Change things here.          │
│ 3 │                              │
│ 4 │ MACHINES 5                   │
│ 5 │ ...                          │
├───┴──────────────────────────────┤
│ ● live updates │ Setup > Machines│
└──────────────────────────────────┘
```

`[/]` in the header opens the bar in command mode over the full screen. The open Menu lists the seven areas, 44 px each, the sub-pages of the current area indented under it, inert items shown with `ui.shell.notBuilt`, and `ui.shell.menuClose` at the top right.

## 3. Every screen

Shared rules:

- **Row 1 is the title** (`data.pages[screen].title`, 20 px bold, merged over the first half of the tracks). **Row 2 is the lead** (`--t-text-2`, merged, wraps). A breadcrumb (`nav.trail`), when present, is row 1 before the title, as link cells joined by `>`, and the title moves to row 2.
- **A range** is a section: one **head band** row (`--t-bg-2` fill, the title in 12 px capitals 700, the count after it, and at the right end the section's `cli` as `= crsp …` in `--t-text-2`, or its one link), then for a table one **column head** row (labels in `--t-text-2` 600, a 1 px `--t-border` line under it), then the data rows. One empty row separates two ranges. No box is drawn around a range.
- **Alignment.** Text left, numbers right in tabular figures, a state left with its glyph first. A column head aligns as its column.
- **A cell that links** is `--t-accent` with an underline. **A cell that can be changed** has a dotted `--t-border` underline. **A button** is a cell with a 1 px `--t-border` edge on all four sides; the one primary button of a screen is an inverse cell (`--t-accent` fill).
- **Numbers in the gutter** count every grid row of the page from 1, head bands and empty rows included. A row that wraps to several lines keeps one number.
- **Spans** below are for 12 tracks. At 8 and 6 tracks each table says which columns merge into the name cell; at 14 and 16 tracks the columns marked `+` gain the extra tracks.
- **Phone (2 tracks).** A table becomes records: the first row of a record is the name merged over A and B with the state at its right; the next rows are label in A, value in B. Every row is 40 px or more.
- **Setup shows no live job.** Setup ranges hold settings and the actions that change them. Pool ranges hold runs, jobs and reasons and have no changeable cell.
- **Shared parts** sit in a range under its head band. The sheet restyles the frame only: 1 px `--t-divider` cell lines, column heads set as the ruler is (centred, `--t-bg-1`), no shadow, no radius. Their structure is untouched.

### 3.1 Overview (`overview`)

**Leads:** the needs-you range, straight under the title. **Order:**

1. **Needs you** (`ui.sections.needsYou`, count of `data.needsYou`). The head band is `--t-waiting-bg` with `◷`. One row per item: the sentence (merged A to J), the `Open` link (K to L). Empty: one row, `✓` and `ui.empty.needsYou`.
2. **Totals.** The four `overview.countTiles` and the two `overview.savingsTiles` as six merged cells of two tracks each, three rows: label row (12 px capitals), value row (24 px bold, 44 px high, right-aligned, in the tile's tone colour with its glyph), link row. A double rule (`═`, 3 px double `--t-border` line) closes the block, as under a sum.
3. **Machines** (`overview.machines`), one table, not cards: Machine A–B, State C–D, CPU E–G (block meter and numbers), Memory H–J (the same), Slots K (cells `■■■■□□` and the count), the row link L. Empty: the `empty` sentence and the `addLink`.
4. **Where the jobs are.** The Step board, scope `overview`.
5. **Next to start** (`overview.nextToStart`), A–G: place, job, state, forecast, then the section link. **Best next change** (`overview.bestNext`), I–L beside it (H stays empty): the sentence in 14 px bold wrapping in a merged cell, the saving in `--t-ok`, the link. At 8 tracks and under they stack.
6. **Routing labels** (`overview.routing`): one label per cell along a row, wrapping to the next row; a label no runner carries is `◷`, `--t-waiting`, with `ui.graph.looseLabel` in the bar.
7. **Jobs over time** (`overview.timeline`): a chart made of cells. Rows are the slots of each machine and one waiting row (label in A–B). Tracks C to L are cut into minute cells 6 px wide; a span fills its cells with its state colour and carries its state glyph in its first cell. The legend, the scroll cells `◂ ▸` and `Show as table` are in the head band.

Machines appear once (the table); running jobs are named once (the Step board).

Desktop:

```
│    │   A    │   B    │   C    │   D    │   E    │   F    │   G    │   H    │   I    │   J    │   K    │   L    │
│  1 │ Overview                                                                                                  │
│  2 │ The pool at a glance. Open a card for the detail.                                                         │
│  3 │                                                                                                           │
│  4 │ ◷ NEEDS YOU 2                                                                                             │
│  5 │ build-linux-03 is offline since 2026-11-28 22:14. Open it to bring it back.              Open             │
│  6 │ octo/infra waits for a runner with the label pool-infra. Open the repository to fix …    Open             │
│  7 │                                                                                                           │
│  8 │ RUNNING          STARTING         QUEUED           NO RUNNER FITS    MINUTES SAVED…   MONEY SAVED TODAY   │
│  9 │              ● 8             ▸ 1            ◷ 11              ◷ 5        1 384 min           $11.07       │
│ 10 │ Open the runni…  Open the jobs…   Open the queue…  Open the jobs…   Open the savin…  Open the savings…   │
│    │ ═════════════════════════════════════════════════════════════════════════════════════════════════════════ │
│ 11 │                                                                                                           │
│ 12 │ MACHINES 5                                                                          = crsp machine list   │
│ 13 │ Machine          State            CPU                        Memory                     Slots     Open    │
│ 14 │ build-linux-01   ● Busy           ██████░░░░ 5 of 8          ██████░░░░ 14.9 of 24 GiB  ■■■■□□ 4  Open    │
│ 15 │ build-linux-02   ✗ Busy · over …  █████████░ 5.5 of 6        █████████░ 18.2 of 20 GiB  ■■■■ 4    Open    │
│ 16 │ win-build-01     ✓ Taking jobs    ███░░░░░░░ 2.1 of 6        ███░░░░░░░ 5.6 of 16 GiB   ■□□ 1     Open    │
│ 17 │ mac-mini-01      ◷ Not taking j…  not known                  not known                  □□ 0      Open    │
│ 18 │ build-linux-03   ○ Offline        not known                  not known                  ···· 0    Open    │
│ 19 │                                                                                                           │
│ 20 │ WHERE THE JOBS ARE                                                              [Board] Tree  Table       │
│ 21 │ (Step board, scope overview: six step columns, one lane per repository, chips, its status line)           │
│ 22 │                                                                                                           │
│ 23 │ NEXT TO START 3                                              │        │ BEST NEXT CHANGE                  │
│ 24 │ 1  e2e (chromium)     ◷ waits for a slot             14:36   │        │ Jobs wait a median of 4 min for a │
│ 25 │ 2  deploy check       ◷ reserved                     14:39   │        │ slot on the linux pool (octo/app) │
│ 26 │ 3  integration        ◷ machine load too high        14:41   │        │ Saves about 190 min a week (est.) │
│ 27 │ Open the queue plan                                          │        │ Open it in Analytics > Suggestions│
│ 28 │                                                                                                           │
│ 29 │ ROUTING LABELS                                                                                            │
│ 30 │ pool-main        linux            macos            windows          ◷ pool-infra     ◷ gpu                │
│ 31 │                                                                                                           │
│ 32 │ JOBS OVER TIME                                                               ◂  ▸   Show as table         │
│ 33 │ build-linux-01 1 │●▇▇▇▇▇▇▇│  │✓▇▇▇▇│     │●▇▇▇▇▇▇▇▇▇▇▇                                                    │
│ 34 │ build-linux-01 2 │   │✓▇▇▇▇▇▇▇▇│    │●▇▇▇▇▇▇                                                             │
│ 35 │ waiting          │◷▒▒▒▒│      │◷▒▒│    │◷▒▒▒▒▒▒▒                                                         │
```

Phone:

```
│   │      A      │       B        │
│ 1 │ Overview                     │
│ 2 │ The pool at a glance. Open a │
│   │ card for the detail.         │
│ 3 │                              │
│ 4 │ ◷ NEEDS YOU 2                │
│ 5 │ build-linux-03 is offline    │
│   │ since 2026-11-28 22:14. Open │
│   │ it to bring it back.         │
│ 6 │                         Open │
│ 7 │ octo/infra waits for a       │
│   │ runner with the label …      │
│ 8 │                         Open │
│ 9 │                              │
│10 │ RUNNING     │ STARTING       │
│11 │         ● 8 │            ▸ 1 │
│12 │ Open the r… │ Open the jobs… │
│13 │ QUEUED      │ NO RUNNER FITS │
│14 │        ◷ 11 │            ◷ 5 │
│15 │ MINUTES SA… │ MONEY SAVED T… │
│16 │   1 384 min │         $11.07 │
│   │ ════════════════════════════ │
│17 │                              │
│18 │ MACHINES 5                   │
│19 │ build-linux-01        ● Busy │
│20 │ CPU         │ ██████ 5 of 8  │
│21 │ Memory      │ ██████ 14.9 of │
│   │             │ 24 GiB         │
│22 │ Slots       │ ■■■■□□ 4       │
│23 │ build-linux-02   ✗ Busy · o… │
│   │ ...                          │
│   │ WHERE THE JOBS ARE           │
│   │ (Step board, phone form)     │
│   │ NEXT TO START 3 ...          │
│   │ BEST NEXT CHANGE ...         │
│   │ ROUTING LABELS ...           │
│   │ JOBS OVER TIME ...           │
```

On a phone a totals label that does not fit wraps in its cell; it is never cut (the `…` in the wireframe is only the drawing).

### 3.2 Setup > Machines (`machines`)

**Leads:** the one table and the one primary action. Setup: settings only. **Order:** the filter row (the search input cell A–D with the label `machinesList.search`; the chips of `machinesList.chips` as toggle cells, an active one inverse); the count text; the table; the primary button `Add a machine` as an inverse cell at the right end of the row under the table (K–L).

Spans: Machine A–B `+`, System C–D `+`, Pool E–F, Load budget G–H, State I–J, Action K–L. The Pool cell holds two lines, each a block meter and its numbers (`poolCpu`, `poolMemory`); when the pool size is not set it is `◷` and the words in `--t-waiting`. The Action cell is the link `Change the pool size`. At 8 tracks System merges under the machine name; at 6 tracks Load budget does too.

Desktop:

```
│  1 │ Setup                                                                                                     │
│  2 │ Machines, runners and sizes. Change things here.                                                          │
│  3 │                                                                                                           │
│  4 │ MACHINES 5                                                                          = crsp machine list   │
│  5 │ Search machines [                 ]   [● Online 3]  [◷ Finishing jobs 0]  [◷ Not taking jobs 1]           │
│  6 │ 5 machines                                                                                                │
│  7 │ Machine          System           Pool              Load budget       State             Action            │
│  8 │ build-linux-01   linux amd64      ████░░ 8 of 16    80% memory,       ● Busy            Change the pool   │
│    │                                   ███░░░ 24 of 64…  80% CPU                             size              │
│  9 │ build-linux-02   linux amd64      █████░ 6 of 8     75% memory,       ✗ Busy · over     Change the pool   │
│    │                                   ████░░ 20 of 32…  75% CPU             its load budget size              │
│ 10 │ win-build-01     Windows, runs    ███░░░ 6 of 16    80% memory,       ✓ Taking jobs     Change the pool   │
│    │                  Linux containers ███░░░ 16 of 32…  80% CPU                             size              │
│ 11 │ mac-mini-01      macos arm64      ◷ not set         70% memory,       ◷ Not taking jobs Change the pool   │
│    │                                                     70% CPU                             size              │
│ 12 │ build-linux-03   linux amd64      ███░░░ 4 of 8     80% memory,       ○ Offline         Change the pool   │
│    │                                   ██░░░░ 12 of 32…  80% CPU                             size              │
│ 13 │                                                                                         █ Add a machine █ │
```

Phone:

```
│ 4 │ MACHINES 5                   │
│ 5 │ Search machines              │
│ 6 │ [                          ] │
│ 7 │ [● Online 3]│[◷ Finishing 0] │
│ 8 │ [◷ Not taking jobs 1]        │
│ 9 │ 5 machines                   │
│10 │ build-linux-01        ● Busy │
│11 │ System      │ linux amd64    │
│12 │ Pool        │ ████░░ 8 of 16 │
│   │             │ ███░░░ 24 of   │
│   │             │ 64 GiB         │
│13 │ Load budget │ 80% memory,    │
│   │             │ 80% CPU        │
│14 │ Action      │ Change the     │
│   │             │ pool size      │
│15 │ build-linux-02   ✗ Busy · o… │
│   │ ...                          │
│   │ █ Add a machine            █ │  pinned above the status line
```

### 3.3 One machine (`machine`, Setup)

**Leads:** the machine's name and state in row 2, the hint (`machinePage.hint`), and the action `machinePage.stop` (Stop new jobs) as a button cell. **The long page is cut three ways:** row 4 is an index row: the nine section titles of `machinePage.sections` as link cells across the tracks (wrapping to a second row at 8 and 6 tracks; three rows of two on a phone, the ninth merged); the address box lists the same nine as named ranges; and the head band of the section being read sticks under the ruler while its rows scroll.

**This is the screen where cells are edited.** Blocks by kind:

- `facts`: label and value cells, two pairs a row (label A–B, value C–F, label G–H, value I–L); one pair a row at 6 tracks and on a phone.
- `text`: a merged cell, wraps, `--t-text-2` when `muted`.
- `tiles`: as the totals block of Overview, at 18 px.
- `table`: a table (Uptime shows ten of its fifty rows and the link `See all`).
- `field`: label A–C, the value in a changeable cell D–E (right-aligned number, dotted underline), the unit in F, the help merged G–L in `--t-text-2`. `Enter`, `F2` or typing starts the edit in the cell; the bar mirrors it; `Enter` keeps it, `Esc` drops it.
- `choice`: label A–C, then one cell per option, the selected one marked `(•)` and bold, the others `( )`; arrow keys move, `Space` picks; the help of the option under the cursor shows in the bar.
- `switch` and `check`: label A–C, a cell `[x]` or `[ ]` with its word (`On`, `Off`), `Space` flips it.
- `button`: a button cell at K–L; `danger` has a `--t-problem` edge and text and `✗` before the label.

A changed cell gets a small filled triangle in its top right corner in `--t-accent` and its value turns bold. While any cell is changed, the **save row** is docked above the status line: `saveBar.unsaved`, then `saveBar.cancel` and `saveBar.save` (the primary, inverse). Budget and slots shows its slots as a count and empty cells `□□□□`; no job is shown.

Desktop:

```
│  1 │ Machines > build-linux-02                                                                                 │
│  2 │ build-linux-02                     ✗ Busy · over its load budget                      [ Stop new jobs ]   │
│  3 │ Running jobs finish first. Resume takes jobs again.                                                       │
│  4 │ Facts    Uptime   Service  When it works     Backends  Budget and slots  Disk   Pool size   Remove crsp    │
│  5 │                                                                                                           │
│  6 │ FACTS                                                                                                     │
│  7 │ System           Ubuntu 24.04.3 LTS                  CPU              Intel Xeon E-2388G                   │
│  8 │ Agent version    0.1.27                              Cores                                             8   │
│  9 │ Up for           12 d 4 h                            Memory                                        32 GB   │
│ 10 │                                                                                                           │
│ 11 │ UPTIME                                                                                       See all      │
│ 12 │ (table, ten rows)                                                                                         │
│ 22 │                                                                                                           │
│ 23 │ BUDGET AND SLOTS                                                                                          │
│ 24 │ Load budget                   75  %        <help>                                                         │
│    │                              ┄┄┄┄                                                                         │
│ 25 │ Memory budget                 75◥ %        <help>                    <- changed: corner mark, bold        │
│ 26 │ Slots                          4           □□□□                                                           │
│ 27 │                                                                                                           │
│ 28 │ WHEN IT WORKS                                                                                             │
│ 29 │ <choice label>           (•) <option>      ( ) <option>      ( ) <option>                                 │
│ 30 │ <switch label>           [x] On                                                                           │
│ 31 │                                                                                                           │
│ 32 │ POOL SIZE                                                                                                 │
│ 33 │ CPU                            6  of 8     ██████░░                                                       │
│ 34 │ Memory                        20  GiB of 32  █████░░░                                                     │
│ 35 │                                                                                                           │
│ 36 │ REMOVE CRSP                                                                                               │
│ 37 │ <text>                                                                              [ ✗ Remove crsp ]     │
├────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ <saveBar.unsaved>                                                          [ <cancel> ]  █ <save> █            │
│ ● live updates │ Setup > Machines > build-linux-02 │ … │ Data as of 2026-11-29 14:32                           │
```

Phone:

```
│ 1 │ Machines > build-linux-02    │
│ 2 │ build-linux-02               │
│ 3 │ ✗ Busy · over its load       │
│   │ budget                       │
│ 4 │ Running jobs finish first.   │
│   │ Resume takes jobs again.     │
│ 5 │ [ Stop new jobs            ] │
│ 6 │ Facts       │ Uptime         │
│ 7 │ Service     │ When it works  │
│ 8 │ Backends    │ Budget and sl… │
│ 9 │ Disk        │ Pool size      │
│10 │ Remove crsp                  │
│11 │                              │
│12 │ FACTS                        │
│13 │ System      │ Ubuntu 24.04.3 │
│   │             │ LTS            │
│14 │ Agent vers… │ 0.1.27         │
│   │ ...                          │
│   │ BUDGET AND SLOTS             │
│   │ Load budget │           75 % │
│   │             │          ┄┄┄┄  │
│   │ <help, merged>               │
│   │ ...                          │
│   │ <unsaved>                    │
│   │ [ <cancel> ]│ █ <save>     █ │  docked above the status line
```

On a phone an edit opens the cell as a full-width input with the system keyboard; the bar shows the label of the field.

### 3.4 Pool > Overview (`pool`)

**Leads:** the totals, then the machines as they are now. Pool: read-only, live. **Order:**

1. **Totals** (`pool.tiles`): four merged cells of three tracks, as on Overview, closed by the double rule.
2. **Machines** (`pool.machines`): Machine A–B, State C–D, Slots E–F (cells `■■■■□□` and the words), Now G–I `+`, and `why` J–L `+` in the state colour when the machine takes no job. A slot cell under the cursor shows in the bar what holds it and opens the runner sheet (`runner`).
3. **Where the jobs are / The pool as a map.** One range, one switch in its head band with two values labelled `ui.steps.title` and `ui.graph.title`: the Step board (scope `overview`, the default) and the Pool tree, both in one `PartsLive`. The part's Pause sits in the head band; while paused the status line shows `‖ PAUSED` and the head band is `--t-note-bg`.
4. **Queue plan** (`pool.queuePlan`): # A (right-aligned), Job B–D `+`, Why it waits E–H `+`, Start I, Machine and runner J–L. A row that needs the user has `◷ Needs you` before its reason and a small triangle in the corner of its first cell in `--t-waiting`.
5. **Running** (`pool.running`): a **folded group**. While the Step board is the view of part 3 this range is closed to its head band (`+` in the gutter, `Running now 8`), because the board names every running job. `Enter` on the band or a press on `+` opens it (`−`). While the Pool tree is the view it is open.
6. **Routing labels in use** (`pool.routing`): Label A–C, Jobs D–F, Runners G–L. A label no runner carries is `◷`, `--t-waiting`.

Desktop:

```
│  1 │ Pool                                                                                                      │
│  2 │ What runs, what waits and why. Nothing to configure here.                                                 │
│  3 │                                                                                                           │
│  4 │ RUNNING                    STARTING                   QUEUED                     NO RUNNER FITS            │
│  5 │                       ● 8                        ▸ 1                       ◷ 11                       ◷ 5 │
│    │ ═════════════════════════════════════════════════════════════════════════════════════════════════════════ │
│  6 │                                                                                                           │
│  7 │ MACHINES 5                                                                                                │
│  8 │ Machine          State            Slots             Now                        Why                        │
│  9 │ build-linux-01   ● Busy           ■■■■□□ 4 of 6     <now>                                                 │
│ 10 │ build-linux-02   ✗ Busy           ■■■■ 4 of 4       <now>                      ✗ <why it takes no job>    │
│ 11 │ win-build-01     ✓ Taking jobs    ■□□ 1 of 3        <now>                                                 │
│ 12 │ mac-mini-01      ◷ Not taking j…  □□ 0 of 2         <now>                      ◷ <why>                    │
│ 13 │ build-linux-03   ○ Offline        ···· 0 of 4       <now>                      ○ <why>                    │
│ 14 │                                                                                                           │
│ 15 │ [WHERE THE JOBS ARE]  The pool as a map                                                    [ ‖ Pause ]    │
│ 16 │ │ QUEUED   │ FINDING A RUNNER │ WAITING FOR ROOM │ STARTING  │ RUNNING         │ FINISHED │               │
│ 17 │ │ octo/app │ ·                │ ◷ e2e  ◷ lint    │ ▸ typech… │ ● unit ● build  │ 18       │               │
│ 18 │ │ octo/api │ ·                │ ◷ deploy ◷ integ │ ·         │ ● unit ● lint   │ +2       │               │
│ 19 │ │ (the part's own structure; the sheet only draws its cell lines)                                         │
│ 20 │                                                                                                           │
│ 21 │ QUEUE PLAN 11                                                                    Open Queue Analysis      │
│ 22 │    # Job                        Why it waits                          Start   Machine and runner          │
│ 23 │    1 e2e (chromium)             ◷ waits for a free slot               14:36   build-linux-01-5            │
│ 24 │◥   2 terraform plan             ◷ Needs you · waits for a runner w…   —       none yet                    │
│ 25 │    3 deploy check               ◷ is reserved: the machine keeps …    14:39   build-linux-01-6            │
│    │ ...                                                                                                       │
│+34 │ RUNNING NOW 8                                                                                             │
│ 35 │                                                                                                           │
│ 36 │ ROUTING LABELS IN USE                                                                                     │
│ 37 │ Label                      Jobs                       Runners                                             │
│ 38 │ pool-main                  ...                        ...                                                 │
│ 39 │ ◷ pool-infra               ...                        no runner carries it                                │
```

Phone:

```
│ 4 │ RUNNING     │ STARTING       │
│ 5 │         ● 8 │            ▸ 1 │
│ 6 │ QUEUED      │ NO RUNNER FITS │
│ 7 │        ◷ 11 │            ◷ 5 │
│   │ ════════════════════════════ │
│ 8 │                              │
│ 9 │ MACHINES 5                   │
│10 │ build-linux-01        ● Busy │
│11 │ Slots       │ ■■■■□□ 4 of 6  │
│12 │ build-linux-02        ✗ Busy │
│13 │ Slots       │ ■■■■ 4 of 4    │
│14 │ ✗ <why, merged, wraps>       │
│   │ ...                          │
│   │ [WHERE THE JOBS ARE]         │
│   │ The pool as a map  [‖ Pause] │
│   │ (the part's phone form)      │
│   │ QUEUE PLAN 11                │
│   │ 1 e2e (chromium)             │
│   │ Why it wai… │ ◷ waits for a  │
│   │             │ free slot      │
│   │ Start       │          14:36 │
│   │ Machine an… │ build-linux-   │
│   │             │ 01-5           │
│ + │ RUNNING NOW 8                │
│   │ ROUTING LABELS IN USE ...    │
```

### 3.5 Pool > Jobs (`jobs`)

**Leads:** the table; the Status column is the one to read down. **Order:** the filter row (state chips of `jobsList.stateChips` as toggle cells; the view switch at the right end); the search row (the input cell A–F with `jobsList.search.placeholder`; the `filters.toggle` button cell; `filters.summary` after it; opened, the filter fields are a row of label and choice cells); the count text; the table; the last row with `jobsList.footer` and the `export` button cell.

Spans: Job A–D `+` (the name, a link to the run sheet; second line the repository and run in `--t-text-2`), Status E–F, Machine G–H, Start I (right-aligned), Why J–L `+`. The Status cell is glyph and word in the state colour; for failure, timed out and lost the cell is `--t-problem-bg`. The Why cell holds the `Why` button when `row.why` is set; pressing it opens a **note row** under the job: the sentence merged over B to L on `--t-waiting-bg`, with a small triangle in the corner of the job's first cell. At 8 tracks Machine and Start merge under Status; at 6 tracks Why moves to the note row only.

Desktop:

```
│  1 │ Pool                                                                                                      │
│  2 │ What runs, what waits and why. Nothing to configure here.                                                 │
│  3 │                                                                                                           │
│  4 │ JOBS                                                                                    = crsp job list   │
│  5 │ █ All █  [◷ Queue 11]  [● Running 9]  [✓ Done 28]  [Runs]                              View  <options>    │
│  6 │ [ Job, workflow or repository                    ]   [ <filters.toggle> ▾ ]  <filters.summary>            │
│  7 │ <countText>                                                                                               │
│  8 │ Job                               Status            Machine             Start  Why                        │
│  9 │ e2e (chromium)                    ◷ waiting         not placed yet      14:36  [ Why ]                    │
│    │ octo/app · #28400                                                                                         │
│ 10 │◥terraform plan                    ◷ waiting         not placed yet          —  [ Why ]                    │
│    │ octo/infra · #28407                                                                                       │
│ 11 │          waits for a runner with its labels                                    <- the note row            │
│ 12 │ typecheck                         ▸ starting        build-linux-01      14:32                             │
│ 13 │ unit (node 24)                    ● running         build-linux-01      14:28                             │
│ 14 │ unit (node 24)                    ✓ success         build-linux-01      14:12                             │
│ 15 │ integration                       ✗ failure         build-linux-02      12:20                             │
│    │ ...                                                                                                       │
│ 40 │ <footer>                                                                                [ <export> ]      │
```

Phone (a record is two rows):

```
│ 4 │ JOBS                         │
│ 5 │ █ All █     │ [◷ Queue 11]   │
│ 6 │ [● Running 9│ [✓ Done 28]    │
│ 7 │ [Runs]      │ View <option>  │
│ 8 │ [ Job, workflow or reposit…] │
│ 9 │ [ <filters.toggle> ▾ ]       │
│10 │ <countText>                  │
│11 │ e2e (chromium)     ◷ waiting │
│12 │ octo/app    │ 14:36  [ Why ] │
│13 │ typecheck         ▸ starting │
│14 │ octo/app    │ build-linux-01 │
│15 │ integration        ✗ failure │
│16 │ octo/api    │ build-linux-02 │
│   │ ...                          │
```

### 3.6 Setup > Pool setup (`repositories`)

**Leads:** the repositories and the one that needs repair. Setup: settings only. **Order:** the four `repoSetup.tiles` (Machines, Runners, GitHub App, Repositories) as a totals block of four cells of three tracks; the note (`repoSetup.note`) as one merged row on `--t-note-bg` with `ⓘ` and its action as a button cell; the groups; **GitHub App** (facts) and **Switch to crsp runners** (text and a button cell).

A group is a range with a tick column: `[x]` or `[ ]` in A (`Space` flips it; the head band has the group's own action as a button cell), the full name B–D, the `aside` E–F in `--t-text-2`. A locked row shows `[-]` in `--t-text-3`, cannot be ticked, and its `locked` sentence shows in place of the aside and in the bar. From 12 tracks the needs-you group and the not-using group take A–F and the using group takes G–L, with a 1 px `--t-border` line between F and G; under 12 tracks they stack in the data's order. The needs-you head band is `--t-waiting-bg` with `◷`.

While any box is ticked, the **action row** is docked above the status line: `actionBar.selected`, then `actionBar.add` and `actionBar.primary` (inverse); when the action cannot be taken, `actionBar.locked` shows in its place.

Desktop:

```
│  1 │ Setup                                                                                                     │
│  2 │ Machines, runners and sizes. Change things here.                                                          │
│  3 │                                                                                                           │
│  4 │ MACHINES                   RUNNERS                    GITHUB APP                 REPOSITORIES              │
│  5 │                         5                         19                      ✓ ...                         7 │
│    │ ═════════════════════════════════════════════════════════════════════════════════════════════════════════ │
│  6 │                                                                                                           │
│  7 │ ⓘ <note.text>                                                                     [ <note.action> ]       │
│  8 │                                                                                                           │
│  9 │ ◷ <needs-you group> 1                                 │ <using the pool> 5              [ <action> ]      │
│ 10 │ [ ] octo/infra                 <aside>                │ [x] octo/app                   <aside>            │
│ 11 │                                                       │ [x] octo/api                   <aside>            │
│ 12 │ <not using the pool> 2                 [ <action> ]   │ [x] octo/mobile                <aside>            │
│ 13 │ [ ] octo/docs                  <aside>                │ [x] octo/data                  <aside>            │
│ 14 │ [-] octo/site                  <locked>               │ ...                                               │
│ 15 │                                                                                                           │
│ 16 │ GITHUB APP                                            │ SWITCH TO CRSP RUNNERS                            │
│ 17 │ <fact>           <value>                              │ <text, merged, wraps>                             │
│ 18 │ <fact>           <value>                              │                                                   │
│ 19 │ <fact>           <value>                              │                                  [ <button> ]     │
├────┴───────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ <selected>                                                   [ Add a repository ]  █ Turn on █                 │
```

Phone:

```
│ 4 │ MACHINES    │ RUNNERS        │
│ 5 │           5 │             19 │
│ 6 │ GITHUB APP  │ REPOSITORIES   │
│ 7 │       ✓ ... │              7 │
│   │ ════════════════════════════ │
│ 8 │ ⓘ <note.text, wraps>         │
│ 9 │ [ <note.action>            ] │
│10 │                              │
│11 │ ◷ <needs-you group> 1        │
│12 │ [ ] octo/infra               │
│   │     <aside>                  │
│13 │                              │
│14 │ <using the pool> 5           │
│15 │ [ <action>                 ] │
│16 │ [x] octo/app                 │
│17 │ [x] octo/api                 │
│   │ ...                          │
│   │ <not using the pool> 2       │
│   │ GITHUB APP ...               │
│   │ SWITCH TO CRSP RUNNERS ...   │
│   │ <selected>                   │
│   │ [ Add a re… │ █ Turn on    █ │  docked above the status line
```

### 3.7 Analytics > Suggestions (`suggestions`)

**Leads:** row 1 of the table, the best change, and the primary action that reviews it. **Order:** the switch row (`suggestions.views` as toggle cells: Do next, Tests, Guardrails); the chip row (`suggestions.projects`); the table; the primary button `suggestions.primary` (Review the first change) as an inverse cell at the right end of the row under the table.

Spans: # A (right-aligned), Change B–G `+` (the title in 600; second line `fixLabel` and the fix sentence in `--t-text-2`, wrapping), Sure? H, Saves a week I–J (right-aligned, `--t-ok`), Who decides K–L. The first data row stands out by fill and weight only: `--t-bg-2`, the title in 700, 14 px. The table is sorted best first; the ruler-style column head shows `▾` after `Saves a week`. Empty: `✓` and `suggestions.empty`.

Desktop:

```
│  1 │ Analytics                                                                                                 │
│  2 │ <lead>                                                                                                    │
│  3 │                                                                                                           │
│  4 │ █ Do next █  [Tests]  [Guardrails]                                                                        │
│  5 │ █ All █  [octo/app]  [octo/api]  [octo/data]  ...                                                         │
│  6 │                                                                                                           │
│  7 │ SUGGESTIONS, BEST FIRST                                                                                   │
│  8 │    # Change                                                  Sure?    Saves a week ▾   Who decides        │
│  9 │    1 <title of the first change>                             sure          190 min     <who>              │
│    │      <fixLabel> <fix sentence, wraps>                                                                     │
│ 10 │    2 <title>                                                 likely        <saves>     <who>              │
│    │      <fix sentence>                                                                                       │
│ 11 │    3 <title>                                                 a guess       <saves>     <who>              │
│    │ ...                                                                                                       │
│ 15 │                                                                           █ Review the first change █     │
```

Phone:

```
│ 4 │ █ Do next █ │ [Tests]        │
│ 5 │ [Guardrails]│                │
│ 6 │ █ All █     │ [octo/app]     │
│ 7 │ [octo/api]  │ [octo/data]    │
│ 8 │                              │
│ 9 │ SUGGESTIONS, BEST FIRST      │
│10 │ 1 <title of the first        │
│   │   change, wraps>             │
│11 │ <fix sentence, merged>       │
│12 │ Sure?       │ sure           │
│13 │ Saves a we… │        190 min │
│14 │ Who decides │ <who>          │
│15 │ █ Review the first change  █ │
│16 │ 2 <title>                    │
│   │ ...                          │
```

On a phone the primary button sits directly under the first record, since it acts on it.

### 3.8 Add a machine (`add-machine`, wizard)

**Leads:** the step row. The five steps of `wizard.steps` are five merged cells across one row (at 12 tracks: A–B, C–D, E–G, H–J, K–L), each `number  name`. A finished step is `✓` before the number, `--t-ok` text. The current step carries the cell cursor look permanently (2 px `--t-accent` outline, `--t-bg-2` fill, bold, `aria-current="step"`). A later step is `--t-text-3`, has `aria-disabled="true"` and cannot be entered: the cursor skips it and a press does nothing. The step row sticks under the ruler.

Under it: `step.line` (muted) and `state.line` (14 px 600), then the body as label and value rows, then the **button row**: `state.stop` (Stop) as a button cell at A–B whenever it is present, `Back` at I–J, the one primary (`state.primary`) inverse at K–L. The step, the lock, Stop and the busy state come from the shared wizard part; the sheet passes data and draws cells.

| State                                  | Step row                                                             | Body                                                                                                                                                                                                                                                                | Button row                                                                                                                                                                            |
| -------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `first-run`                            | Step 1 current; 2 to 5 later and locked                              | `System`: the three `wizard.systems` as choice cells, one `(•)`. Then `ui.wizardWords.nothingChanged` muted. `Live progress`: three rows, each `·` and its name in `--t-text-3`.                                                                                    | Primary `Next`. No Stop.                                                                                                                                                              |
| `running`                              | 1 to 3 `✓`; 4 current; 5 locked                                      | `Command`: the join command in a merged cell (wraps, never scrolls) with a `Copy` button cell. `One-time join code`: the code in 16 px 700, then `wizard.codeLine` muted. `Live progress`: `✓` done, `●` active (the cell flashes once when it changes), `·` later. | The primary shows `Joining the machine`, is disabled, has `aria-busy="true"` and `…` before its label; its fill is `--t-bg-2` with `--t-text` so it reads as busy. `Stop` is present. |
| `done`                                 | 1 to 4 `✓`; 5 current with `✓`                                       | Row one is the result: `✓` and `state.line` in 16 px 700 `--t-ok` on `--t-ok-bg`, merged over all tracks. Then the three progress rows, all `✓`.                                                                                                                    | Primary `Open Machines`. No Stop. No step can be entered.                                                                                                                             |
| `failed`                               | 1 to 3 `✓`; 4 current with `✗` and a `--t-problem` outline; 5 locked | `✗` and `state.line` merged on `--t-problem-bg`. Progress: row one `✗`, rows two and three `·`.                                                                                                                                                                     | Primary `Try again`. No Stop.                                                                                                                                                         |
| paused (if the shared part reports it) | as running                                                           | as running; the active progress row shows `‖`; the status line shows `‖ PAUSED`                                                                                                                                                                                     | Primary `Resume`; `Stop` present.                                                                                                                                                     |
| stopped (if reported)                  | the step where it stopped is current                                 | `ui.wizardWords.nothingChanged`                                                                                                                                                                                                                                     | Primary `Start again`.                                                                                                                                                                |
| done after reload                      | exactly as `done`                                                    | the result still shows; nothing flashes                                                                                                                                                                                                                             | as `done`                                                                                                                                                                             |

Desktop, state `running`:

```
│  1 │ Machines > Add a machine                                                                                  │
│  2 │ Add a machine                                                                                             │
│  3 │ ✓ 1 System      │ ✓ 2 How to join │ ✓ 3 Review              ┃ 4 Joining the machine  ┃  5 Done           │
│  4 │ Waiting for the agent to reach the controller.                                                            │
│  5 │ Waiting for the agent. Run the command on the machine; this page goes on by itself.                       │
│  6 │                                                                                                           │
│  7 │ Command              curl -fsSL https://controller.example.test/join.sh | sh -s -- --code      [ Copy ]   │
│    │                      7QK2-M9FX-T4VD                                                                       │
│  8 │ One-time join code   7QK2-M9FX-T4VD        The code works once and ends after 30 min.                     │
│  9 │                                                                                                           │
│ 10 │ LIVE PROGRESS                                                                                             │
│ 11 │ ✓ Waiting for the agent                                                                                   │
│ 12 │ ● Agent connected                                                                                         │
│ 13 │ · Machine ready                                                                                           │
│ 14 │                                                                                                           │
│ 15 │ [ Stop ]                                                                  [ Back ]  ▒ … Joining the mach… ▒│
```

Desktop, the other three states (rows 3 to the button row):

```
first-run
│  3 │┃ 1 System       ┃  2 How to join    3 Review                  4 Joining the machine     5 Done           │
│  4 │ Choose the system of the machine.                                                                         │
│  5 │ No machine has joined yet. Choose a system to start.                                                      │
│  7 │ System               (•) Linux          ( ) Windows        ( ) macOS                                      │
│  8 │ Nothing has changed yet.                                                                                  │
│ 10 │ LIVE PROGRESS                                                                                             │
│ 11 │ · Waiting for the agent                                                                                   │
│ 12 │ · Agent connected                                                                                         │
│ 13 │ · Machine ready                                                                                           │
│ 15 │                                                                                        █ Next █           │

done
│  3 │ ✓ 1 System      │ ✓ 2 How to join │ ✓ 3 Review              │ ✓ 4 Joining the machine ┃ ✓ 5 Done       ┃ │
│  4 │ What really happened.                                                                                     │
│  5 │ ✓ build-linux-04 joined the pool with 4 slots and 4 runners.                                              │
│ 11 │ ✓ Waiting for the agent                                                                                   │
│ 12 │ ✓ Agent connected                                                                                         │
│ 13 │ ✓ Machine ready                                                                                           │
│ 15 │                                                                                    █ Open Machines █      │

failed
│  3 │ ✓ 1 System      │ ✓ 2 How to join │ ✓ 3 Review              ┃ ✗ 4 Joining the machine ┃  5 Done          │
│  5 │ ✗ No agent reached the controller in 30 min. The code has ended. Make a new code, then try again.         │
│ 11 │ ✗ Waiting for the agent                                                                                   │
│ 12 │ · Agent connected                                                                                         │
│ 13 │ · Machine ready                                                                                           │
│ 15 │                                                                                      █ Try again █        │
```

Phone, state `running` (the step row becomes five rows, one step each, so every name shows in full):

```
│ 1 │ Machines > Add a machine     │
│ 2 │ Add a machine                │
│ 3 │ ✓ 1 System                   │
│ 4 │ ✓ 2 How to join              │
│ 5 │ ✓ 3 Review                   │
│ 6 │┃ 4 Joining the machine      ┃│
│ 7 │   5 Done                     │
│ 8 │ Waiting for the agent. Run   │
│   │ the command on the machine;  │
│   │ this page goes on by itself. │
│ 9 │ Command                      │
│10 │ curl -fsSL https://controll… │
│   │ (wraps over as many lines as │
│   │ it needs)                    │
│11 │ [ Copy                     ] │
│12 │ One-time j… │ 7QK2-M9FX-T4VD │
│13 │ The code works once and ends │
│   │ after 30 min.                │
│14 │ LIVE PROGRESS                │
│15 │ ✓ Waiting for the agent      │
│16 │ ● Agent connected            │
│17 │ · Machine ready              │
│18 │ ▒ … Joining the machine    ▒ │
│19 │ [ Back ]    │ [ Stop ]       │
```

In the other states on a phone the five step rows stay, marked as in the table, and the body and the full-width primary follow as on the desktop.

### 3.9 Run (`run`, Pool > Jobs > a run)

**Leads:** the board's status line. Pool: read-only, live. **Order:** the breadcrumb to Jobs; the title (`pages.run.title` and the run tag); one facts row (Repository, Workflow, Branch as label and value cells from the run's jobs); then the range that holds the Step board, scope `run` (`?run=` picks the run). The board's status line is the first row of the range, 14 px 600. The six step heads are set as ruler cells; a card is a two-line cell with 1 px `--t-divider` lines; the step column under the cursor is lit in the head as a ruler letter is.

Desktop:

```
│  1 │ Jobs > #28400                                                                                             │
│  2 │ Run #28400                                                                                                │
│  3 │ Repository       octo/app               Workflow         CI               Branch     feat/billing-page     │
│  4 │                                                                                                           │
│  5 │ WHERE THE JOBS ARE                                                              [Board] Tree  Table       │
│  6 │ Run 28400 on octo/app: 3 of 7 jobs finished, 2 running, 2 waiting                                         │
│  7 │ │    QUEUED     │ FINDING A RUNNER │ WAITING FOR ROOM │    STARTING    │    RUNNING     │    FINISHED    │ │
│  8 │ │               │                  │ ◷ e2e (chromium) │ ▸ typecheck    │ ● unit (node…) │ ✓ lint         │ │
│    │ │               │                  │ waits for a slot │ starting on    │ running 2 min  │ succeeded      │ │
│    │ │               │                  │ on …, place 1    │ build-linux-01 │ 41 s on …      │ after 41 s     │ │
│  9 │ │               │                  │                  │                │ ● build        │                │ │
│    │ │               │                  │                  │                │ running 3 min… │                │ │
```

Phone (the part's phone form inside the grid):

```
│ 1 │ Jobs > #28400                │
│ 2 │ Run #28400                   │
│ 3 │ Repository  │ octo/app       │
│ 4 │ Workflow    │ CI             │
│ 5 │                              │
│ 6 │ WHERE THE JOBS ARE           │
│ 7 │ Run 28400 on octo/app: 3 of  │
│   │ 7 jobs finished, 2 running,  │
│   │ 2 waiting                    │
│ 8 │ [Board]     │ Tree │ Table   │
│ 9 │ WAITING FOR ROOM 2           │
│10 │ ◷ e2e (chromium)             │
│   │ waits for a slot on …,       │
│   │ place 1                      │
│11 │ STARTING 1                   │
│   │ ...                          │
```

### 3.10 Runner (`runner`)

**Leads:** the runner's facts, as one short range, then its board. Pool: read-only, live. **Order:** the title (`pages.runner.title` and the runner name); the facts (State, Machine as a link, Kind, Backend, Labels: one label per cell) as label and value pairs, two pairs a row; the Step board scope `runner` (`?runner=` picks it); then the Step board scope `machine` for its machine, one lane per runner of that machine, where the lane of this runner has `▸` before its name and `--t-bg-2` fill. The machine scope lives here because the prototype's `machine` screen is a Setup screen and shows no live job. Both boards are in one `PartsLive`.

Desktop:

```
│  1 │ Runner build-linux-01-2                                                                                   │
│  2 │ The jobs of one runner, each in its step. Nothing to configure here.                                      │
│  3 │ State            ● busy                              Machine          build-linux-01                       │
│  4 │ Kind             Ephemeral                           Backend          Container                            │
│  5 │ Labels           self-hosted      linux            x64              pool-main                              │
│  6 │                                                                                                           │
│  7 │ WHERE THE JOBS ARE · build-linux-01-2                                           [Board] Tree  Table       │
│  8 │ build-linux-01-2: 1 running, 0 waiting, 6 finished                                                        │
│  9 │ │    QUEUED     │ FINDING A RUNNER │ WAITING FOR ROOM │    STARTING    │    RUNNING     │    FINISHED    │ │
│ 10 │ │               │                  │                  │                │ ● build        │ 6              │ │
│ 11 │                                                                                                           │
│ 12 │ WHERE THE JOBS ARE · build-linux-01                                                                       │
│ 13 │ │   build-linux-01-1 │      │               │           │ ● unit (node 24) │ +4                         │ │
│ 14 │ │ ▸ build-linux-01-2 │      │               │           │ ● build          │ +6                         │ │
│ 15 │ │   build-linux-01-3 │      │               │           │ ● unit           │ +2                         │ │
│ 16 │ │   build-linux-01-4 │      │               │ ▸ typech… │                  │                            │ │
│ 17 │ │   build-linux-01-5 ─────────────────────────────────────────────── (an empty lane is one thin line)   │ │
│ 18 │ │   Not on a runner yet     │ ◷ e2e ◷ deploy ◷ backfill ◷ lint                                          │ │
```

Phone:

```
│ 1 │ Runner build-linux-01-2      │
│ 2 │ State       │ ● busy         │
│ 3 │ Machine     │ build-linux-01 │
│ 4 │ Kind        │ Ephemeral      │
│ 5 │ Backend     │ Container      │
│ 6 │ Labels      │ self-hosted    │
│   │             │ linux x64      │
│   │             │ pool-main      │
│ 7 │                              │
│ 8 │ WHERE THE JOBS ARE           │
│ 9 │ build-linux-01-2: 1 running, │
│   │ 0 waiting, 6 finished        │
│10 │ RUNNING 1                    │
│11 │ ● build                      │
│   │ running 3 min 24 s on …      │
│12 │ FINISHED 6                   │
│13 │                              │
│14 │ WHERE THE JOBS ARE           │
│15 │ build-linux-01               │
│   │ (lanes stacked; ▸ marks this │
│   │  runner)                     │
```

### 3.11 Settings > UX (`ux`)

See section 4.

## 4. Settings > UX in this layout

One sheet, five ranges, in the order Layout, Theme, Graphs, Text size, Mode. Every choice is saved at once and applies to the whole app at once; the page stays where it is. Here the "card" of a layout is a **row**: this is how Sheet draws a card.

- **Layout** (`ux.layout`; the help is the row under the head band). A table with one tall row (64 px) per layout in `data.layouts`: the mark cell A (`(•)` and the word `ux.current` for the layout in force, `( )` for the others), the name B–C in 600, the description D–H `+` (wraps), the credits `Design: … · Code: …` in `--t-text-3` under the description, and the **live preview** I–L. The whole row is one choice: `Enter`, `Space` or a press picks it. The row in force has `--t-bg-2` fill and a 2 px `--t-accent` line at its left edge.
- **The live preview** is a small drawing made of cells, 184 by 52 px, using only the current theme variables: a top bar (`--t-bg-2`), a menu (a row, or a side column where that layout has one) with one cell in `--t-accent`, content blocks in `--t-bg-1` with `--t-border` edges, and three small cells in `--t-ok`, `--t-waiting`, `--t-problem`. Sheet's own preview is a 6 by 4 grid of `--t-divider` lines with a lettered top row, a numbered left column and one cell outlined in `--t-accent`.
- **Theme** (`ux.theme`). A table: the mark cell A, the theme name B–D, the dark swatch E–H under the column head `ux.sides.dark`, the light swatch I–L under `ux.sides.light`. The first row is `Sheet (Default)`, then the twelve themes. **A swatch is six cells in a row, each filled with one colour of that side:** `bg-0`, `bg-1`, `text`, `accent`, `ok`, `problem`, each 28 px wide, with a 1 px `--t-border` edge around the six. Rows are 40 px. Choosing recolours the app at once.
- **Graphs** (`ux.graphs`): label A–C, then one choice cell per option (`(•)` or `( )`), help muted in the next row.
- **Text size** (`ux.textSize`): label A–C; a changeable number cell D (the percent, right-aligned, `Enter` to type, arrow up and down to step); `%` in E; then a meter of eleven block cells F–I showing the step; help muted in the next row. It is one `input type="range"` drawn this way.
- **Mode** (`ux.mode`): System, Dark, Light as three choice cells.

Desktop:

```
│  1 │ Settings                                                                                                  │
│  2 │ <lead>                                                                                                    │
│  3 │                                                                                                           │
│  4 │ <ux.layout title>                                                                                         │
│  5 │ <ux.layout.help>                                                                                          │
│  6 │ ( )      Classic          The current layout of the console: the top menu, …        ▀▀▀▀▀▀▀▀▀▀▀▀▀▀        │
│    │                           Design: … · Code: …                                       ▭▭▭▭ ▭▭▭▭ ■ ■ ■      │
│  7 │ ( )      Bulletin         A dial-up board: ANSI blocks, a numbered menu, big …      ▀▀▀▀▀▀▀▀▀▀▀▀▀▀        │
│    │                           Design: … · Code: …                                       ▭▭▭▭ ▭▭▭▭ ■ ■ ■      │
│  8 │▌(•) <cur> Sheet           <description>                                             ┼─A─┼─B─┼─C─┼         │
│    │▌                          Design: … · Code: …                                       1│  ┃▇▇┃   │         │
│  9 │ ( )      Phosphor         An old terminal: one glowing ink, a function-key …        ▀▀▀▀▀▀▀▀▀▀▀▀▀▀        │
│    │ ... one row per layout ...                                                                                │
│ 24 │                                                                                                           │
│ 25 │ <ux.theme title>                                                                                          │
│ 26 │ <ux.theme.help>                                                                                           │
│ 27 │          Theme                     Dark                              Light                                │
│ 28 │▌(•) <cur> Sheet (Default)          ■ ■ ■ ■ ■ ■                       ■ ■ ■ ■ ■ ■                          │
│ 29 │ ( )      Phosphor                  ■ ■ ■ ■ ■ ■                       ■ ■ ■ ■ ■ ■                          │
│ 30 │ ( )      Tokyo Night               ■ ■ ■ ■ ■ ■                       ■ ■ ■ ■ ■ ■                          │
│    │ ... Catppuccin, Gruvbox, Solarized, Nord, Terminal Green, Terminal Amber, Terminal Ice,                   │
│    │     Terminal btop, Terminal Dracula, Terminal Mocha ...                                                   │
│ 41 │                                                                                                           │
│ 42 │ <graphs.label>             (•) <choice>     ( ) <choice>     ( ) <choice>                                │
│ 43 │ <graphs.help>                                                                                             │
│ 44 │ <textSize.label>                100 %       ██████░░░░░                                                   │
│    │                                ┄┄┄┄                                                                       │
│ 45 │ <textSize.help>                                                                                           │
│ 46 │ <mode.label>               (•) System       ( ) Dark         ( ) Light                                   │
│ 47 │ <mode.help>                                                                                               │
```

Phone (a layout is two rows; a theme is three):

```
│ 4 │ <ux.layout title>            │
│ 5 │ <help, wraps>                │
│ 6 │ ( ) Classic │ ▀▀▀▀▀▀▀▀▀▀▀▀   │
│   │             │ ▭▭▭ ▭▭▭ ■ ■ ■  │
│ 7 │ The current layout of the    │
│   │ console: the top menu, …     │
│ 8 │▌(•) Sheet   │ ┼─A─┼─B─┼      │
│   │▌<current>   │ 1│ ┃▇▇┃ │      │
│ 9 │▌<description, wraps>         │
│   │ ...                          │
│   │ <ux.theme title>             │
│   │▌(•) Sheet (Default) <curr.>  │
│   │ Dark        │ ■ ■ ■ ■ ■ ■    │
│   │ Light       │ ■ ■ ■ ■ ■ ■    │
│   │ ( ) Phosphor                 │
│   │ Dark        │ ■ ■ ■ ■ ■ ■    │
│   │ Light       │ ■ ■ ■ ■ ■ ■    │
│   │ ...                          │
│   │ <graphs.label>               │
│   │ (•) <choice>│ ( ) <choice>   │
│   │ <textSize.label>             │
│   │       100 % │ ██████░░░░░    │
│   │ <mode.label>                 │
│   │ (•) System  │ ( ) Dark       │
│   │ ( ) Light   │                │
```

## 5. Type

One face. The sheet does not argue for a second: a worksheet is character cells, and one monospace face is what makes columns line up.

- **Stack:** `"JetBrains Mono Variable", ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, monospace`. Already a dependency; no new one. Tabular figures and the slashed zero where the face has them (`font-variant-numeric: tabular-nums slashed-zero`).

| Role                                                    | Size                              | Weight | Line height | Case                 |
| ------------------------------------------------------- | --------------------------------- | ------ | ----------- | -------------------- |
| Page title (row 1)                                      | 20 px                             | 700    | 28 px       | as the data          |
| Totals value                                            | 24 px (20 px on a phone)          | 700    | 44 px       | —                    |
| Result line, one-time code                              | 16 px                             | 700    | 24 px       | as the data          |
| Lead sentence of a range, first row of Suggestions      | 14 px                             | 600    | 20 px       | as the data          |
| Cell text                                               | 13 px (15 px from 360 to 1024 px) | 400    | 20 px       | as the data          |
| Name cells, links, column heads                         | 13 px (15 px on touch)            | 600    | 20 px       | as the data          |
| Head band title, totals labels                          | 12 px, letter-spacing 0.06em      | 700    | 16 px       | capitals by CSS      |
| Ruler letters, gutter numbers, status line, bar address | 12 px                             | 400    | 16 px       | letters are capitals |
| Muted second lines, help, credits                       | 12 px (13 px on touch)            | 400    | 16 px       | as the data          |

- **Case rules.** Capitals only in head bands, totals labels and ruler letters, and only by `text-transform`; the data is never retyped. Everything else keeps the data's case.
- **Weight carries the hierarchy:** 700 for the title, the bands and the totals; 600 for names and heads; 400 for values. There is no italic.
- **Text size setting** scales every size above as the shell does it; row heights follow (line height plus 8 px).

## 6. Space and shape

- **Unit:** 4 px. Scale: 4, 8, 12, 16, 24, 32.
- **Cell:** padding 4 px top and bottom, 8 px left and right. Row height 28 px from 1300 px up; 40 px from 360 to 1024 px. A row grows with its tallest wrapped cell. Text wraps inside its cell at spaces; a cell is never cut with `…` unless the bar shows the full text for the cell under the cursor, and names of machines, jobs and repositories are never cut at all.
- **Tracks:** equal, `repeat(N, minmax(0, 1fr))`, N from the width table of section 2. No gap between tracks; the grid line is the separation.
- **Lines.** The grid line is 1 px `--t-divider`: under every row, and at the right of every cell of a table. Outside tables only the row lines are drawn, so text ranges stay quiet. The strong line is 1 px `--t-border` and is used in five places only: under the header, under the ruler, at the right of the gutter, under a column head row, and between two side-by-side ranges. The double rule (3 px double, `--t-border`) closes a totals block. Nothing else has an edge except buttons (1 px `--t-border` on four sides) and the cursor.
- **Corners:** square everywhere. **Shadow:** none. **Depth** is fill only: `--t-bg-0` grid, `--t-bg-1` ruler, gutter, header and status line, `--t-bg-2` head bands and the row in force.
- **Box-drawing characters** are not used for the grid (CSS draws it). Block characters are used for meters: `█` filled, `░` free, in a cell, six to ten characters wide, followed by the numbers; a slot row is `■` held, `□` free, `·` not counted.
- **Empty rows** are the only vertical space: one empty row (with its number) between ranges, none inside a range. There is no extra margin, so the gutter numbers never skip.
- **Density:** dense on desktop (about 28 rows in a 900 px window after the frame, which takes 150 px against the 280 px of the shipped console), comfortable on touch.
- **The measure on wide screens.** The grid fills the window at every width. At 14 and 16 tracks the columns marked `+` in section 3 take the extra tracks, shared equally, so names and sentences wrap less. Facts rows go from two pairs to three pairs a row at 16 tracks. On Overview at 16 tracks, Next to start, Best next change and Routing labels move into a side range (M to P) beside Machines and the Step board, so the page gets shorter instead of wider cells. A sentence cell is capped at 96 characters (`max-width: 96ch` on its text); the rest of the merged cell stays empty grid.
- **Tablet.** At 768 px (6 tracks) tables keep name, state and one more column as columns; the rest merge under the name as a muted second line. At 1024 px (8 tracks) each table says in section 3 what merges. Side-by-side ranges stack.

## 7. Decoration and terminal feeling

Allowed, and how much:

- **The cursor.** One cell at a time has the 2 px `--t-accent` outline; its row number and column letter are lit. In the bar's input a block caret (`█`, `--t-accent`) blinks in 1000 ms steps while the bar has focus. Nothing else blinks.
- **The bar as prompt.** `=` before content; `/` in the address box in command mode. A `cli` string is always shown as `= crsp …` in the bar and at the right end of its head band.
- **Key hints** are plain text pairs in the status line, key in 600 and label in `--t-text-2`. They are always visible on desktop.
- **Ruler and gutter** on every screen, including the wizard and Settings. They are the identity; they are never hidden on desktop or tablet. On a phone the ruler shows `A B` and the gutter stays.
- **Cell marks.** A small filled triangle (6 px, CSS borders) in the top right corner of a cell: `--t-accent` for a changed cell, `--t-waiting` in the top left for a row that needs the user or has an open note. `+` and `−` in the gutter for a folded group. `▾` after the head of the sorted column and on a choice that opens a list. Dotted underline for a changeable cell.
- **Block meters and slot cells** as in section 6. A meter over its budget is `--t-problem` with `✗` and the words.
- **Conditional fill.** A state cell may take its tint (`*-bg`). Only the state cell, a head band or a result row is tinted; a whole data row never is, except the one row in force on Settings > UX and the first row of Suggestions (`--t-bg-2`).
- **Not allowed:** shadows, glow, gradients, rounded corners, scan lines, striped rows, icons, charts other than cell meters and the cell timeline, any toolbar of pictures, any ribbon, any animation of the cursor, sound.
- **Colour.** Every colour is a `--t-*` variable. The only derived colours: hover on a link or button cell `color-mix(in srgb, var(--t-accent) 10%, var(--t-bg-0))`; the lit ruler cell uses `--t-bg-2` and `--t-accent`; the timeline's waiting cells use a 2 px diagonal hatch of `--t-waiting` on `--t-waiting-bg` so they differ from running cells by pattern as well as colour.

## 8. Motion

A worksheet is still. There are four motions, all short, and all off under `prefers-reduced-motion`.

| Event                                                                       | What happens                                                                           | Duration         | Reduced motion  |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------- | --------------- |
| A live value changes (a total, a slot cell, a state, a wizard progress row) | The cell's fill flashes `--t-note-bg` once and returns: a recalculation                | 300 ms, ease-out | The value swaps |
| The cursor moves                                                            | It is drawn in its new cell at once; the page scrolls by whole rows to keep it in view | 0                | The same        |
| A group folds or opens, a note row opens, the save or action row docks      | The rows appear at once                                                                | 0                | The same        |
| The caret in the bar                                                        | Blinks                                                                                 | 1000 ms steps    | Solid           |
| Step board, Pool tree                                                       | As the shared parts do it (a card moves in under 600 ms, one at a time)                | the part's       | the part's swap |

When several cells change in one tick they flash together, once. A waiting job never moves. There is no entrance animation on a screen change: the new sheet is simply there.

## 9. States

A state is a glyph and the word from the data, in the state colour; the state cell may take the tint. Colour is never alone.

| State     | Glyph | Words (examples from the data)                                    | Colour role   | In a cell                                                                                            |
| --------- | ----- | ----------------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------- |
| Running   | `●`   | running, busy, Busy                                               | `--t-ok`      | text only                                                                                            |
| Starting  | `▸`   | starting                                                          | `--t-note`    | text only                                                                                            |
| Waiting   | `◷`   | waiting, Reserved, Needs you, Not taking jobs, Finishing jobs     | `--t-waiting` | tint `--t-waiting-bg` when it needs the user; corner mark on the row                                 |
| Problem   | `✗`   | Problem, failure, timed out, lost, over its load budget           | `--t-problem` | tint `--t-problem-bg` on the state cell                                                              |
| Done      | `✓`   | success, Taking jobs, Set, On, Done                               | `--t-ok`      | tint `--t-ok-bg` only on a result row                                                                |
| Cancelled | `⊘`   | cancelled                                                         | `--t-text-2`  | text only                                                                                            |
| Idle      | `·`   | idle                                                              | `--t-text-2`  | text only                                                                                            |
| Offline   | `○`   | Offline, offline                                                  | `--t-text-3`  | the whole row's text is `--t-text-3`; its slot cells are `·`                                         |
| Paused    | `‖`   | PAUSED, Paused                                                    | `--t-info`    | in the status line and the range's head band (`--t-note-bg`)                                         |
| Note      | `ⓘ`   | Note                                                              | `--t-note`    | tint `--t-note-bg` on the note row                                                                   |
| Empty     | `·`   | the `empty` sentence of the range (`ui.empty.*`, `section.empty`) | `--t-text-2`  | one row merged over all tracks under the head band; the range's one action at its right end          |
| Loading   | `…`   | `ui.busy.loading` and the other `ui.busy` words                   | `--t-text-2`  | the head band shows at once; one row with `…` and the word; a busy button shows `…` before its label |
| Error     | `!`   | the error sentence the screen gives, then `Try again`             | `--t-problem` | one row merged on `--t-problem-bg`, the action as a button cell                                      |

- **Disabled:** `--t-text-3`, `aria-disabled="true"`; the cursor skips it. A locked tick box is `[-]`.
- **Changeable:** dotted underline; changed: corner mark and bold.
- **Read-only** needs no mark: it is every cell without the dotted underline. The bar shows `✎` only for a changeable cell.
- **Focus:** the cell cursor (2 px `--t-accent` outline, inside the cell). For controls outside the grid (header buttons, the bar) a 2 px `--t-focus` outline, 1 px away. The cursor and the focus ring are the same colour in the default theme.

## 10. Default theme

`src/layouts/sheet/theme.ts`, listed as `Sheet (Default)`. Dark is a slate night with an amber cursor; light is ruled paper with a blue ink cursor. No other colour is written anywhere in the layout.

| Variable         | Dark      | Light     | Use                           |
| ---------------- | --------- | --------- | ----------------------------- |
| `--t-bg-0`       | `#0f151c` | `#f3f2ea` | page                          |
| `--t-bg-1`       | `#151d27` | `#fcfbf5` | surface                       |
| `--t-bg-2`       | `#223246` | `#dfe6ee` | raised, selected, header band |
| `--t-text`       | `#dbe4ec` | `#1b2430` | body text                     |
| `--t-text-2`     | `#a3b3c2` | `#445263` | muted text                    |
| `--t-text-3`     | `#8e9eae` | `#586575` | inactive text                 |
| `--t-border`     | `#6f8497` | `#66758a` | control border, strong line   |
| `--t-divider`    | `#263444` | `#cdd3d6` | quiet line, grid, dither      |
| `--t-accent`     | `#f2c14e` | `#1c4fa0` | primary, links, current place |
| `--t-on-accent`  | `#1a1404` | `#ffffff` | text on an accent fill        |
| `--t-ok`         | `#69d39a` | `#1c6b3c` | done, healthy, running        |
| `--t-ok-bg`      | `#15301f` | `#dbe9d9` | tint                          |
| `--t-waiting`    | `#f2c14e` | `#7c5400` | waiting, needs you            |
| `--t-waiting-bg` | `#352b10` | `#f0e4bf` | tint                          |
| `--t-problem`    | `#ff8478` | `#b0271f` | problem, failed               |
| `--t-problem-bg` | `#3a1d1b` | `#f4dcd5` | tint                          |
| `--t-note`       | `#6cc4e8` | `#0f6079` | note                          |
| `--t-note-bg`    | `#142d3b` | `#d7e7ea` | tint                          |
| `--t-info`       | `#b7a1f5` | `#5b3aa8` | second accent                 |
| `--t-focus`      | `#f2c14e` | `#1c4fa0` | focus ring                    |

Contrast of text on its background (WCAG ratio; the floor is 4.5 for text, 3 for control edges):

| Pair                                           | Dark | Light |
| ---------------------------------------------- | ---- | ----- |
| `text` on `bg-0`                               | 14.3 | 13.9  |
| `text` on `bg-1`                               | 13.2 | 15.1  |
| `text` on `bg-2`                               | 10.1 | 12.4  |
| `text-2` on `bg-0`                             | 8.6  | 7.1   |
| `text-2` on `bg-1`                             | 7.9  | 7.7   |
| `text-2` on `bg-2`                             | 6.1  | 6.3   |
| `text-3` on `bg-0`                             | 6.7  | 5.3   |
| `text-3` on `bg-1`                             | 6.2  | 5.7   |
| `text-3` on `bg-2`                             | 4.7  | 4.7   |
| `accent` on `bg-0`                             | 10.9 | 7.0   |
| `accent` on `bg-1`                             | 10.1 | 7.6   |
| `accent` on `bg-2`                             | 7.8  | 6.2   |
| `ok` on `bg-0`                                 | 9.9  | 5.8   |
| `ok` on `bg-1`                                 | 9.2  | 6.3   |
| `ok` on `bg-2`                                 | 7.1  | 5.2   |
| `waiting` on `bg-0`                            | 10.9 | 6.0   |
| `waiting` on `bg-1`                            | 10.1 | 6.5   |
| `waiting` on `bg-2`                            | 7.8  | 5.3   |
| `problem` on `bg-0`                            | 7.7  | 5.9   |
| `problem` on `bg-1`                            | 7.1  | 6.4   |
| `problem` on `bg-2`                            | 5.5  | 5.3   |
| `note` on `bg-0`                               | 9.3  | 6.3   |
| `note` on `bg-1`                               | 8.6  | 6.8   |
| `note` on `bg-2`                               | 6.6  | 5.6   |
| `info` on `bg-0`                               | 8.2  | 7.1   |
| `info` on `bg-1`                               | 7.6  | 7.7   |
| `info` on `bg-2`                               | 5.8  | 6.4   |
| `ok` on `ok-bg`                                | 7.7  | 5.2   |
| `text` on `ok-bg`                              | 11.1 | 12.4  |
| `waiting` on `waiting-bg`                      | 8.3  | 5.3   |
| `text` on `waiting-bg`                         | 10.8 | 12.3  |
| `problem` on `problem-bg`                      | 6.4  | 5.1   |
| `text` on `problem-bg`                         | 11.9 | 12.0  |
| `note` on `note-bg`                            | 7.3  | 5.6   |
| `text` on `note-bg`                            | 11.1 | 12.3  |
| `on-accent` on `accent`                        | 10.9 | 7.8   |
| `on-accent` on `ok` (a filled state chip)      | 9.9  | 6.5   |
| `on-accent` on `waiting` (a filled state chip) | 10.9 | 6.7   |
| `on-accent` on `problem` (a filled state chip) | 7.7  | 6.7   |
| `on-accent` on `note` (a filled state chip)    | 9.3  | 7.1   |
| `on-accent` on `info` (a filled state chip)    | 8.2  | 8.0   |
| `bg-0` on `text` (inverse band)                | 14.3 | 13.9  |
| `border` on `bg-0` (edge, floor 3)             | 4.7  | 4.2   |
| `border` on `bg-1` (edge, floor 3)             | 4.4  | 4.5   |
| `border` on `bg-2` (edge, floor 3)             | 3.4  | 3.7   |
| `focus` on `bg-0` (ring, floor 3)              | 10.9 | 7.0   |
| `focus` on `bg-1` (ring, floor 3)              | 10.1 | 7.6   |
| `focus` on `bg-2` (ring, floor 3)              | 7.8  | 6.2   |

Lowest text ratio in the set: 4.7.

Decorations derive from the variables: grid lines are `--t-divider`; strong lines `--t-border`; hover `color-mix(in srgb, var(--t-accent) 10%, var(--t-bg-0))`; the hatch of waiting timeline cells is `--t-waiting` on `--t-waiting-bg`. The grid line is a quiet separator, not a control edge, so it is below 3 to 1 on purpose; every control edge (buttons, inputs, the cursor) uses `--t-border` or `--t-accent`, which clear 3 to 1 on all three background steps. In the dark set `--t-waiting` and `--t-accent` are the same amber: a waiting state always carries `◷` and its word, and the cursor is an outline, so the two cannot be confused.

## 11. What the coding agent must check by eye

Open every screen in the default theme, in one other dark theme and in one light theme, at 390, 768, 1300 and 1920 px, and look for these:

1. **One grid.** Every column edge on a page falls on a track line; a vertical line never stops half way down a range and restarts a few pixels off. Side-by-side ranges share row lines.
2. **Ruler and gutter are true.** Letters sit over their tracks at every width (2, 6, 8, 12, 14, 16); the gutter numbers run 1, 2, 3 with no skip and no repeat, and stay level with their rows when a row wraps.
3. **The cursor is one.** Exactly one cell is outlined; its letter and number are lit; the bar shows that cell's address and its full text. Move with the arrow keys through a table, a folded group and a merged cell and watch all three stay in step.
4. **The bar never lies and never cuts.** For a long sentence the bar wraps to three lines and offers the rest. For a link it names the place. In command mode it lists the commands and `Esc` returns the cursor to the cell it left.
5. **Quiet lines.** The grid reads as paper, not as a cage: `--t-divider` lines are just visible in both modes and in the other themes; only the five strong lines stand out. If a theme makes the grid shout, lower nothing in the theme: check that the strong line is used only where section 6 says.
6. **Numbers line up.** Right-aligned, tabular, the decimal points of a column under each other; column heads aligned as their columns.
7. **Setup against Pool.** Dotted underlines appear only on the machine page, Pool setup tick boxes and Settings > UX. No Pool sheet has a changeable cell. No Setup sheet shows a job.
8. **Nothing twice.** Overview has one machines table and no cards. On Pool > Overview the Running range is folded (`+`) while the Step board is the view and opens with the tree.
9. **Edit in place.** Change a budget on the machine page: the cell takes the edit, the bar mirrors it, the corner mark and bold show after `Enter`, the save row docks above the status line and covers no row; `Esc` in the cell drops the edit.
10. **Frozen panes.** Scroll each long screen: the bar and the ruler stay, the head band of the range being read sticks under the ruler, the status line stays, and the last row and the primary button can still be reached above it.
11. **Phone.** No sideways scroll at 360 px on any screen or wizard state; every row that can be pressed is 40 px or more; records read as name row then label and value rows; the five wizard steps show their full names; the join command wraps.
12. **Wide.** At 1920 px the grid fills the window, no column is a narrow strip, sentences stop at 96 characters, and the side range on Overview holds Next to start, Best next change and Routing labels.
13. **Themes.** In Terminal btop (dark) and Gruvbox (light): the row in force on Settings > UX is clearly marked, the inverse cell of the current menu area is readable, state glyphs and words can be told apart without colour, and the swatch cells show each theme's own colours, not the current theme's.
14. **The wizard** in first run, running, done, failed and done after reload: later steps cannot be entered by key or press; Stop is there while it runs; the busy button is disabled and says so; done leads with the result.
15. **Reduced motion.** With it on, no cell flashes and the caret is solid.

The human check no test can make: the page looks like one worksheet with its siblings; a person who has never seen it finds the menu, the bar and the cursor within a few seconds; the next action is the obvious one.
