# Ledger: design sheet (LOOK79)

Design: Fable 5.2 · Code: Sonnet 5.5. The coding agent builds what this sheet says in `src/layouts/ledger/`. Where the sheet is silent, pick the plainest option.

## 1. Name, slug, one line

- **Name:** Ledger. **Slug:** `ledger`.
- **One line:** the pool prints itself on a thermal receipt roll; every section is a slip with a rule, a total and, when something is wrong, a stamp.
- **Description for the gallery card (to add to `data.layouts`):** `The pool on a receipt roll: slips, totals and stamps.`
- **What the person feels:** standing at a shop till at the end of the day. Paper comes out of a print head at the top of the window; what happened is printed line by line; anything that needs a hand has been stamped. Reading it is reading a receipt: items on the left, amounts on the right, a double rule, a total.
- **Unmistakable at a glance because:** it is the only layout where the content is narrow strips of paper lying on a darker counter, with torn zigzag edges, dot leaders and tilted stamps. All nine layouts of round three are full-width panels on one background; none has a second material.
- **Range:** half fun, vintage. The costume is a 1980s shop till. The usability is today's: real tables where a table is needed, real buttons, one primary action per slip.
- **Not a copy of:** any point-of-sale product, any receipt brand, and not the removed round-two Teletype (that was a full-width line-printer page with green bars and form feeds). Ledger has no green bars, no form feed, no page: it has a narrow roll, torn slips, stamps and totals.

### The three ideas the build must keep

1. **Two materials.** The counter (`--t-bg-0`) and the paper (`--t-bg-1`). Chrome sits on the counter. Content is always on paper. Nothing else has a background.
2. **A slip is a section.** One section of the real page is one slip: title, items with dot leaders, a double rule, the total line, the action, a foot line. Slips are torn apart by a zigzag edge (desktop: laid side by side; phone: one continuous roll with tear lines).
3. **A stamp is the worst state.** A slip whose content holds a problem or a needs-you item carries one tilted stamp with the real state word and its glyph. A healthy slip has no stamp. The eye finds the stamps first; that is the scan order.

## 2. The frame

Five fixed parts, top to bottom:

| Part        | What it is                                                                                                                                                                                                                                                                                      | Height              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Print head  | The header. A bar on the counter in `--t-bg-2`: product, pool status, live state, `Commands Ctrl+K`, user. Its lower edge is the paper slot: a 2 px `--t-border` line with a 6 px inner shadow made of `color-mix(in srgb, var(--t-bg-0) 60%, transparent)`. The roll starts directly under it. | 40 px               |
| Key row     | The seven areas as till keys: square keycaps `1 Overview` … `7 Help`, the digit small and dim at the left of the cap. The current key is pressed (filled `--t-accent`, text `--t-on-accent`, `aria-current="page"`). Inert items keep their cap, dashed border, `aria-disabled="true"`.         | 44 px               |
| Tab row     | The sub-pages of the current area as paper index tabs: small caps on `--t-bg-1` with the lower edge open, the current tab joined to the roll below it. Absent for an area without sub-pages (no empty row).                                                                                     | 32 px               |
| The counter | The page area. Holds the roll and the slips. Scrolls. Bottom padding equals the display height plus 16 px so the display never covers content.                                                                                                                                                  | rest                |
| Display     | The till display, fixed at the foot: left the command line `crsp> ▌` (opens the palette, accepts a node name), middle the `cli` of the current screen when it has one, right the key hints from `nav.keys` as keycaps.                                                                          | 36 px (phone 48 px) |

The breadcrumb (`nav.trail`) is not chrome: it is printed on the letterhead of the roll (see "Letterhead").

### Widths

| Width   | Frame                                                                                                                                                                                                                  | Paper                                                                                                                                                      |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 360/393 | Print head one row: product (short: `ui.product`), status glyph and count, user initial. Key row and tab row are replaced by one `Menu` button in the display. Display 48 px: `Menu`, command line, `Needs you` count. | One roll, full width minus 8 px counter each side. Slips follow each other on the roll, parted by tear lines. 13 px type, at least 38 characters per line. |
| 768     | Print head, key row (seven caps fit: 7 × 100 px), tab row scrolls no further than its own width: it wraps to a second line of tabs when it must. Display 40 px.                                                        | Two columns of slips, each 42 to 46 characters. Column one is the roll (attached to the slot); column two holds torn slips. Touch targets 44 px.           |
| 1024    | As 768.                                                                                                                                                                                                                | Two columns, each up to 52 characters; a wide sheet spans both.                                                                                            |
| 1300    | Full frame.                                                                                                                                                                                                            | Three columns of 44 to 48 characters, 20 px apart, centred.                                                                                                |
| 1600    | Full frame.                                                                                                                                                                                                            | Three columns plus the spike (side pane) at the right, 40 characters, fixed.                                                                               |
| 1920    | Full frame.                                                                                                                                                                                                            | Four columns plus the spike. The slip width never passes 52 characters: more width means more slips side by side, never a wider slip.                      |

A slip never stretches past 52 characters and never shrinks under 38. That is the measure of the whole layout.

### Desktop frame (1300 px)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│ CI Runners Shared Pool   ◷ 4 of 5 machines online   ● live updates        [Commands Ctrl+K]  demo-admin  │ print head
╞══════════════════════════════════════════════════════════════════════════════════════════════════════════╡ paper slot
│ [1 Overview] [2 Setup] [3 Pool] [4 Doctor] [5 Analytics] [6 Settings] [7 Help]                           │ key row
│  ┌Summary┐┌Machines┐┌Runners┐┌Images and caches┐┌Size and backends┐┌Pool setup┐                          │ tab row
│                                                                                                          │
│  ┌── the roll ─────────────┐   vvvvvvvvvvvvvvvvvvvvvvvvvvv   vvvvvvvvvvvvvvvvvvvvvvvvvvv                  │
│  │      letterhead         │   │ slip 02               │   │ slip 04               │                   │
│  │ ....................... │   │                       │   │                       │                   │
│  │ slip 01                 │   ^^^^^^^^^^^^^^^^^^^^^^^^^   ^^^^^^^^^^^^^^^^^^^^^^^^^                    │
│  │                         │   vvvvvvvvvvvvvvvvvvvvvvvvvvv   vvvvvvvvvvvvvvvvvvvvvvvvvvv                  │
│  ^^^^^^^^^^^^^^^^^^^^^^^^^^^   │ slip 03               │   │ slip 05               │                   │
│                                                                                                          │
│  o ┌──────────────────────── wide sheet (spans every column) ─────────────────────────────────────┐ o   │
│  o │ a shared part or a wide table                                                                 │ o   │
│                                                                                                          │
├──────────────────────────────────────────────────────────────────────────────────────────────────────────┤
│ crsp> ▌                              crsp machine list          [/] search [Enter] open [?] keys [j k]   │ display
└──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Phone frame (360 px)

```
┌──────────────────────────────────────┐
│ crsp      ◷ 4 of 5       ● live    d │ print head
╞══════════════════════════════════════╡
│┌────────────────────────────────────┐│
││            letterhead              ││
││ - - - - - - - 01 - - - - - - - - - ││ tear line
││ slip 01                            ││
││ - - - - - - - 02 - - - - - - - - - ││
││ slip 02                            ││
││ ...                                ││
│└vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv┘│
├──────────────────────────────────────┤
│ [Menu]  crsp> ▌        [◷ Needs you 2]│ display, 48 px
└──────────────────────────────────────┘
```

`Menu` opens a full sheet of paper from the bottom: the seven areas as full-width keys, the sub-pages of each area indented under it (all of them, inert ones marked), then the commands. `Close the menu` at its top.

### Paper kinds

- **The roll** (column one, or the whole phone): attached to the slot at the top, torn at its foot. Starts with the letterhead.
- **A slip:** a torn piece, zigzag at top and foot. Starts 12 px lower than the roll, so the roll reads as the one still in the printer.
- **A wide sheet:** for a shared part or a table of five columns or more. Spans every column. Its left and right margins carry feed holes (see Decoration). Straight edges, no zigzag. On a phone a wide sheet is an ordinary part of the roll and its table restacks into items.
- **The spike:** the side pane (1600 px and up; a sheet from the bottom below that). It holds the detail of the chosen row, printed as a small slip pinned at its top by a drawn pin (`●` on a 2 px `--t-border` line). Under 1600 px the same slip opens as a bottom sheet; on a phone as a full sheet. It carries `Open` (go to the real page) and `Close`.

### Letterhead (page head, on the roll)

```
            S E T U P
   Add machines, set sizes, connect
      repositories. (page lead)
   Machines > build-linux-02          <- nav.trail, links
   2026-11-29 14:32                   <- data.asOf, with ui.asOfLabel
........................................
```

Title centred, upper case, letter-spaced 0.3 em, 20 px bold. Lead centred, `--t-text-2`. Trail left, only when `nav.trail` is not empty. The date line always. A dotted rule closes it.

### Slip anatomy (every slip follows it)

```
vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv   torn edge (not on the roll's first slip)
            MACHINES   5        ┌─────────┐  <- stamp, only when not healthy
        crsp machine list       │✗ Problem│
----------------------------------------   single rule
build-linux-01 ................... Busy    item: name, leader, value at the right
   Linux amd64 · 8 CPU / 24 GiB            item detail lines, indented 3, --t-text-2
build-linux-02 ................... Busy
   ✗ over its load budget                  state line: glyph + word, state colour
========================================   double rule: the total follows
Machines online                  4 of 5    total line, 20 px bold
----------------------------------------
[ Add a machine ]                          the one primary action, full width on a phone
   Open in Pool > Machines                 links, plain underlined
* 0003 * 14:32 *                           foot line: slip number on this page, time; --t-text-3
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^   torn edge
```

Rules of the anatomy:

- Title line: the section title in upper case, the count after it. The `cli` of the section, when it has one, centred under it in `--t-text-3`; activating it copies it (`Copy`).
- An item is a link or a button when it opens something: the whole item line is the target, 40 px high on a phone.
- The double rule and total are present only when the section has a number that sums it (a tile, a count, a sum). No invented totals. A slip without a total ends with the single rule.
- At most one filled button per slip. Other actions are outlined or plain links.
- The foot line is decoration with real data (the order of the slip on the page and `data.asOf` time). `aria-hidden="true"`.

## 3. Every screen

Class of each screen (rule 1): **setup** = machines, machine, repositories, add-machine; **pool** = pool, jobs, run, runner; **overview** = overview; suggestions and ux are neither and show no live jobs.

**The live tape** exists only on pool and overview screens. It is the first thing on the roll after the letterhead: the last five events of the graph clock (`clock.fresh` appended to a short list), newest on top, one line each: time, glyph, the event's update line. Each new line prints in (see Motion). `PAUSED` shows as a stamp on the tape with the count of `events waiting`. Where a shared part is on the page the tape uses the same clock (`PartsLive`) and the part's own Pause is the control; on `jobs` (no part) the tape has its own `Pause` / `Resume` button. Setup screens never show the tape.

Column order below is the reading order; on a phone the slips follow in the same order on one roll.

### 3.1 overview (Overview `/`)

Leads with: the stamps. Slip 01 is `Needs you`, on the roll, right under the tape.

Order: live tape · 01 Needs you · 02 The pool (the six tiles as one receipt with the big total) · 03 Best next change · 04 Machines · 05 Next to start · 06 Routing labels · wide sheet A: Step board, scope `overview` · wide sheet B: Jobs over time.

- 02 The pool: the tiles are items (`Running ........ 8`), not six boxes. The total line is `Money saved` in double-height type; `Minutes saved` the item above the double rule. Each item links where its tile linked.
- 04 Machines: one item per machine with one block meter line for load against its budget mark and the slots as cells (`■■■■□□`), state word at the right. No job names here (the Step board has them: nothing twice). Link `Open in Pool > Machines`.
- 05 Next to start: three items; value at the right is the forecast start; the detail line is the wait reason with its glyph.
- Wide sheet A: `<StepBoard scope="overview">`, framed as a wide sheet titled by the part. It sits under the slips so that the stamps and totals lead and the board is one scroll away on 1300 px, on screen at 1920 px.
- Wide sheet B: Jobs over time, one text row per slot plus the waiting row, drawn with block characters; `Show as table` is a plain link in its foot. Height at most 40% of the window; it folds to the first two machines with `See all`.

```
 the roll                       column 2                       column 3
┌─────────────────────────────┐ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│        O V E R V I E W      │ │      THE POOL             │ │      MACHINES  5          │
│ The pool at a glance. ...   │ │ ------------------------- │ │       crsp machine list   │
│ 2026-11-29 14:32            │ │ Running ............... 8 │ │ ------------------------- │
│ ........................... │ │ Starting .............. 1 │ │ build-linux-01 ..... Busy │
│ 14:32:10 ▶ typecheck        │ │ Queued ............... 11 │ │   ▓▓▓▓▓▓░░│░ 62% of 80%   │
│   running on build-linux-01 │ │ No runner fits ........ 5 │ │   ■■■■□□  4 of 6          │
│ 14:32:04 ✓ lint success     │ │ Minutes saved ..... 1 384 │ │ build-linux-02 ..... Busy │
│ 14:31:58 ◷ deploy waits ... │ │ ========================= │ │   ▓▓▓▓▓▓▓│▓▓ 91% of 75%   │
│ - - - - - - 01 - - - - - -  │ │ Money saved               │ │   ✗ over its load budget  │
│     NEEDS YOU  2  ┌─────────┐ │ │   $11.07   estimate      │ │ win-build-01  Taking jobs │
│                   │◷ Needs  │ │ │ ------------------------- │ │ mac-mini-01 Not taking .. │
│ ----------------- │  you    │ │ │ Open the savings report   │ │ build-linux-03 .. Offline │
│ build-linux-03 is └─────────┘ │ │ * 0002 * 14:32 *          │ │ ========================= │
│  offline since 2026-11-28   │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ │ Machines online    4 of 5 │
│  22:14. Open it to bring..  │ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv │ Open in Pool > Machines   │
│  [ Open ]                   │ │   BEST NEXT CHANGE  5     │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^
│ octo/infra waits for a ...  │ │ Jobs wait a median of ... │ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│  [ Open ]                   │ │ Saves about 190 min a week│ │ NEXT TO START · ROUTING   │
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ │ Open it in Analytics > .. │ │ (two slips, 05 and 06)    │
 o ┌─ Step board, overview: status line · six step columns · one lane per repository ─────┐ o
 o ┌─ Jobs over time ───────────────────────────────────────────────── Show as table ─────┐ o
```

Phone: the same order on one roll; wide sheets become roll sections and the Step board uses its own phone form.

```
│        O V E R V I E W             │
│ 14:32:10 ▶ typecheck running ...   │
│ - - - - - - - 01 - - - - - - - - - │
│ NEEDS YOU 2            [◷ Needs you]│
│ build-linux-03 is offline since ...│
│ [ Open                           ] │
│ - - - - - - - 02 - - - - - - - - - │
│ THE POOL                           │
│ Running ........................ 8 │
│ Queued ........................ 11 │
│ ==================================  │
│ Money saved              $11.07    │
```

### 3.2 machines (Setup > Machines): setup, no live jobs

Leads with: the one list (rule 2). It is a wide sheet on desktop because it has five columns and an action per row; on a phone each machine is an item on the roll.

Order: 01 filter slip (search box, the state chips `Online`, `Finishing jobs`, `Not taking jobs` as tear-off tabs with counts; primary `Add a machine`) · wide sheet: the list.

List columns: Machine · System · Pool size (small meter `▓▓▓░░ 8 CPU / 24 GiB`, the numbers always printed) · Load budget (the budget number only, never the live load: this is Setup) · State (word and glyph) · `Change the pool size` (outlined button). A row with a problem state gets a small stamp in its State cell instead of the plain word, same word.

```
 the roll                        o ┌──────────────────────────── MACHINES  5 · crsp machine list ───────────────────┐ o
┌─────────────────────────────┐  o │ Machine         System        Pool size              Load budget  State        │ o
│          S E T U P          │  o │ --------------------------------------------------------------------------------│ o
│ ........................... │  o │ build-linux-01  Linux amd64   ▓▓▓▓░░░░ 8 CPU/24 GiB   80%   ● Busy      [Change the pool size] │
│ [/ Search machines        ] │  o │ build-linux-02  Linux amd64   ▓▓▓▓▓▓░░ 6 CPU/20 GiB   75%   ● Busy      [Change the pool size] │
│ ┌Online 3┐┌Finishing jobs 1┐│  o │ win-build-01    Windows amd64 ▓▓▓░░░░░ 6 CPU/16 GiB   80%   ✓ Taking jobs [Change ...]    │
│ ┌Not taking jobs 1┐         │  o │ mac-mini-01     macOS arm64   not set                 80%   ◷ Not taking jobs [Change ...] │
│ ========================== │  o │ build-linux-03  Linux amd64   ▓▓░░░░░░ 4 CPU/12 GiB   80%   ✗ Offline   [Change ...]      │
│ Machines                 5  │  o │ ================================================================================│ o
│ [ Add a machine ]           │  o │ 5 machines                                                                      │ o
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
```

Phone: each machine one item, the button full width under it.

```
│ build-linux-02 .............. Busy │
│   Linux amd64                      │
│   Pool size ▓▓▓▓▓▓░░ 6 CPU / 20 GiB│
│   Load budget 75%                  │
│ [ Change the pool size           ] │
│ . . . . . . . . . . . . . . . . . .│
```

### 3.3 machine (Setup > Machines > one machine): setup, no live jobs

The real page is nine sections and six screens tall. Here: nine slips, numbered 01 to 09, and the roll (column one) carries the **stub**: an index of the nine slips with each one's total and stamp word, each line a jump link. On a phone the stub is the first slip and a sticky `01–09` jump button sits in the display.

Order: stub · 01 Facts · 02 Uptime · 03 Service · 04 When it works · 05 Backends · 06 Budget and slots · 07 Disk · 08 Pool size · 09 Remove crsp.

- 02 Uptime: the 50-row table prints its first eight rows; the foot says `See all` (unrolls the slip in place; a slip may be long, it is a roll).
- 06 Budget and slots and 08 Pool size show settings and meters of what is reserved, never the jobs in the slots.
- 09 Remove crsp: the only slip with a `--t-problem` rule at its top instead of a zigzag; its button is outlined in `--t-problem`, never filled.
- No Step board here. The machine board (scope `machine`) is live data: it sits on the `runner` screen (3.10), as the baseline places it. This screen ends with a link line `Open in Pool > Machines`.

```
 the roll (stub)                  column 2                        column 3
┌─────────────────────────────┐ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│   b u i l d - l i n u x - 0 2 │ │ 01  FACTS                │ │ 06  BUDGET AND SLOTS      │
│ Machines > build-linux-02   │ │ CPU ... Intel Xeon E-2388G│ │ Load budget ......... 75% │
│ ........................... │ │ Cores ................. 8 │ │ Slots ................. 4 │
│ 01 Facts ................ ✓ │ │ Memory ............ 32 GB │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^
│ 02 Uptime ............... ✓ │ │ System ...... Linux amd64 │ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│ 03 Service .............. ✓ │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ │ 07  DISK        ┌───────┐ │
│ 04 When it works ........ ✓ │ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv │ ▓▓▓▓▓▓▓▓▓░ 94%  │ ● Note│ │
│ 05 Backends ............. ✓ │ │ 02  UPTIME               │ │ Rust build cache└───────┘ │
│ 06 Budget and slots ..... ✗ │ │ (8 rows)   See all       │ │ [ Wipe ]                  │
│ 07 Disk ................. ● │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ ^^^^^^^^^^^^^^^^^^^^^^^^^^^
│ 08 Pool size ............ ✓ │  ... 03, 04, 05 ...             ... 08, 09 ...
│ 09 Remove crsp              │
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
```

Phone: stub first, then 01 to 09 on the roll; the display shows `[01–09]` which opens the stub as a sheet.

### 3.4 pool (Pool > Overview): pool

Leads with: the Pool tree, as the first wide sheet, right under a one-line roll head. A view switch on the sheet's title line offers the two shared parts: `The pool as a map` (Pool tree, the default) and the Step board, scope `overview` (same switch the baseline uses, words from `ui.steps` and `ui.graph`). One is shown at a time.

Order: letterhead with live tape (short: three lines) · wide sheet: Pool tree | Step board · slips: 01 Queue plan · 02 Running · 03 Routing labels in use.

- The four count tiles of the real page are the head line of the wide sheet (`Running 8 · Starting 1 · Queued 11 · No runner fits 5`), not a slip: they repeat nothing because the tree shows no totals.
- 01 Queue plan: items in queue order; the item number is the place; value at the right is the start; detail lines are `Why it waits` and `Machine and runner`. Rows that need you carry the `◷ Needs you` stamp at item size. On 1300 px and up Queue plan is a wide sheet table instead (five columns).
- 02 Running: when empty, the empty state sentence printed centred between two dotted rules.
- The spike shows the part's side pane content when a node is chosen (the part owns its pane; the layout only frames it as a pinned slip).

```
┌─ the roll ──────────────────┐
│          P O O L            │   14:32:10 ▶ typecheck running on build-linux-01
│ ........................... │   14:32:04 ✓ lint success
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 o ┌─ [The pool as a map] [Steps]   Running 8 · Starting 1 · Queued 11 · No runner fits 5   [Pause] ─┐ o
 o │ Demand tree: what asks for work      │ state │      Supply tree: what you own                    │ o
 o │ ▾ octo/app                           │       │ ▾ Linux                                           │ o
 o │    ▶ typecheck ───────────────────── running ──────▸ build-linux-01 slot 3                      │ o
 o │    ◷ unit (node 24)                  waiting        ▾ build-linux-02  ✗ over its load budget     │ o
 o └──────────────────────────────────────────────────────────────────────────────────────────────────┘ o
 o ┌─ QUEUE PLAN  11 ─────────────────────────────────────────────────────────────────────────────────┐ o
 o │ #  Job              Why it waits                       Start   Machine and runner                │ o
 o │ 1  unit (node 24)   waits for a slot                   14:36   build-linux-01 · r2               │ o
 o │ 5  terraform plan   ◷ Needs you: no runner with its labels  --  not placed yet                   │ o
vvvvvvvvvvvvvvvvvvvvvvvvvvvvv   vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│ RUNNING                   │   │ ROUTING LABELS IN USE                 │
```

Phone: letterhead, tape, the part (its phone form: stacked trees, route chips), then Queue plan, Running and Routing labels as roll sections.

```
│          P O O L                   │
│ 14:32:10 ▶ typecheck running ...   │
│ [The pool as a map][Steps] [Pause] │
│ ▾ octo/app                         │
│    ▶ typecheck      running        │
│ - - - - - - - 01 - - - - - - - - - │
│ QUEUE PLAN 11                      │
│ 1 unit (node 24) ........... 14:36 │
│    waits for a slot                │
│    build-linux-01 · r2             │
```

### 3.5 jobs (Pool > Jobs): pool

Leads with: the journal. About thirty jobs is exactly what a receipt roll is for, so here the list is the roll.

Order: column one, the roll: letterhead · live tape with its own `Pause` · 01 filter slip (the chips `All`, `Queue`, `Running`, `Done`, `Runs` as tear-off tabs with counts; search; the filters State, Repository, Machine as three plain selects) · wide sheet: the Jobs table (Job, Status, Machine, Start, Why).

- Status cell: glyph and word in the state colour; a failed or timed out job has its word in a small stamp frame.
- Choosing a row pins its detail on the spike. A row of a run links to `run` (`href('run')?run=<key>`).
- Every tenth row is followed by a dotted rule (reading aid in place of zebra stripes).
- Double rule and total at the end: the count of the current chip (`Jobs  30`).

```
┌─ the roll ──────────────────┐  o ┌──────────────── JOBS  30 · crsp job list ────────────────────────────┐ o
│          P O O L            │  o │ Job               Status       Machine         Start   Why           │ o
│ 14:32:10 ▶ typecheck ...    │  o │ ---------------------------------------------------------------------│ o
│ [Pause]                     │  o │ typecheck         ▶ running    build-linux-01  14:29                 │ o
│ - - - - - - 01 - - - - - -  │  o │ unit (node 24)    ◷ waiting    not placed yet  14:36   waits for a slot │
│ ┌All 30┐┌Queue 11┐┌Running 8┐│ o │ terraform plan    ◷ waiting    not placed yet  --      no runner with its labels │
│ ┌Done 11┐┌Runs┐             │  o │ e2e (chromium)    [✗ failure]  build-linux-02  14:02                 │ o
│ [/ Job, workflow or repo  ] │  o │ . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . .│ o
│ State [All ▾] Repository .. │  o │ =====================================================================│ o
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^  o │ Jobs                                                             30  │ o
```

Phone: one item per job.

```
│ typecheck ............... ▶ running│
│    build-linux-01 · 14:29          │
│ terraform plan .......... ◷ waiting│
│    no runner with its labels       │
│    not placed yet                  │
```

### 3.6 repositories (Setup > Pool setup): setup, no live jobs

Leads with: `Needs you` (the repository that is off or needs repair), stamped, on the roll.

Order: 01 Needs you · 02 the four tiles as one slip (Machines, Runners, GitHub App, Repositories as items) · 03 Using the pool (tick list) · 04 Not using the pool (tick list) · 05 GitHub App (three facts) · 06 Switch to crsp runners. The note of the real page prints as a `● Note` line at the foot of slip 02.

- Tick lists: each repository is an item with a real checkbox at its left (`[x] octo/app`); a repository that left the installation is `aria-disabled` with its reason on the detail line.
- The sticky action row of the real page (`Add a repository`, `Turn on`, `Turn off`) becomes a strip of paper fixed above the display while at least one box is ticked, with the count of ticked rows; otherwise the three actions sit at the foot of slip 03 (primary: `Add a repository`).
- No jobs-today counts, no median waits here (live figures: rule 1).

```
 the roll                       column 2                       column 3
┌─────────────────────────────┐ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│          S E T U P          │ │ USING THE POOL  7         │ │ NOT USING THE POOL  1     │
│ ........................... │ │ [ ] octo/app              │ │ [ ] octo/docs             │
│ NEEDS YOU      ┌──────────┐ │ │ [x] octo/api              │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^
│                │◷ Needs you│ │ │ [ ] octo/infra  ◷ ...     │ vvvvvvvvvvvvvvvvvvvvvvvvvvvvv
│ octo/infra ... └──────────┘ │ │ ========================= │ │ GITHUB APP                │
│ [ Open ]                    │ │ Using the pool          7 │ │ (three facts)             │
│ - - - - - - 02 - - - - - -  │ │ [Add a repository]        │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^
│ Machines ................ 5 │ │  Turn on    Turn off      │ │ SWITCH TO CRSP RUNNERS    │
│ Runners ................ 14 │ ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
│ GitHub App ............ ... │
│ Repositories ............ 8 │
┌──────────── 1 ticked:  [Turn on] [Turn off] ────────────┐   <- strip above the display
```

Phone: same order on the roll; the ticked strip sits above the display, full width.

### 3.7 suggestions (Analytics > Suggestions)

Leads with: the first change, as an invoice: what to change, what it saves.

Order: 01 switch slip (the second switch `Do next`, `Tests`, `Guardrails` as index tabs; repository chips as tear-off tabs) · 02 the best suggestion (number 1) as a full slip with the fix sentence, `Sure?`, `Who decides`, and the total `Saves a week` in double-height type; primary `Review the first change` · wide sheet: `Suggestions, best first` (#, Change with the fix sentence under it, Sure?, Saves a week, Who decides).

- The sheet ends with a double rule and the sum of `Saves a week` only if the data gives that sum; otherwise the count of suggestions.
- No stamps here unless a row has a state in the data.

```
┌─ the roll ──────────────────┐  o ┌──────────── SUGGESTIONS, BEST FIRST ───────────────────────────────┐ o
│      A N A L Y T I C S      │  o │ #  Change                              Sure?   Saves a week  Who decides │
│ ┌Do next┐┌Tests┐┌Guardrails┐│  o │ 1  Jobs wait a median of 4 min ...      High    190 min       You    │ o
│ ┌All┐┌octo/app┐┌octo/api┐.. │  o │      fix sentence, indented, --t-text-2                              │ o
│ - - - - - - 02 - - - - - -  │  o │ 2  ...                                                               │ o
│ 1  Jobs wait a median of .. │  o │ ====================================================================│ o
│    fix sentence             │  o │ Suggestions                                                       5  │ o
│ Sure? ................ High │
│ Who decides ........... You │
│ =========================== │
│ Saves a week                │
│   190 min                   │
│ [ Review the first change ] │
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
```

Phone: 01, 02, then each further suggestion as an item (number, change, fix sentence, three leader lines).

### 3.8 add-machine (the wizard): setup, no live jobs

One slip only, centred, 52 characters, on the roll: a wizard is a single receipt being printed. The step row is the receipt's own numbered list at its top; the body prints under it; the result is the total. The link back (`Machines`) is on the letterhead trail.

Shared wizard behaviour (from the wizard data; the page passes data only): later steps cannot be pressed; `Stop` shows only while `state.stop` is set; the button that starts work is disabled and says the busy word while it runs.

Step row, always five lines, glyph by `status`: `✓` done · `▶` current · `·` later · `✗` failed. Later steps are `--t-text-3` and `aria-disabled`.

| State             | What the slip shows                                                                                                                                                                                                                                                                                          | Stamp              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| `first-run`       | Step `System` current. The system choice as three large keys; `How to join` as three options; `Nothing has changed yet.` printed as a centred line between dotted rules. Primary: the state's `primary`. No Stop.                                                                                            | none               |
| `running`         | Step `Joining the machine` current. The join command in a framed box with `Copy`; the `One-time join code` in double-height type; `Live progress`: the three progress lines, the active one with the print-head caret `▌` and the busy word. Primary disabled with the busy word; `Stop` outlined beside it. | none               |
| paused            | When the page is hidden or the clock is paused: the active progress line loses its caret, a `⏸ PAUSED` stamp sits on the progress block. Same buttons as running.                                                                                                                                            | `⏸ PAUSED`         |
| stopped           | After `Stop`: the progress lines freeze, the current one marked `■` with the word of `actions.stop`; `Nothing has changed yet.` printed again; primary `Start again`.                                                                                                                                        | none               |
| `failed`          | The failed progress line `✗` in `--t-problem` with the state's `line` under it; primary `Try again`; `Start again` as a link. The slip's top edge is a `--t-problem` rule.                                                                                                                                   | `✗` + failure word |
| `done`            | All steps `✓`. Body: `What really happened.` then the result as items (machine name, system, state) and a double rule with the total line `Machine ready`. Primary: the state's `primary` (to the machine). The slip tears off: zigzag foot appears (it had a straight foot while printing).                 | `✓` + done word    |
| done after reload | Identical to `done`, no motion, stamp already down.                                                                                                                                                                                                                                                          | `✓` + done word    |

```
              ┌──────────────────────────────────────────────────┐
              │           A D D   A   M A C H I N E              │
              │ Machines > Add a machine                         │
              │ .................................................│
              │ ✓ 1 System ................ Choose the system .. │
              │ ✓ 2 How to join                                  │
              │ ✓ 3 Review                                       │
              │ ▶ 4 Joining the machine                          │
              │ · 5 Done                                         │
              │ -------------------------------------------------│
              │ Command                                  [Copy]  │
              │ ┌──────────────────────────────────────────────┐ │
              │ │ curl -fsSL ... | sh -s -- --code ....        │ │
              │ └──────────────────────────────────────────────┘ │
              │ One-time join code                               │
              │    7 K 4 2 - Q M 9 X                             │
              │ LIVE PROGRESS                                    │
              │ ✓ Waiting for the agent                          │
              │ ▶ Agent connected ▌                              │
              │ · Machine ready                                  │
              │ -------------------------------------------------│
              │ [ Waiting for the agent … ] (disabled)  [ Stop ] │
              └──────────────────────────────────────────────────┘   straight foot while printing
```

Phone: the same slip is the roll; buttons full width, `Stop` under the primary; the command box wraps (no sideways scroll), `Copy` is a full-width button under it.

### 3.9 run (Pool > Jobs > a run): pool

Leads with: the board's status line, printed as the letterhead's second line, so the answer ("3 of 7 jobs finished, 2 running, 2 waiting") is read before any card.

Order: letterhead (title `Run`, trail back to Jobs, the run key and repository) · live tape (three lines, only events of this run) · wide sheet: `<StepBoard scope="run" subject={run}>`.

Nothing else. The board's own tree and table views are one switch away inside the part and already are this run's receipt; a second list of the same jobs would show them twice (rule 2).

```
┌─ the roll ──────────────────┐
│            R U N            │   14:32:10 ▶ typecheck running on build-linux-01 slot 3
│ Jobs > Run 4118 · octo/api  │   14:32:04 ✓ lint success
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 o ┌─ Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting ─────────── [Board][Tree][Table] ─┐ o
 o │ Queued      Finding a runner  Waiting for room  Starting      Running          Finished             │ o
 o │             ┌──────────────┐  ┌──────────────┐                ┌──────────────┐ ┌──────────────┐     │ o
 o │             │◷ terraform   │  │◷ unit        │                │▶ typecheck   │ │✓ lint        │     │ o
 o │             │ no runner .. │  │ waits for .. │                │ running 2 min│ │ success      │     │ o
 o └────────────────────────────────────────────────────────────────────────────────────────────────────┘ o
```

Phone: letterhead, tape, the part in its phone form.

```
│            R U N                   │
│ Jobs > Run 4118 · octo/api         │
│ 14:32:10 ▶ typecheck running ...   │
│ Run 4118 on octo/api: 3 of 7 ...   │
│ (Step board, phone form)           │
```

### 3.10 runner (a runner): pool

Leads with: who the runner is, in one slip, then its work.

Order: letterhead (title `Runner`, trail Machines > machine > runner) · slip 01 on the roll: the runner's facts (name, machine, backend, labels as tags, persistence, state word, age); no total · wide sheet A: `<StepBoard scope="runner" subject={runner}>` · wide sheet B: `<StepBoard scope="machine" subject={machine}>`: one lane per runner of the machine; this runner's lane is marked by a `▌` bar in `--t-accent` in the sheet's left margin and the words `You are here`.

Both boards share one clock (`PartsLive`) and one Pause (on sheet A's title line; sheet B shows only the `PAUSED` mark). The tape is not shown here: two boards already move.

```
┌─ the roll ──────────────────┐
│         R U N N E R         │
│ Machines > build-linux-01 > │
│   build-linux-01-r2         │
│ ........................... │
│ Machine ..... build-linux-01│
│ Backend ......... Container │
│ Labels   [linux] [pool-main]│
│ Kind ........... Ephemeral  │
│ State ................ busy │
^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
 o ┌─ Runner build-linux-01-r2: 1 running, 1 waiting ───────────────────────── [Pause] ─┐ o
 o │ Queued | Finding a runner | Waiting for room | Starting | Running | Finished       │ o
 o └─────────────────────────────────────────────────────────────────────────────────────┘ o
 o ┌─ Machine build-linux-01: lanes r1 … r6 ────────────────────────────────────────────┐ o
 ▌ │ r2  You are here                                                                    │ o
 o └─────────────────────────────────────────────────────────────────────────────────────┘ o
```

Phone: facts slip, runner board, machine board, in that order on the roll.

### 3.11 ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

A till's settings are its key legend and its paper. Three slips and one wide sheet.

Order: wide sheet: **Layout** · slip 01 **Theme** (on 1300 px and up it takes two columns' width as a wide slip) · slip 02 **Graphs** · slip 03 **Text size** · slip 04 **Mode**.

- **Layout cards:** each layout is a small torn receipt, 24 characters wide, in a wrapping row on the wide sheet: the name in caps, a dotted rule, the live preview (the shell's shared preview, drawn with the current theme, 16:10, framed by a 1 px `--t-divider` line), the description in `--t-text-2`, the credits line, and a foot. The current one carries the stamp `✓` with the word the data gives for the current choice and a 2 px `--t-accent` frame; choosing is one press on the whole card (a radio in a `radiogroup`); there is no separate button. Choosing switches the app and stays on this screen.
- **Theme swatches:** a paper sample book. First line: `Ledger (Default)`. Then the twelve themes, one item per theme: the name at the left, the dark and the light swatch at the right as two paper chips, each 6 characters wide showing `Aa ●` in that theme's `text` on its `bg-1` with a dot of its `accent`, each chip a radio (`<theme> Dark`, `<theme> Light` as accessible names). The current chip has a 2 px `--t-focus`-coloured frame and `✓`. The theme named Phosphor and the layout named Phosphor are told apart by where they are: one is on the Layout sheet, one in the Theme slip, and the default line always reads `<Layout name> (Default)`.
- **Graphs, Text size, Mode:** each a slip with one `radiogroup` printed as till keys in a row (Mode: `System`, `Dark`, `Light`); the pressed key is the current one. Each choice saves at once; the slip's foot prints the time of the last change (decoration, `aria-hidden`).

```
 o ┌────────────────────────────────────────── LAYOUT ───────────────────────────────────────────────┐ o
 o │ vvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvv        │ o
 o │ │ LEDGER   ┌───────┐│ │ CLASSIC            │ │ BULLETIN           │ │ GREENHOUSE         │  ...   │ o
 o │ │ ........ │✓ now  ││ │ .................. │ │ .................. │ │ .................. │        │ o
 o │ │ ┌──────────────┐ │ │ ┌──────────────┐   │ │ ┌──────────────┐   │ │ ┌──────────────┐   │        │ o
 o │ │ │ live preview │ │ │ │ live preview │   │ │ │ live preview │   │ │ │ live preview │   │        │ o
 o │ │ └──────────────┘ │ │ └──────────────┘   │ │ └──────────────┘   │ │ └──────────────┘   │        │ o
 o │ │ The pool on a .. │ │ description        │ │ description        │ │ description        │        │ o
 o │ │ Design: … Code: …│ │ Design: … Code: …  │ │                    │ │                    │        │ o
 o │ ^^^^^^^^^^^^^^^^^^^^^^ ^^^^^^^^^^^^^^^^^^^^^^ ^^^^^^^^^^^^^^^^^^^^^^ ^^^^^^^^^^^^^^^^^^^^^^        │ o
vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv  vvvvvvvvvvvvvvvvvvvvvv vvvvvvvvvvvvvvvvvvvvvv
│ THEME                                                │  │ GRAPHS             │ │ MODE               │
│ Ledger (Default) ............... [Aa ●✓] [Aa ●]      │  │ [key] [key] [key]  │ │ [System][Dark][Light]│
│ Phosphor ....................... [Aa ● ] [Aa ●]      │  ^^^^^^^^^^^^^^^^^^^^^^ ^^^^^^^^^^^^^^^^^^^^^^
│ Tokyo Night .................... [Aa ● ] [Aa ●]      │  │ TEXT SIZE          │
│ ... (twelve)                                         │  │ [key] [key] [key]  │
```

Phone: Layout cards two per row (each 20 characters; the preview keeps 16:10), Theme as items with the two chips at the right, each chip 44 px high; then Graphs, Text size, Mode.

```
│ L A Y O U T                        │
│ ┌ LEDGER  ✓ ┐  ┌ CLASSIC   ┐       │
│ │ preview   │  │ preview   │       │
│ └───────────┘  └───────────┘       │
│ - - - - - - - 01 - - - - - - - - - │
│ THEME                              │
│ Ledger (Default) ... [Aa ●✓][Aa ●] │
│ Phosphor ........... [Aa ● ][Aa ●] │
```

## 5. Type

One face. A receipt printer has one font and gets its hierarchy from size doubling, weight, case and spacing. No second face.

- **Stack:** `ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace`. `font-variant-numeric: tabular-nums`. No ligatures (`font-variant-ligatures: none`).

| Step   | Size / line   | Weight | Use                                                                                    |
| ------ | ------------- | ------ | -------------------------------------------------------------------------------------- |
| double | 28 px / 32 px | 700    | The one total of a slip that matters (Money saved, Saves a week, the join code)        |
| total  | 20 px / 28 px | 700    | Total lines, the letterhead title                                                      |
| title  | 14 px / 20 px | 700    | Slip titles, upper case, letter-spacing 0.12 em                                        |
| body   | 14 px / 20 px | 400    | Items, table cells (13 px / 20 px on a phone)                                          |
| strong | 14 px / 20 px | 600    | Item names, state words                                                                |
| small  | 12 px / 16 px | 400    | Detail lines, cli lines, foot lines, column heads (upper case, letter-spacing 0.08 em) |

- **Case:** upper case only for the letterhead title, slip titles, column heads and stamps. Everything from the data that is a sentence, a name or a state word keeps the case the data gives (`waiting`, `Not taking jobs`, `success`). A stamp shows the data's word in upper case by CSS (`text-transform`), so a screen reader hears the real word.
- **Letterhead title:** letter-spacing 0.3 em, centred. On a phone 18 px and 0.2 em so that `ADD A MACHINE` fits one line at 360 px.
- **Alignment:** names left, amounts right, always on the same right edge of the slip. Numbers never centred.
- Text size setting (UX page) scales the whole scale; the slip keeps its width in characters, so a larger size means fewer columns of slips.

## 6. Space and shape

- **Unit:** 4 px. Vertical rhythm is the 20 px line: every block is a whole number of lines. Scale: 4, 8, 12, 20 (one line), 40 (two lines).
- **Slip padding:** 2 characters left and right, one line top and bottom. Between slips in a column: 20 px of counter. Between columns: 20 px.
- **Corners:** 0 everywhere. Paper is cut, not rounded. Keys and buttons: 2 px radius (a keycap), the only rounding in the layout.
- **Borders:** paper has no border; it is told from the counter by tone, by its torn edges and by one soft drop (`0 1px 0 var(--t-divider)`). Buttons and inputs: 1 px `--t-border`. A table on a wide sheet has no cell borders: rules only (single under the head, double above the total).
- **Rules:** single `-`, double `=`, dotted `.` are drawn with CSS borders (`dashed`, `double`, `dotted` in `--t-border` / `--t-text-3`), not with typed characters, so they never wrap or misalign. Dot leaders between a name and its value: a flex spacer with a dotted bottom border in `--t-text-3`; `aria-hidden`.
- **Box-drawing:** only for the command box of the wizard and the stamp frame (both CSS borders that look like single-line boxes). No double-line box frames around sections: that is Bulletin's.
- **Density:** medium. An item is one 20 px line plus optional detail lines; on a phone an item that is a target has 10 px padding above and below (40 px).
- **Measure on wide screens:** more slips, never wider slips (38 to 52 characters). The group of columns is centred on the counter; what is left of the counter stays empty and dark at both sides, equal. A wide sheet spans exactly the group of columns (not the window).
- **Order of slips in columns:** fill by reading order, column by column (a CSS multi-column or a grid with explicit placement), keeping the roll in column one. A slip never breaks across columns (`break-inside: avoid`).

## 7. Decoration and terminal feeling

Allowed, and how much:

| Decoration                                     | Rule                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Torn edge                                      | A zigzag of 8 px teeth at the top and foot of a slip: a `mask` or a repeating `conic-gradient` on a 6 px pseudo-element, paper colour over counter colour. The roll's top has none (it is in the slot).                                                                                                                                                                                                 |
| Tear line (phone)                              | A dashed 1 px line in `--t-text-3` across the roll with the next slip's two-digit number centred on it. 20 px high. `aria-hidden`.                                                                                                                                                                                                                                                                      |
| Feed holes                                     | Wide sheets only: one column of 6 px round holes every 20 px in each side margin (a repeating radial gradient of `--t-bg-0`). Never on slips. Hidden on a phone.                                                                                                                                                                                                                                        |
| Stamp                                          | State word + glyph, upper case, 12 px bold, 2 px border, 4 px padding, rotated −4° (every second stamp +3°), colour = the state colour, fill = the state's `-bg` at 70% (`color-mix`), slightly uneven ink by `opacity: .92`. One per slip, top right, overlapping the title line, never covering text (the title line reserves its width). At most the state word of the data; never an invented word. |
| Prompt and caret                               | The display's `crsp> ▌`: a block caret, 1000 ms blink, only there and on the one active progress line of the wizard and the newest tape line for 600 ms.                                                                                                                                                                                                                                                |
| Key hints                                      | Keycaps (1 px border, 2 px radius, 12 px) in the display; the digits on the area keys; `Ctrl+K` on the print head.                                                                                                                                                                                                                                                                                      |
| Block meters                                   | `▓` filled and `░` empty, 8 or 10 cells, the budget mark as `│` inside the meter, the numbers always printed after it. Colour: `--t-text` cells; over budget: `--t-problem` cells and the state line under it.                                                                                                                                                                                          |
| Slot cells                                     | `■` busy, `□` free, in a row, with `n of m` printed.                                                                                                                                                                                                                                                                                                                                                    |
| Cli barcode                                    | Under a slip's foot line, when the section has a `cli`: a 12 px high strip of vertical bars made from a repeating linear gradient whose stops come from the string's character codes (or one fixed pattern if simpler), in `--t-text-3`, then the cli text. `aria-hidden` on the bars. At most one per slip. Drop it entirely if it costs more than 30 lines of code.                                   |
| End of roll                                    | The last 40 px of the page's roll carries a soft stripe at each paper edge in `color-mix(in srgb, var(--t-problem) 25%, transparent)`: the mark a real roll shows when it runs out. It means "nothing more below". `aria-hidden`.                                                                                                                                                                       |
| Paper grain                                    | None. No texture, no image, no noise, no curl, no drop shadow beyond the 1 px line.                                                                                                                                                                                                                                                                                                                     |
| Glow, scan lines, ANSI bars, gradients on text | Not allowed. Thermal print is flat.                                                                                                                                                                                                                                                                                                                                                                     |
| Faded print                                    | Not allowed for content. `--t-text-3` is the lightest ink, and it passes 4.5 to 1.                                                                                                                                                                                                                                                                                                                      |

Terminal feeling comes from: the visible command line with its caret, keycaps everywhere a key works, monospace columns with a hard right edge, block meters, the cli line on each slip, and the tape printing events line by line like a log tail.

Every colour above comes from the `--t-*` variables or a `color-mix` of them. No literal outside `theme.ts`.

## 8. Motion

| Event                               | What moves                                                                                                                                                                                   | Time             | Reduced motion                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ------------------------------------ |
| A live event arrives (tape)         | The new line is revealed top to bottom by a clip (the print head lays it down); the older lines move down one line.                                                                          | 180 ms, linear   | The line appears; no shift animation |
| A slip's worst state changes        | The old stamp is removed; the new one is pressed down: scale 1.15 to 1 and opacity 0 to .92.                                                                                                 | 150 ms, ease-out | A swap                               |
| Step board card changes step        | The part's own motion (under 600 ms, one at a time). The layout adds nothing.                                                                                                                | part             | part                                 |
| Wizard progress line becomes active | The caret moves to it.                                                                                                                                                                       | swap             | swap                                 |
| Wizard reaches done                 | The straight foot of the slip becomes the torn edge and the stamp is pressed.                                                                                                                | 150 ms           | A swap                               |
| A row is chosen                     | Its detail slip slides onto the spike from the right (bottom sheet: from below).                                                                                                             | 160 ms, ease-out | It appears                           |
| A total changes                     | The number swaps; a 600 ms underline in `--t-accent` under the new number fades out.                                                                                                         | 600 ms           | A swap                               |
| Caret                               | Blink 1000 ms.                                                                                                                                                                               | steady           | Solid, no blink                      |
| Paused                              | Nothing prints. The tape keeps its last lines; `PAUSED` stamp and the count of events waiting. On resume the held lines print one by one, 60 ms apart, at most ten; the rest appear at once. |                  | They appear at once                  |

Nothing else moves. No page-load feed animation, no parallax, no hover lift. Paper does not wobble.

## 9. States

Colour is never alone: glyph and word, always.

| State            | Glyph | Word (from the data)                                              | Colour role                                                             | As a stamp                                                   |
| ---------------- | ----- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| Running          | `▶`   | `running`                                                         | `--t-info`                                                              | never                                                        |
| Starting         | `◔`   | `starting`                                                        | `--t-info`                                                              | never                                                        |
| Waiting          | `◷`   | `waiting`, `Reserved`, and the wait reason on the next line       | `--t-waiting`                                                           | only as `Needs you` when it needs you                        |
| Needs you        | `◷`   | `Needs you`                                                       | `--t-waiting` on `--t-waiting-bg`                                       | yes                                                          |
| Problem          | `✗`   | `Problem`, `failure`, `timed out`, `lost`, `over its load budget` | `--t-problem` on `--t-problem-bg`                                       | yes                                                          |
| Done             | `✓`   | `success`, `finished`, `Taking jobs`                              | `--t-ok`                                                                | only on the wizard's done slip                               |
| Cancelled        | `⊘`   | `cancelled`                                                       | `--t-text-2`                                                            | never                                                        |
| Note             | `●`   | `Note`                                                            | `--t-note` on `--t-note-bg`                                             | yes, smallest (10 px)                                        |
| Busy (machine)   | `●`   | `Busy`                                                            | `--t-text`                                                              | never                                                        |
| Not taking jobs  | `◌`   | `Not taking jobs`                                                 | `--t-waiting`                                                           | never                                                        |
| Offline          | `○`   | `Offline`, `offline`                                              | `--t-text-2`; the item's text drops to `--t-text-2`; it keeps its place | yes, with `--t-problem` when the data counts it as needs you |
| Paused           | `⏸`   | `PAUSED`, `Paused`                                                | `--t-note`                                                              | yes, on the tape or the wizard                               |
| Free slot / idle | `□`   | `free`, `idle`                                                    | `--t-text-3`                                                            | never                                                        |

- **Empty:** the data's empty sentence, centred on the slip between two dotted rules, `--t-text-2`. The slip keeps its title and has no total. One line for an empty lane (the part's rule).
- **Loading:** the slip is there with its title; the body is three lines of leaders with no values and the caret on the first; the word from `busy.loading`. No skeleton shimmer.
- **Error:** the slip gets a `--t-problem` rule at its top, the `✗ Problem` stamp, the error sentence, and `Try again` as its primary.
- **Disabled / inert:** `--t-text-3`, dashed border for keys, `aria-disabled="true"`, never hidden; the cursor stays default. A nav item not in the prototype also shows `ui.shell.notBuilt` as its title text.
- **Focus:** a 2 px `--t-focus` outline, offset 2 px, on every control; on an item line the outline wraps the whole line.
- **Selected row:** `--t-bg-2` fill across the line plus `▌` in `--t-accent` at its left.

## 10. Default theme: `Ledger (Default)`

Dark is the till at night: a near-black counter and dim warm paper with cream ink. Light is the till by day: a kraft counter and warm white paper with black ink; violet is the stamp-pad ink used for the accent. Ratios are WCAG contrast of the value against each background step; text needs 4.5, borders and focus 3.

### Dark

| Variable     | Value     | on `bg-0` | on `bg-1` (paper) | on `bg-2` | Other                |
| ------------ | --------- | --------- | ----------------- | --------- | -------------------- |
| `bg-0`       | `#12100e` |           |                   |           | the counter          |
| `bg-1`       | `#211e1a` |           |                   |           | the paper            |
| `bg-2`       | `#302b25` |           |                   |           | print head, selected |
| `text`       | `#efe7d6` | 15.4      | 13.5              | 11.4      |                      |
| `text-2`     | `#c2b8a3` | 9.7       | 8.4               | 7.1       |                      |
| `text-3`     | `#a39a85` | 6.8       | 5.9               | 5.0       |                      |
| `border`     | `#8a806c` | 4.9       | 4.3               | 3.6       |                      |
| `divider`    | `#3d372f` | 1.6       | 1.4               | 1.2       | quiet line only      |
| `accent`     | `#b3b0ff` | 9.6       | 8.4               | 7.1       |                      |
| `on-accent`  | `#14122e` |           |                   |           | 9.1 on `accent`      |
| `ok`         | `#7fd69a` | 10.8      | 9.5               | 8.0       | 8.6 on `ok-bg`       |
| `ok-bg`      | `#1b2a20` |           |                   |           | `text` on it 12.2    |
| `waiting`    | `#f0c35a` | 11.4      | 10.0              | 8.5       | 8.9 on `waiting-bg`  |
| `waiting-bg` | `#2e2716` |           |                   |           | `text` on it 12.0    |
| `problem`    | `#ff8a7a` | 8.3       | 7.2               | 6.1       | 6.9 on `problem-bg`  |
| `problem-bg` | `#331c18` |           |                   |           | `text` on it 12.9    |
| `note`       | `#7fcbe0` | 10.4      | 9.1               | 7.7       | 8.2 on `note-bg`     |
| `note-bg`    | `#172a30` |           |                   |           | `text` on it 12.1    |
| `info`       | `#d9a6f0` | 9.6       | 8.4               | 7.1       |                      |
| `focus`      | `#b3b0ff` | 9.6       | 8.4               | 7.1       |                      |

### Light

| Variable     | Value     | on `bg-0` | on `bg-1` (paper) | on `bg-2` | Other                |
| ------------ | --------- | --------- | ----------------- | --------- | -------------------- |
| `bg-0`       | `#cfc7b6` |           |                   |           | the counter          |
| `bg-1`       | `#fbf7ec` |           |                   |           | the paper            |
| `bg-2`       | `#efe8d6` |           |                   |           | print head, selected |
| `text`       | `#1c1a17` | 10.3      | 16.2              | 14.2      |                      |
| `text-2`     | `#3f3a32` | 6.7       | 10.5              | 9.2       |                      |
| `text-3`     | `#4d483e` | 5.4       | 8.5               | 7.4       |                      |
| `border`     | `#6f6858` | 3.3       | 5.2               | 4.5       |                      |
| `divider`    | `#d8d0bd` | 1.1       | 1.4               | 1.3       | quiet line only      |
| `accent`     | `#34298f` | 6.7       | 10.5              | 9.2       |                      |
| `on-accent`  | `#fbf7ec` |           |                   |           | 10.5 on `accent`     |
| `ok`         | `#135230` | 5.5       | 8.6               | 7.5       | 7.6 on `ok-bg`       |
| `ok-bg`      | `#e0edd9` |           |                   |           | `text` on it 14.3    |
| `waiting`    | `#664400` | 5.2       | 8.2               | 7.2       | 7.2 on `waiting-bg`  |
| `waiting-bg` | `#f5e7c4` |           |                   |           | `text` on it 14.1    |
| `problem`    | `#8f1f15` | 5.3       | 8.3               | 7.2       | 6.8 on `problem-bg`  |
| `problem-bg` | `#f6ddd6` |           |                   |           | `text` on it 13.4    |
| `note`       | `#0a4c61` | 5.6       | 8.8               | 7.7       | 7.7 on `note-bg`     |
| `note-bg`    | `#dcebee` |           |                   |           | `text` on it 14.2    |
| `info`       | `#5a2580` | 6.2       | 9.8               | 8.5       |                      |
| `focus`      | `#34298f` | 6.7       | 10.5              | 9.2       |                      |

### Derived colours (never literals)

| Use                       | Formula                                                                   |
| ------------------------- | ------------------------------------------------------------------------- |
| Paper slot shadow         | `color-mix(in srgb, var(--t-bg-0) 60%, transparent)`                      |
| Stamp fill                | `color-mix(in srgb, var(--t-<state>-bg) 70%, transparent)`                |
| End-of-roll stripe        | `color-mix(in srgb, var(--t-problem) 25%, transparent)`                   |
| Feed holes                | `var(--t-bg-0)`                                                           |
| Leaders, tear line, rules | `var(--t-text-3)` (dotted, dashed) and `var(--t-border)` (single, double) |
| Total underline flash     | `var(--t-accent)`                                                         |

With the twelve console themes the two materials must still read: where a theme's `bg-0` and `bg-1` are closer than 1.15 to 1 (a few dark themes), add a 1 px `--t-border` line to the paper's left and right edges. Do it with one rule for all themes (`border-inline: 1px solid var(--t-divider)`), not per theme, and check it in the two themes you screenshot.

## 11. What the coding agent must check by eye

1. **Two materials at a glance.** On every screen, squint: you see strips of paper on a counter, not panels in a page. If a slip touches the window edge on desktop or two slips merge, it fails.
2. **Stamps lead.** On overview, the first thing the eye lands on is the `Needs you` stamp, then the `Problem` stamp on Machines. A stamp never covers a word and never causes a sideways scroll at 360 px (rotation overflow is clipped by the slip's padding, not by `overflow: hidden` on text).
3. **The right edge.** Every value on a slip ends on the same right edge; leaders reach it; no value wraps under its name except on purpose (detail lines).
4. **Measure.** At 1300, 1600 and 1920 px no slip is wider than 52 characters or narrower than 38, and the columns are centred. At 768 px there are two columns, not one stretched roll.
5. **Setup is quiet.** machines, machine, repositories and add-machine show no tape, no job name, no running count, no load-now figure.
6. **Nothing twice.** Overview's Machines slip shows no job names; the Step board is the only place jobs appear there besides Next to start (place and start time).
7. **The display never covers content**: scroll every screen to its end at 360 px and at 1300 px; the end-of-roll stripe is fully visible above the display.
8. **Wizard, every state:** first run, running, paused, stopped, failed, done, done after reload. Later steps cannot be pressed; Stop is there only while the work can stop; the primary is disabled and says its busy word while it runs; done shows the result and the torn foot.
9. **Themes.** Default dark and light, plus one dark and one light console theme (suggest Nord dark and Solarized light): paper still differs from the counter; stamps keep 4.5 to 1; the pressed area key is readable.
10. **Shared parts are untouched inside.** The Pool tree and the Step board keep their structure; only the sheet around them (title line, margins with feed holes) is Ledger's.
11. **Phone:** tear lines carry the slip numbers; every item that opens something is 40 px high or more; tables on wide sheets restack into items; no sideways scroll at 360 and 393 px.
12. **Reduced motion:** the tape does not animate, stamps swap, the caret is solid.
13. **Human checks no test can do:** the page looks like one till with its siblings; the words read as a person would say them; the next action on each slip is the obvious one.

## Words this layout needs

The layout holds no words of its own. One entry is needed in `src/data.ts` (shell owner, not the layout folder): the `layouts` entry (`ledger`, `Ledger`, the description in section 1). Everything else printed above exists in `ui` or the page data: titles, column heads, state words, `PAUSED`, `events waiting`, `You are here`, `Copy`, `See all`, `Open`, `Close`. Totals carry no word of their own: the double rule is the sign, and the label of a total is the tile or column label it sums. If a word in a wireframe above is not in the data when you build (for example a count label), leave the label out and print the number under the double rule alone; list it in your report.
