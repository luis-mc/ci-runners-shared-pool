# Blueprint: design sheet

Design: Fable 5.2 · Code: Sonnet 5.5 · Task LOOK79 · for `src/layouts/blueprint/`

## 1. Name, slug, one line

- **Name:** Blueprint. **Slug:** `blueprint`.
- **One line:** the pool is a set of engineering drawings; every screen is a numbered sheet with a drawing border, zone marks, numbered details, dimension lines for every quantity, and a title block in the corner that says where you are.
- **What the person feels:** precision and calm. Everything is measured, labelled and in its place; nothing is filled in that does not have to be. A problem is a revision mark on the drawing, impossible to miss because the rest is only line work.
- **Unmistakable at a glance because:** it is the only layout with no filled surfaces. Light line work on deep blue (dark) or blue ink on drafting paper (light), a faint grid over the whole window, quantities drawn as dimension lines with arrow heads, and the corner title block. Squint and it is a drawing, never a dashboard.
- **Range:** serious 9 of 10; vintage-technical 7 of 10. The costume is the drafting office; the usability is today's.
- **Not a copy:** it borrows the conventions of technical drawing (border, zones, title block, revisions, details, dimensions, hatching), which belong to nobody. No CAD product's chrome, icons, ribbons or colours are used.

How it differs from the nine layouts of round three (looked at in the running prototype at 390 and 1300 px): they are all black or near-black with filled cards or panes (Classic, Pool Map, Pulse plain; Bulletin ANSI bars and block letters; Mission Control a red banner and lamp panels; Phosphor amber inverse bars; Radar a scope; Neon rounded glowing cards; Gate Board gate columns). None has a blue ground, none draws meters as dimensions, none has a title block, none avoids fills.

### The four complaints, answered

| Complaint            | Answer                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flat or boxy         | Three line weights instead of equal boxes: 2 px sheet border and title block, 1 px detail heads, hairline dividers. A section is a head line, not a box. |
| Hard to scan         | The Revisions table (what needs you) is always first; a problem is the only thing on the sheet with a tint and a triangle mark.                          |
| Too dense, too empty | A 12-column drawing grid on a fixed measure; the title block and legend use the corner that sits empty today.                                            |
| Not premium          | One ground, one ink, one accent; architect's lettering (uppercase, tracked) for labels; exact alignment to an 8 px grid that is visible.                 |

## 2. The frame

Parts, from the outside in:

1. **Drafting table:** the window background, `--t-bg-0`, with the grid paper (see section 7) over all of it.
2. **Sheet:** the content area, also `--t-bg-0` (no fill change), inside a **drawing border**: one 2 px line of `--t-border`. Inside the border everything aligns to an 8 px grid.
3. **Zone marks** (1300 px and wider only): along the top edge the numbers `1` to `8`, along the left edge the letters `A` to `F`, each in a 16 px margin strip between the window edge and the border, separated by short ticks. They are decoration (`aria-hidden`), fixed to the window, in `--t-text-3`.
4. **Header strip** (top, inside the border, one line, 48 px): product name (`nav.header.product`, on a phone `ui.product`); pool status with its glyph (`nav.header.status`); live state (`nav.header.live`); the Needs you count as a revision triangle (`△ 2` and the words `ui.shell.needsYou`), a link to the Revisions detail of Overview; at the right the user (`nav.header.login`, `nav.header.role`).
5. **Sheet index** (the area menu): the seven areas as a row of tabs hanging from the header's bottom line, each `NN LABEL` where `NN` is `01` to `07` (numbers are decoration; the label is the data's). The current area: its bottom line is removed so it opens onto the sheet, and it carries `aria-current="page"`, weight 700 and `--t-accent`. An inert item: dashed outline, `--t-text-3`, `aria-disabled="true"`.
6. **Detail row** (the sub-pages): one line under the index, items separated by `/`, current one underlined 2 px `--t-accent` and `aria-current`. `aria-label` is `nav.subLabel`. Each item with a `cli` shows it as its `title` attribute only.
7. **Breadcrumb:** `nav.trail` when not empty, as a leader line above the sheet title: `Machines ── build-linux-02`.
8. **Sheet title:** page title in 28 px uppercase, the lead sentence under it in `--t-text-2`, and, when the page has a `cli`, the command in a dashed chip at the right of the title: `❯ crsp job list` (`ui.shell.cli` as its label for assistive tech).
9. **Title block** (bottom right corner, attached to the drawing border, 2 px lines): a small table of five cells, labels in 11 px uppercase `--t-text-3`, values in 13 px:

   | Cell                 | Label (existing word) | Value                                                            |
   | -------------------- | --------------------- | ---------------------------------------------------------------- |
   | wide, top            | none                  | `nav.header.product`                                             |
   | wide                 | `ui.shell.youAreHere` | `nav.place.words`                                                |
   | left                 | `ui.asOfLabel`        | the data time (`2026-11-29 14:32`)                               |
   | right                | `ui.shell.realPage`   | `nav.place.realPath`                                             |
   | bottom, split in two | none                  | sheet number `№ 04 / 11` (screen index of count); mode glyph `◐` |

   It is information only (no control inside), `role="contentinfo"`. It does not scroll with the page from 1024 px up (fixed to the border corner); content gets a bottom padding equal to its height so nothing hides under it.

10. **Command line** (bottom left, on the border's bottom line, from 1024 px): `crsp ❯ ▌` with the placeholder `ui.shell.commandsSearch`; focus with `/` or `Ctrl+K`; it is the palette (`nav.commands`): the list opens upward as a panel with a 2 px border; each entry shows its label, its hint word at the right, inert entries dashed.
11. **Legend** (the key hints): to the right of the command line, on the same bottom line, each `nav.keys` item as a key in a 1 px square followed by its label: `[/] search  [Enter] open  [?] keys  [j / k] Move`. Titled by `ui.shell.keys` for assistive tech.
12. **Status line:** there is no separate one; the header strip is it. One fact is never in both.

The shell's review bar floats at the bottom centre. The bottom line (command line, legend, title block) leaves the centre 420 px free from 1024 px up; under 1024 px the page gets 64 px bottom padding.

### Frame by width

| Width   | Border and zones                  | Header                                       | Menu                                                                  | Title block                                                   | Command line and legend                                            | Columns |
| ------- | --------------------------------- | -------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------ | ------- |
| 360/393 | 1 px border, 8 px inset, no zones | two lines: product + user; status + live + △ | one `Menu` button (`ui.shell.menuHere`: current area) opening a sheet | one row under the header: place words left, `№ 04 / 11` right | a 44 px `❯` button beside Menu opens the palette; legend in `?`    | 1       |
| 768     | 2 px border, 12 px inset          | one line                                     | index row and detail row, both wrap, 44 px targets                    | full-width strip, last element of the page (not fixed)        | command line full width above the strip; legend under it           | 2       |
| 1024    | 2 px, 16 px inset                 | one line                                     | index row, detail row                                                 | fixed bottom right, 320 px wide                               | fixed bottom left, 360 px; legend shows keys only, labels on focus | 8 grid  |
| 1300    | 2 px, zones on, 24 px inset       | one line                                     | as above                                                              | fixed, 360 px                                                 | 420 px, full legend                                                | 12 grid |
| 1920    | sheet max 1760 px, centred        | one line                                     | as above                                                              | fixed to the sheet's corner, 400 px                           | as 1300                                                            | 12 grid |

Beyond 1760 px the table shows on both sides: grid paper only, zone marks stay on the sheet.

### Wireframe, desktop (1300)

```
   1          2          3          4          5          6          7          8
 ╔══════════════════════════════════════════════════════════════════════════════════╗
A║ CI RUNNERS SHARED POOL   ✓ 4 of 5 machines online  ● live updates  △ 2 Needs you   demo-admin admin ║
 ║┌───────────┐┌────────┐┌───────┐┌─────────┐┌────────────┐┌───────────┐┌───────┐    ║
 ║│01 OVERVIEW││02 SETUP││03 POOL││04 DOCTOR││05 ANALYTICS││06 SETTINGS││07 HELP│    ║
B║┘           └┴────────┴┴───────┴┴─ ─ ─ ─ ─┴┴────────────┴┴───────────┴┴───────┴────║
 ║  Overview / Live / Queue Analysis / Jobs / Machines          (detail row, Pool)  ║
 ║                                                                                  ║
C║  POOL                                                   ┌ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┐    ║
 ║  What runs, what waits and why. Nothing to configure…     ❯ crsp job list        ║
 ║                                                         └ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┘    ║
D║  ①── DETAIL TITLE ──────────────────────────────────── 7     ②── DETAIL ───── 3  ║
 ║     content on the 12-column grid                             rail (4 columns)   ║
E║                                                                                  ║
 ║                                                       ╔══════════════════════════╣
 ║                                                       ║ CI RUNNERS SHARED POOL   ║
F║                                                       ║ YOU ARE HERE  Pool > Jobs║
 ║                                                       ║ DATA AS OF    │ REAL PAGE║
 ║ crsp ❯ ▌ Search areas…   [/] search [Enter] open      ║ 2026-11-29… │ /pool/jobs ║
 ╚═══════════════════════════════(review bar)════════════╩══════════════╧ № 05/11 ◐ ╝
```

### Wireframe, phone (360)

```
┌──────────────────────────────────┐
│ crsp                  demo-admin │
│ ✓ 4 of 5 online ● live   △ 2     │
├──────────────────────────────────┤
│ [ Menu: Pool            ▾ ][ ❯ ] │  44 px
├──────────────────────────────────┤
│ Pool > Jobs              № 05/11 │  title block, one row
├──────────────────────────────────┤
│ POOL                             │
│ What runs, what waits and why.   │
│ ❯ crsp job list                  │
│                                  │
│ ①── DETAIL TITLE ───────────── 7 │
│   stacked content                │
│ ②── DETAIL TITLE ───────────── 3 │
│                                  │
│        (64 px for review bar)    │
└──────────────────────────────────┘
```

The Menu sheet (phone): full width, 2 px border, the seven areas as rows of 48 px with their numbers; the current area is open and lists its sub-pages indented with a `└─` elbow; close button `ui.shell.menuClose`; focus is trapped and returns to the Menu button.

### The detail (the one section pattern)

Every section of every screen is a **detail**:

```
①── QUEUE PLAN ─────────────────────────────── 7   ❯ crsp job list --state queued
   body
```

- A circled number (`①` to `⑨`, then `⑩`…; order on the sheet), a 1 px leader line, the title in uppercase 14 px 700, the leader continuing to the count (if any) at the right. The `cli` of the section, when present, sits after the count in `--t-text-3`. The title is a real heading (`h2`; `h3` inside the machine page's groups).
- No box. The body starts 12 px under the head and is indented 24 px (in line with the title text) from 768 px up, 0 on a phone.
- A detail whose worst content is a problem or needs you gets the state glyph and word after its title (`△ Needs you`) and its number circle is drawn in the state colour. Nothing else changes: colour is never alone.
- Between details: 32 px (24 px on a phone). No divider line; the head line is the divider.

## 3. Every screen

Words: every visible word comes from `data` and `ui`. This sheet names the source where it matters. Uppercase is CSS only.

Sample values in the wireframes (names, numbers, sentences) only show the shape; the data decides what is written. A word in a wireframe that the data does not hold is never to be typed into the layout.

### 3.1 overview (Overview `/`, kind overview)

Leads with what needs the person. Order:

1. **Revisions** (title: `ui.sections.needsYou`, count): the needs-you items and the doctor findings as one revision table, the worst first: columns mark (`△1`, `△2`…), severity glyph and word, the sentence, the action button (`Open`). Problem rows carry the problem tint. On Overview this is one list; the doctor findings are not repeated elsewhere on the sheet.
2. **Dimension strip:** the four count tiles and the two savings tiles in one row of six callouts. A callout is a label in small uppercase, the number in 28 px, and under it a dimension line the width of the cell; the tile's link is the whole callout. No box.
3. **Where the jobs are:** the Step board, scope `overview`, full width of the main column, `bare` off (its own title is the detail head: restyle the frame so the head matches the detail pattern).
4. **Machines** (`overview.machines`): one **elevation** per machine, in a grid (see below). This is the only place machines appear on this sheet.
5. **Best next change:** drawn as a general note: the number in a hexagon-like `⬡` mark, the line, the saving, the link.
6. **Next to start:** three rows: glyph, job, status word, when; link to Queue Analysis.
7. **Routing labels:** labels as dashed chips; link.
8. **Jobs over time** (`overview.timeline`): the schedule: one row per slot of each machine plus the waiting row, spans as outlined bars with hatch by state (section 7), the now line as a dash-dot centre line with the time on it; the existing scroll buttons and "Show as table".

Desktop: main 8 columns (1, 2, 3, 8) and a rail of 4 columns (5, 6, 7), with Machines (4) full width between the board and the schedule. At 1920: Revisions 8 columns beside rail; elevations five across.

**Machine elevation** (Overview only):

```
build-linux-02   6 CPU / 20 GiB          ✕ over its load budget
CPU    |◄━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┿━━━━━►|   91%     ┆ = budget 75%
Memory |◄━━━━━━━━━━━━━━━━━━━━━━━━━►──────┆──────|   18.2 of 20 GiB
Slots  [▨][▨][▨][▨][ ][ ]                          4 of 6
lint, migrations, dbt test, python 3.14            Open in Pool > Machines →
```

- A meter is a **dimension line**: end ticks, a thick part for the value ending in an arrow head, a thin part for the rest, the budget mark as a vertical dash-dot tick with its percent in `--t-text-3`. The number is always written at the right. Over budget: the thick part is `--t-problem` and the word says so.
- Slots are square cells, 16 px (24 px on a phone): hatched = held, empty = free, dashed outline = machine offline. Decoration only; the words `4 of 6` carry it.
- An offline machine: the whole elevation in dashed line work (hidden-line convention), `○ Offline` written.

```
DESKTOP 1300
OVERVIEW / lead
①── NEEDS YOU ────────────────────────────────────── 6      ⑤── BEST NEXT CHANGE ── 5
 △1 ✕ Problem   build-linux-02 is over its load…  [Stop new jobs]   ⬡ Jobs wait a median of 4 min…
 △2 ◷ Needs you build-linux-03 is offline since…  [Open]              Saves about 190 min a week
 △3 ◷ Needs you octo/infra waits for a runner…    [Open]              Open it in Analytics →
 △4 ● Note      The Rust build cache of…          [Wipe]           ⑥── NEXT TO START ────── 3
 RUNNING   STARTING  QUEUED   NO RUNNER FITS  MIN SAVED  MONEY       ▶ e2e (chromium) starting 14:33
 8         1         11       5               1 384      $11.07      ◷ integration   waits   14:36
 |◄─────►| |◄─────►| |◄────►| |◄──────────►|  |◄──────►| |◄────►|  ⑦── ROUTING LABELS ───── 6
②── WHERE THE JOBS ARE ─────────────────────── [Board|Tree|Table]   ┆pool-main┆ ┆linux┆ ┆pool-infra┆
 (Step board, overview scope: lanes × six step columns)
③── MACHINES ──────────────────────────────────────────────────────────────────────── 5
 [elevation]        [elevation]        [elevation]        [elevation]
④── JOBS OVER TIME ───────────────────────────────────────────── [◄] [►] [Show as table]
 build-linux-01 #1 ▕▨▨▨▨▨▨▏  ▕▨▨▨┆
 waiting           ▕╌╌╌╌╌╌╌╌▏   ┆ 14:32
```

```
PHONE 360
OVERVIEW / lead
①── NEEDS YOU ──────────────── 6
 △1 ✕ Problem
 build-linux-02 is over its load budget…
 [ Stop new jobs ]                     44 px, full width
 △2 ◷ Needs you …
 RUNNING  STARTING      2 × 3 callouts
 8        1
 QUEUED   NO RUNNER FITS
 11       5
 MIN SAVED  MONEY SAVED
 1 384      $11.07
②── WHERE THE JOBS ARE ─────────
 (Step board, phone form of the part)
③── MACHINES ───────────────── 5
 one elevation per row, slots 24 px
⑤ ⑥ ⑦ stacked, then ④ schedule (table form by default under 600 px)
```

### 3.2 machines (Setup > Machines, kind setup)

A schedule of parts: ONE list, nothing live. Order: search box and state chips on one line; the count text; the list; the primary action.

- Columns as the data gives them (`machinesList.columns`): Machine, System, Pool (two small dimension lines, CPU over memory, each with its numbers at the right, and the words `row.pool` under them), Load budget, State (glyph and word), and the action `Change the pool size` as a text button at the row's end.
- Each row starts with an item mark `(1)`, `(2)`… (decoration) like a parts list; that column has no head word. Row height 56 px; hairline `--t-divider` between rows; header row in small uppercase with a 1 px `--t-border` line under it.
- State chips are filter toggles (`aria-pressed`), dashed outline at rest, solid 1 px and `--t-bg-2` fill when on (the only fill allowed for a control state).
- The primary `Add a machine` sits at the top right of the detail head from 768 px (solid `--t-accent` fill, `--t-on-accent` text: the one filled thing on the sheet), and as a full-width 48 px button after the list on a phone.
- No job, queue, slot use or load-now appears here (rule 1). No machine cards (rule 2).

```
DESKTOP
SETUP / lead                                              ❯ crsp machine list
①── MACHINES ────────────────────────────────────────── 5          [ Add a machine ]
 [/ Search machines      ]  ┆Online 3┆ ┆Finishing jobs 0┆ ┆Not taking jobs 2┆   5 machines
 #    MACHINE         SYSTEM          POOL                         LOAD BUDGET     STATE
 (1)  build-linux-01  Linux amd64     CPU |◄━━━━━►───| 5 of 8      CPU 60% Mem 85% ✓ Online           Change the pool size
                                      Mem |◄━━━━━━►──| 14 of 24 GiB
 (2)  build-linux-02  Linux amd64     …                            …               ✕ over budget      Change the pool size
 (5)  build-linux-03  Linux amd64     ┆ ╌ ╌ ╌ ╌ ╌ ╌┆ not set       …               ○ Offline          Change the pool size
```

```
PHONE
①── MACHINES ───────────────── 5
[/ Search machines             ]
┆Online 3┆ ┆Finishing 0┆ ┆Not taking 2┆     wraps
(1) build-linux-01        ✓ Online
    Linux amd64
    CPU |◄━━━━━►───| 5 of 8
    Mem |◄━━━━━━►──| 14 of 24 GiB
    LOAD BUDGET  CPU 60% · Memory 85%
    [ Change the pool size ]           44 px
────────────────────────────────
(2) build-linux-02   ✕ over budget
…
[ Add a machine ]                      48 px, accent
```

On a phone the table restacks: each row becomes a block with the column name written before Load budget only (the others are self-evident with their glyphs and units).

### 3.3 machine (Setup > Machines > one machine, kind setup)

The longest page of the console; here it is a drawing set with an index.

- **Sheet index rail** (1024 px up, left, 3 columns, sticky under the detail row): the nine sections as a numbered list `① Facts … ⑨ Remove crsp`, the one in view marked `aria-current="true"` and `▸`. Choosing one scrolls to it. On 768 px the rail is a wrapped row of nine chips above the content; on a phone it is one `<details>` at the top whose summary is the current section's number and title.
- **Sections** in the data's order, each a detail: Facts, Uptime, Service, When it works, Backends, Budget and slots, Disk, Pool size, Remove crsp. Blocks render by kind:
  - `facts`: a two-column list with leader dots between label and value (`Agent ........ 1.8.2`); two such lists side by side from 1300 px.
  - `text`: a paragraph, max 72 characters wide; muted uses `--t-text-2`.
  - `tiles`: callouts as on Overview.
  - `table`: small-print table; more than 10 rows shows 10 and folds the rest in a `<details>` whose summary is `+40` (number only) with the caption as its accessible name.
  - `choice`: radio rows, 44 px, a square `[ ]` / `[■]` mark; help under the label.
  - `field`: label above, input with a 1 px border and the unit after it; for Pool size the field is followed by a dimension line that redraws as the value changes (CPU of the machine's cores, memory of its GiB), with the budget tick.
  - `switch`: `[ on │ off ]` two-cell toggle, the chosen cell filled `--t-bg-2` with a 2 px `--t-accent` underline, plus its text.
  - `check`: `[x]` square, label, help.
  - `button`: outline button; `danger` uses `--t-problem` line and text, and sits alone at the right of its section.
- **Remove crsp** is drawn inside a dashed `--t-problem` outline (a revision cloud): the one boxed section, because it destroys.
- **Save bar** (`machinePage.saveBar`): appears when a value differs; sticks to the bottom of the content column above the bottom line, 2 px top border; `unsaved` text left, `Cancel` outline and `Save` accent at the right. While saving, Save is disabled and shows the busy word from `ui.busy`.
- The header of the page shows the machine name as the sheet title, `machinePage.hint` as the lead, and the stop action (`machinePage.stop`) as an outline button at the right.
- Nothing live: no jobs, no slot use now (rule 1).

```
DESKTOP 1300
Machines ── build-linux-02
BUILD-LINUX-02                                                   [ machinePage.stop ]
hint sentence
┌──────────────┐  ①── FACTS ─────────────────────────────────────────────
│▸① Facts      │   System ........ Linux amd64      Agent ........ 1.8.2
│ ② Uptime     │   CPU ........... 6 cores          Last seen .... 14:31
│ ③ Service    │  ②── UPTIME ────────────────────────────────────── 50
│ ④ When it…   │   small-print table, 10 rows                    ▸ +40
│ ⑤ Backends   │  ③── SERVICE ──────────────────────────────────────────
│ ⑥ Budget…    │  …
│ ⑦ Disk       │  ⑧── POOL SIZE ────────────────────────────────────────
│ ⑧ Pool size  │   CPUS   [ 5  ] of 6    |◄━━━━━━━━━━━━━━━━━━►───┆──|
│ ⑨ Remove crsp│   MEMORY [ 14 ] GiB of 20 |◄━━━━━━━━━━━━►──────┆───|
└──────────────┘  ┌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ┐
                   ⑨── REMOVE CRSP                     [ Remove crsp ]
                  └ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ┘
                  ══ You have unsaved changes ═════════ [ Cancel ] [ Save ] ══
```

```
PHONE
Machines ── build-linux-02
BUILD-LINUX-02
hint
[ machinePage.stop ]
▸ ① Facts  (index, folds open to the nine)
①── FACTS ──────────────────────
 System
   Linux amd64            (label over value under 480 px)
②── UPTIME ────────────────── 50
 10 rows restacked · ▸ +40
…
⑧── POOL SIZE ──────────────────
 CPUS  [ 5 ] of 6
 |◄━━━━━━━━━━━━━━►──┆──|
══ unsaved ═ [Cancel] [Save] ══   sticky above the review bar
```

### 3.4 pool (Pool > Overview, kind pool)

The live sheet. Order:

1. **Dimension strip:** the four count tiles (`pool.tiles`) as callouts.
2. **The pool** (title `ui.sections.pool`; one detail, one switch with two choices: `ui.steps.title` and `ui.graph.title`; the choice is remembered): the **Step board** scope `overview`, or the **Pool tree**. Both inside `<PartsLive>` on one clock. The detail head carries the part's Pause control at its right; while paused the head shows the lasting mark the part gives. Full width of the sheet: this is the main drawing. The part's own side pane is used as is (a sheet under 1100 px).
3. **Machines, live** (`pool.machines`): table: machine, state, slots as cells with the words, now; the `why` sentence under the name of a machine that takes no job.
4. **Queue plan:** table (#, Job, Why it waits, Start, Machine and runner). A row with `needsYou` carries `△` and the words in the Why cell and the waiting tint across the row. Job cell links to the run board (`href('run')` with the run).
5. **Running:** table or its empty sentence.
6. **Routing labels in use:** table; a label no runner carries shows `⊘` and its words in `--t-problem`.

Desktop: 2 full width; then 3 (5 columns) beside 4 (7 columns); then 5 (7 columns) beside 6 (5 columns). Tablet: all stacked, tables keep columns. Phone: tables restack to two-line rows.

Rule 2 note for the coder: the board shows where each job stands; the Queue plan table shows the order, the forecast and the planned place. They share job names and nothing else; do not add counts or machine cards below the board.

```
DESKTOP
POOL / lead                                                    ❯ crsp job list
 RUNNING 8    STARTING 1    QUEUED 11    NO RUNNER FITS 5      (callouts)
①── THE POOL ────── [ Where the jobs are | The pool as a map ] ───── [❚❚ Pause]
 Queued │ Finding a runner │ Waiting for room │ Starting │ Running │ Finished
 (Step board overview scope, or the Pool tree with its side pane)
②── MACHINES ───────────────────── 5     ③── QUEUE PLAN ───────────────────────── 11
 build-linux-01 ✓ Online [▨][▨][▨][ ]     #  JOB            WHY IT WAITS        START  MACHINE AND RUNNER
 build-linux-02 ✕ over budget [▨][▨]      1  e2e (chromium) waits for a slot    14:33  build-linux-01 #2
   Its load is 91%, its budget is 75%     4  terraform plan △ Needs you: no ru… —      none yet
④── RUNNING ────────────────────── 8     ⑤── ROUTING LABELS IN USE ────────────── 6
 typecheck  build-linux-01  ▶ 2 min 41 s   pool-infra  ⊘ 5 jobs  0 runners
```

```
PHONE
POOL / lead
 2 × 2 callouts
①── THE POOL ────────────
 [ Where the jobs are ][ map ]  48 px segmented
 [❚❚ Pause]
 (part in its phone form: stacked steps or stacked trees, route as chips)
②── MACHINES ───────────────── 5
 build-linux-02
 ✕ over budget · 4 of 6
 Its load is 91%…
③── QUEUE PLAN ────────────── 11
 1 e2e (chromium)         14:33
   waits for a slot · build-linux-01 #2
 4 terraform plan             —
   △ Needs you: no runner with labels
④ ⑤ stacked the same way
```

### 3.5 jobs (Pool > Jobs, kind pool)

A long list; the map hands over to the table. Order: state chips (All, Queue, Running, Done, Runs) with their `cli` as `title`; one line with the view switch, the search box and the Filters toggle (the fields open under the line as a row of selects, `filters.summary` shown as dashed chips when closed); count text; the table; footer text and Export.

- Columns: Job (name, and under it repository and `#run` in `--t-text-2`, linking to the run board), Status (glyph and word), Machine, Start, Why (a `?` text button `jobsList.why` that opens the sentence inline under the row, `aria-expanded`).
- Rows 44 px; hairlines; item numbers are not used here (30 rows: noise). Running rows show `▶` and their time ticking; nothing else moves.
- 1920 px: the table keeps a measure of 1200 px and the filters sit as a fixed rail at its right instead of folding.

```
DESKTOP
POOL / lead                                                           ❯ crsp job list
①── JOBS ──────────────────────────────────────────────────────────────────── 30
 ┆All 30┆ ┆Queue 11┆ ┆Running 8┆ ┆Done 11┆ ┆Runs 9┆
 View [ Jobs | Runs ]   [/ Search jobs            ]   [ Filters ▾ ] ┆octo/app┆ ┆today┆
 JOB                          STATUS         MACHINE          START   WHY
 typecheck                    ▶ Running      build-linux-01   14:29
   octo/app #4118
 terraform plan               ◷ Queued       —                —       [?]
   octo/infra #4121             └ no runner carries the label pool-infra
 lint                         ✓ Succeeded    build-linux-02   14:02
 30 jobs · footer text                                              [ Export ]
```

```
PHONE
①── JOBS ───────────────────── 30
 chips wrap, 44 px
 [ Jobs | Runs ]
 [/ Search jobs              ]
 [ Filters ▾ ]
 typecheck            ▶ Running
 octo/app #4118 · build-linux-01 · 14:29
 ───────────────────────────────
 terraform plan        ◷ Queued
 octo/infra #4121              [?]
```

### 3.6 repositories (Setup > Pool setup, kind setup)

Order: four tiles (Machines, Runners, GitHub App, Repositories) as callouts; the note (`repoSetup.note`) as a general note with its action; the repository groups; GitHub App facts; Switch to crsp runners.

- Groups in data order: `needs-you` first (when it has rows) with the waiting tint on its head and `△`; then `using`; then `not-using`. Each is a detail with its count and its header button at the right. Rows are tick lines: `[ ] octo/app   aside text`; a locked row shows `locked` text in `--t-text-3` and its box dashed and disabled.
- Desktop: `using` and `not-using` side by side (7 and 5 columns); `needs-you` full width above them.
- **Action bar** (`repoSetup.actionBar`): sticky to the bottom of the content like the machine save bar: the selected count left; `Add a repository` outline; the primary (Turn on / Turn off) accent; when locked, the `locked` sentence replaces the buttons.
- GitHub App: leader-dot facts. Switch pane: text and one outline button.
- No job counts, no queue (rule 1).

```
DESKTOP
SETUP / lead                                                   ❯ crsp repo list
 MACHINES 5     RUNNERS 14     GITHUB APP ✓ Connected     REPOSITORIES 8
 ⬡ note text ………………………………………………………………………………………… [ action ]
①── NEEDS YOU △ ─────────────────────────────────────────────────────── 1
 [ ] octo/infra      runs-on asks for pool-infra; no runner carries it
②── USING THE POOL ───────── 7 [Turn off]   ③── NOT USING THE POOL ── 1 [Turn on]
 [ ] octo/app                                 [ ] octo/site   Off · hosted
 [x] octo/api
④── GITHUB APP ─────────────────────────    ⑤── SWITCH TO CRSP RUNNERS ───────
 App ............ crsp-pool                   text                [ button ]
 ══ 1 selected ══════════════════ [ Add a repository ] [ Turn off ] ══
```

```
PHONE
 2 × 2 callouts · note
①── NEEDS YOU △ ────────────── 1
 [ ] octo/infra                     48 px rows, box 24 px
     runs-on asks for pool-infra…
②── USING THE POOL ─────────── 7
 [ Turn off ]
 [ ] octo/app …
③ ④ ⑤ stacked
══ 1 selected ══ [Add] [Turn off]
```

### 3.7 suggestions (Analytics > Suggestions, kind analytics)

Change orders. Order: the view switch (Do next, Tests, Guardrails); repository chips; the ranked list; the primary `Review the first change`.

- Each row: rank in a mark `⬡1`; the change title (14 px 700) with the fix label and sentence under it; `Sure?` word with a glyph (`● sure`, `◐ likely`, `○ a guess`); `Saves a week` as the words plus a dimension line whose length is `minutes` against the largest in the list (the only sheet where a dimension compares rows); Who decides.
- The first row is the lead: 16 px title, and the primary button sits at its right end (and repeats nowhere else).
- Empty: the `empty` sentence in a dashed outline, centred in the main column, with a faint `⬡`.
- Wide screens: list in 8 columns; the right 4 columns stay drawing ground except for a general note that restates nothing. Do not invent a filler panel: leave the paper.

```
DESKTOP
ANALYTICS / lead
 [ Do next | Tests | Guardrails ]     ┆All┆ ┆octo/app┆ ┆octo/api┆ ┆octo/data┆
①── SUGGESTIONS, BEST FIRST ───────────────────────────────────────────── 5
 #   CHANGE                                    SURE?     SAVES A WEEK              WHO DECIDES
 ⬡1  Jobs wait a median of 4 min for a slot…   ● sure    190 min |◄━━━━━━━━━━━━►|  you   [ Review the first change ]
       The fix: Add 1 job slot to build-linux-01…
 ⬡2  The Rust build cache of build-linux-02…   ◐ likely   60 min |◄━━━►────────|  you
```

```
PHONE
 [ Do next | Tests | Guardrails ]
 chips wrap
①── SUGGESTIONS ─────────────── 5
 ⬡1 Jobs wait a median of 4 min…
    The fix: Add 1 job slot…
    ● sure · you
    190 min |◄━━━━━━━━━━━━━►|
 [ Review the first change ]  48 px
 ⬡2 …
```

### 3.8 add-machine (Setup > Machines > Add a machine, kind setup)

A wizard is an assembly sequence. Own page: breadcrumb, title, a link back. The frame's index and detail rows stay, quiet.

- **Step line** (from `wizard.steps`): `①━━②━━③╌╌④╌╌⑤` with the names under the numbers. Done steps: solid line, `✓` in the circle, a link back to the step. Current: 2 px `--t-accent` circle, name 700, `aria-current="step"`. Later steps: dashed line, `--t-text-3`, not focusable, `aria-disabled="true"` (they cannot be pressed). On a phone: the line shows numbers only and the current step's name is written under it (`3 / 5 Review`).
- **Body** under it, 8 columns wide on desktop, with the step's `line` as its lead. The right 4 columns show the **join detail**: the three progress steps (`state.progress`) as a vertical sequence with their status glyphs. No pool map, no jobs (rule 1).
- **Action row** at the bottom of the body: the primary at the right (accent), Stop (outline, `--t-problem` text) at its left when `state.stop` is present.

States (all four of `wizardState`; the data has no others):

| State       | Step line                      | Body                                                                                                                                 | Progress             | Actions                                                                                         |
| ----------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------- |
| `first-run` | ① current, ②–⑤ later           | `state.line`; the three systems as large radio rows (56 px), none chosen                                                             | three `○` later      | primary `Next`, disabled until a system is chosen (says so through `aria-disabled` and its dim) |
| `running`   | ①②③ done, ④ current, ⑤ later   | `state.line`; the join command in a dashed command box with a Copy button; `codeLine` under it                                       | `✓`, `▶` active, `○` | primary shows `state.primary`, disabled with the busy caret after it; `Stop` enabled            |
| `done`      | all done, ⑤ current with `✓`   | `state.line` as the result in 16 px 700 with `✓` and the ok tint behind the line; survives reload (the state comes from the address) | three `✓`            | primary `Open Machines`; no Stop                                                                |
| `failed`    | ①②③ done, ④ current marked `✕` | `state.line` in the problem tint with `✕`; the ended code struck through                                                             | `✕`, `○`, `○`        | primary `Try again`; no Stop                                                                    |

```
DESKTOP, running
Machines ── Add a machine                                        ← Machines
ADD A MACHINE
 ①━━━━━━━━━②━━━━━━━━━━━③━━━━━━━━━④╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌╌⑤
 ✓ System  ✓ How to join ✓ Review  Joining the machine  Done
 Waiting for the agent. Run the command on the machine…      ①── JOINING THE MACHINE
 ┌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ┐            ✓ Waiting for the agent
   ❯ curl -fsSL …/join.sh | sh -s -- --code ……   [Copy]        │
 └ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ╌ ┘            ▶ Agent connected ▌
 The code works once and ends after 30 min.                    ┆
                          [ Stop ]  [ Joining the machine ▌ ]  ○ Machine ready
```

```
PHONE, first-run
← Machines
ADD A MACHINE
 ①━②╌③╌④╌⑤
 1 / 5 System
 No machine has joined yet. Choose a system to start.
 ( ) Linux                         56 px rows
 ( ) Windows
 ( ) macOS
 ○ Waiting for the agent
 ○ Agent connected
 ○ Machine ready
 [ Next ]                          48 px, disabled
```

The join command holds a one-time code from the data; render it from `wizard.joinCommand`, never write one in the layout.

### 3.9 run (Pool > Jobs > a run, kind pool)

- Breadcrumb `Jobs ── Run #4118`. The sheet title is the page title; the **board's status line** is the lead, set in 16 px, live (`aria-live="polite"`).
- One detail: the **Step board**, scope `run`, subject from `?run=`, full sheet width, six columns always visible from 1024 px (min column 150 px); the part's Board, Tree and Table switch stays in the detail head.
- Frame restyle only: the column heads get the detail lettering (uppercase 12 px) and a dimension line under each head whose label is the count in that step.
- Nothing else on the sheet. The title block, as always, says where you are.

```
DESKTOP
Jobs ── Run #4118
RUN
Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting
①── WHERE THE JOBS ARE ──────────────────────────────── [ Board | Tree | Table ]
 QUEUED    FINDING A RUNNER  WAITING FOR ROOM  STARTING   RUNNING      FINISHED
 |◄─ 0 ─►| |◄──── 1 ────►|   |◄──── 1 ────►|   |◄─ 0 ─►|  |◄── 2 ──►|  |◄── 3 ──►|
           ◷ deploy check    ◷ integration                ▶ unit       ✓ lint
             no runner with    waits for a slot…            running 2…   succeeded…
```

```
PHONE
Jobs ── Run #4118
RUN
Run 4118 on octo/api: 3 of 7 jobs finished…
①── WHERE THE JOBS ARE ─────────
 [ Board | Tree | Table ]
 (the part's phone form: steps stacked, empty steps one thin line)
```

### 3.10 runner (kind pool)

- Breadcrumb to the machine and the runner. Lead: the runner board's status line.
- Detail ①: **Step board**, scope `runner`, subject from `?runner=`.
- Detail ②: **Step board**, scope `machine`, for the runner's machine: one lane per runner; the lane of this runner is marked `▸` and 700. Each board has its own `id`; both inside one `<PartsLive>`. `headingLevel={2}` for both.
- Desktop: stacked, full width (lanes need the width). Phone: the same, each in the part's phone form.

```
DESKTOP
Machines ── build-linux-01 ── build-linux-01-r2
RUNNER
build-linux-01-r2: 1 running, 2 waiting, 5 finished
①── WHERE THE JOBS ARE · build-linux-01-r2 ────────────── [ Board | Tree | Table ]
 six step columns, this runner's jobs
②── WHERE THE JOBS ARE · build-linux-01 ───────────────────────────────────────
  r1 ────────────────────────────────────────────── (empty lane: one thin line)
 ▸r2  ◷ e2e …                        ▶ typecheck …          ✓ ✓ ✓
  r3                                 ▶ unit …
```

### 3.11 The machine scope of the Step board

The `machine` screen is a Setup screen and shows no board (rule 1). The machine-scope board lives on `runner` (above) and is reached from Pool > Overview's machine rows.

## 4. Settings > UX in this layout

Order as the brief: Layout, Theme, Graphs, Text size, Mode. Each a detail.

- **Layout cards:** a grid (2 across on a phone, 3 at 768, 4 at 1300, 6 at 1920) of **thumbnail sheets**: a 4:3 outline in 1 px `--t-border` holding the layout's small live preview drawn with the current theme variables, the name in 14 px 700 under it and the description in 12 px `--t-text-2`. The card is a radio (`role="radio"` in a `radiogroup`). The current one: 2 px `--t-accent` outline, and a stamp at the thumbnail's corner: `✓` and `ux.current`. Choosing switches at once and stays on this page.
- **This layout's own preview:** the thumbnail outline, a 2 px inner border, three short horizontal lines top left, one dimension line `|◄──►|` mid left, and a small 2 px rectangle in the bottom right corner (the title block). Lines only.
- **Theme swatches:** first `Blueprint (Default)`, then the twelve. Each is a **colour plate**: the name above, then two tiles side by side labelled `ux.sides.dark` and `ux.sides.light`. A tile shows that side's `bg-0` as ground, a line in `text`, a short bar in `accent`, and four small marks `✓ ◷ ✕ ●` in ok, waiting, problem, note. Each tile is a radio choosing theme and side; the current one has the 2 px accent outline and the stamp. Grid: 1 plate per row on a phone, 2 at 768, 3 at 1300, 4 at 1920.
- **Graphs:** two radio rows, each with a small sample bar drawn that way.
- **Text size:** a stepper: `[−] 100% [+]` with a dimension line under it from the smallest to the largest size, the arrow at the current percent; help text under.
- **Mode:** a three-cell segmented control `[ System | Dark | Light ]`, cells 44 px high.
- Graphs, Text size and Mode sit three across from 1024 px, stacked below.

```
DESKTOP
SETTINGS / lead
①── LAYOUT ───────────────────────────────────────────────────────────────────
 ┌────────┐ ┌────────┐ ┌────────┐ ╔════════╗
 │ preview│ │ preview│ │ preview│ ║ preview║✓ Current
 └────────┘ └────────┘ └────────┘ ╚════════╝
 Classic    Bulletin   Mission…   Blueprint
②── THEME ────────────────────────────────────────────────────────────────────
 Blueprint (Default)        Phosphor                 Tokyo Night
 ╔═ Dark ══╗┌─ Light ─┐     ┌─ Dark ──┐┌─ Light ─┐   …
 ║ ── ▬ ✓◷✕●║│ ── ▬ ✓◷✕●│   │ …
 ╚═════════╝└─────────┘
③── GRAPHS ──────────   ④── TEXT SIZE ─────────   ⑤── MODE ───────────────
 (•) Blocks ▮▮▮▯          [−] 100% [+]              [ System | Dark | Light ]
 ( ) Dots   ⣿⣿⣀           |◄━━━━►──────|
```

```
PHONE
①── LAYOUT ─────────────────────
 [preview] [preview]     2 across, card min height 120 px
 Classic   Bulletin
②── THEME ──────────────────────
 Blueprint (Default)
 [ Dark ✓ ] [ Light ]    tiles 56 px high
 Phosphor
 [ Dark ] [ Light ]
③ ④ ⑤ stacked, controls 44 px
```

## 5. Type

- **One face:** the system monospace stack the console uses: `ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace`. No second face: lettering on a drawing is one hand.
- **Scale** (rem, so Text size scales everything):

  | Step | Size | Weight | Line | Use                                                    |
  | ---- | ---- | ------ | ---- | ------------------------------------------------------ |
  | xs   | 11   | 600    | 16   | title block labels, zone marks, dimension numbers      |
  | s    | 12   | 400    | 16   | table heads, chips, legend, small print                |
  | m    | 14   | 400    | 20   | body, table cells, controls (phone body: 14)           |
  | l    | 16   | 600    | 24   | lead rows, status line of a board, result line         |
  | xl   | 20   | 700    | 24   | callout numbers on a phone, machine names in elevation |
  | 2xl  | 28   | 700    | 32   | sheet title, callout numbers on desktop                |

- **Letter case:** labels (detail titles, column heads, callout labels, title block labels, index tabs) are uppercase by CSS with 0.08 em tracking. **Never transformed:** machine, runner, repository, job, workflow and label names, commands, paths, sentences from the data (a label `Linux` is not `linux`). Sentences stay as written.
- Numbers: `font-variant-numeric: tabular-nums`. A number and its unit never break across lines.

## 6. Space and shape

- **Grid:** 8 px. Spacing scale 4, 8, 12, 16, 24, 32, 48. Everything lands on the visible grid lines; this is the craft of the layout.
- **Lines:** weights 2 px (drawing border, title block, save and action bars, current choice), 1 px (detail heads, control borders, table head line, dimension lines), hairline 1 px `--t-divider` (row lines). Styles: solid (present), dashed (hidden, offline, inert, later), dash-dot (centre and budget marks, the now line).
- **Corners:** 0 everywhere. **Shadows:** none. **Fills:** none, except: the primary button, a pressed chip or chosen segment (`--t-bg-2`), state tints behind a row, hatches, the open palette and the phone menu sheet (`--t-bg-1`, so text behind does not show through).
- **Box drawing:** real CSS borders for all frames (crisp at any zoom). Box-drawing characters only inside text: the detail leader `──`, breadcrumb leader, the wizard elbow and tree elbows `└─`. Dimension lines are drawn with CSS (a flex row: tick, thick bar, arrow head as a rotated square corner, thin bar, tick), not characters, so they scale with the value.
- **Density:** table rows 44 px (56 px where a row has two lines); desktop content gutter 24 px; rail gap 32 px.
- **Measure:** sheet max 1760 px; paragraphs max 72 characters; the Jobs table max 1200 px; forms max 640 px.
- **Tap targets:** 44 px minimum on phone and tablet; index tabs 44 px high under 1024 px, 36 px above.

## 7. Decoration and terminal feeling

Allowed, and how much:

- **Grid paper:** two layered `repeating-linear-gradient`s on the window: minor lines every 8 px at `color-mix(in srgb, var(--t-text) 5%, transparent)`, major lines every 80 px at 10%. Fixed to the window. Under `prefers-contrast: more` it is off.
- **Hatching** (the only texture): 45° `repeating-linear-gradient`, 1 px line every 5 px, in `color-mix(in srgb, <state colour> 70%, transparent)`: running = info hatch `////`; waiting = waiting colour, dashed outline and no hatch; reserved = cross-hatch (two gradients); done = ok, sparse hatch every 8 px; failed = problem cross-hatch; forecast = dotted outline. Used in slot cells and schedule spans only. Each use has its glyph and word beside it or in its accessible name.
- **Dimension lines** for every quantity that has a whole (meters, pool size, budget, minutes saved against the best, text size). Never for a bare count.
- **Revision triangles** `△n` for needs-you and problems; **general notes** `⬡`.
- **Zone marks, item numbers `(1)`, detail numbers `①`:** decoration, `aria-hidden`.
- **Prompt and caret:** `crsp ❯` and one block caret `▌` in the command line (1000 ms blink); the same caret after the busy word of a working button. Nowhere else.
- **Key hints:** the legend, always visible from 1024 px. Keys are 1 px squares.
- **CLI strings:** shown as dashed chips with `❯` on the sheet title and detail heads: they are the drawing's reference to the command that reads the same thing.
- **Not allowed:** glow, gradients as colour, scan lines, rounded corners, shadows, images, icon fonts, ANSI bars, any colour literal outside `theme.ts`. Every derived colour is `color-mix` or opacity of a `--t-*` variable.

## 8. Motion

| Event                                | What moves                                                                | Duration        | Reduced motion  |
| ------------------------------------ | ------------------------------------------------------------------------- | --------------- | --------------- |
| A live number changes                | the callout number swaps; its dimension line flashes to `--t-accent` once | 150 ms          | swap, no flash  |
| A meter value changes                | the thick part and arrow head of the dimension line slide to the value    | 150 ms ease-out | jump            |
| A job changes step                   | the Step board's own card move (the part)                                 | under 600 ms    | the part's swap |
| A new needs-you item                 | its `△` scales from 1.3 to 1 once; the header count swaps                 | 150 ms          | swap            |
| Wizard progress step turns done      | `▶` swaps to `✓`; the line segment to the next step turns solid           | 150 ms          | swap            |
| Command line focused, button busy    | block caret blink                                                         | 1000 ms steps   | caret steady    |
| Palette, phone menu, side sheet open | none: they appear                                                         | 0               | same            |

Nothing idles. A waiting job does not move. No line "draws itself in" on load.

## 9. States

| State            | Glyph            | Word (from the data)                           | Colour role                          | Line and fill treatment                                                     |
| ---------------- | ---------------- | ---------------------------------------------- | ------------------------------------ | --------------------------------------------------------------------------- |
| Running          | `▶`              | the job state word (`Running`)                 | `--t-info`                           | hatch in cells and spans                                                    |
| Starting         | `▸`              | `Starting`                                     | `--t-info`                           | solid outline, no hatch                                                     |
| Waiting          | `◷`              | the wait reason or `Queued`                    | `--t-waiting`                        | dashed outline                                                              |
| Needs you        | `△`              | `Needs you`                                    | `--t-waiting`, row tint `waiting-bg` | revision triangle with number                                               |
| Problem          | `✕`              | the data's word (`Problem`, `Failed`, `over…`) | `--t-problem`, row tint `problem-bg` | cross-hatch; 2 px left line on the row                                      |
| Done             | `✓`              | `Succeeded`, `Done`, `Online`                  | `--t-ok`                             | solid, sparse hatch                                                         |
| Note             | `●`              | `Note`                                         | `--t-note`, tint `note-bg`           | general note mark `⬡`                                                       |
| Offline          | `○`              | `Offline`                                      | `--t-text-3`                         | all line work of the item dashed                                            |
| Not taking jobs  | `⊘`              | the machine state word                         | `--t-waiting`                        | slots outlined dashed                                                       |
| Paused           | `❚❚`             | the part's paused mark                         | `--t-waiting`                        | the detail head line turns dashed while paused                              |
| Empty            | none             | the section's `empty` sentence                 | `--t-text-2`                         | sentence at the left under the head; an empty lane is one thin line         |
| Loading          | `▌`              | the busy word from `ui.busy`                   | `--t-text-2`                         | detail head with caret; body shows dashed row outlines (three)              |
| Error            | `✕`              | the error sentence the shell gives             | `--t-problem`                        | dashed problem outline around the detail body; `ui.actions.tryAgain` button |
| Disabled / inert | none             | its own label; `aria-disabled`                 | `--t-text-3`                         | dashed outline                                                              |
| Focus            | none             | none                                           | `--t-focus`                          | 2 px solid outline, 2 px offset, square; never removed                      |
| Current place    | `▸` or underline | `aria-current`                                 | `--t-accent`                         | 2 px line, weight 700                                                       |

Colour is never alone: every row above has a glyph and a word or an ARIA state.

## 10. Default theme: Blueprint (Default)

`src/layouts/blueprint/theme.ts`. Dark is a cyanotype (deep blue ground, pale lines); light is ink on drafting film. Contrast is WCAG relative luminance, text on its ground, computed for this sheet.

### Dark

| Variable         | Value     | On `bg-0`                            | On `bg-1` | On `bg-2` |
| ---------------- | --------- | ------------------------------------ | --------- | --------- |
| `--t-bg-0`       | `#0a2647` |                                      |           |           |
| `--t-bg-1`       | `#0f3158` |                                      |           |           |
| `--t-bg-2`       | `#1b4477` |                                      |           |           |
| `--t-text`       | `#eaf3ff` | 13.58                                | 11.72     | 8.77      |
| `--t-text-2`     | `#b9d0ec` | 9.63                                 | 8.31      | 6.21      |
| `--t-text-3`     | `#a3bddc` | 7.87                                 | 6.79      | 5.08      |
| `--t-border`     | `#7fa6d6` | 6.03                                 | 5.20      | 3.89      |
| `--t-divider`    | `#2c5489` | 1.98 (quiet line, not text)          |           |           |
| `--t-accent`     | `#8fe4ff` | 10.65                                | 9.19      | 6.87      |
| `--t-on-accent`  | `#06203d` | 11.48 on accent                      |           |           |
| `--t-ok`         | `#84f0b4` | 10.94                                | 9.44      | 7.06      |
| `--t-ok-bg`      | `#12404f` | ok on it 8.07; text on it 10.02      |           |           |
| `--t-waiting`    | `#ffd470` | 10.79                                | 9.31      | 6.96      |
| `--t-waiting-bg` | `#2c3d49` | waiting on it 7.97; text on it 10.03 |           |           |
| `--t-problem`    | `#ffa59b` | 8.04                                 | 6.94      | 5.19      |
| `--t-problem-bg` | `#33304f` | problem on it 6.63; text on it 11.19 |           |           |
| `--t-note`       | `#d2c9ff` | 9.80                                 | 8.46      | 6.33      |
| `--t-note-bg`    | `#253a6c` | note on it 7.12; text on it 9.87     |           |           |
| `--t-info`       | `#a9d4ff` | 9.81                                 | 8.46      | 6.33      |
| `--t-focus`      | `#ffd470` | 10.79                                |           |           |

### Light

| Variable         | Value     | On `bg-0`                            | On `bg-1` | On `bg-2` |
| ---------------- | --------- | ------------------------------------ | --------- | --------- |
| `--t-bg-0`       | `#eaf0f7` |                                      |           |           |
| `--t-bg-1`       | `#f8fafd` |                                      |           |           |
| `--t-bg-2`       | `#d5e2f1` |                                      |           |           |
| `--t-text`       | `#0b2a52` | 12.48                                | 13.69     | 10.89     |
| `--t-text-2`     | `#35527a` | 6.94                                 | 7.61      | 6.05      |
| `--t-text-3`     | `#48607f` | 5.62                                 | 6.17      | 4.91      |
| `--t-border`     | `#5577a3` | 4.02                                 | 4.41      | 3.51      |
| `--t-divider`    | `#c0d0e2` | 1.37 (quiet line, not text)          |           |           |
| `--t-accent`     | `#0b4a9e` | 7.36                                 | 8.07      | 6.42      |
| `--t-on-accent`  | `#ffffff` | 8.44 on accent                       |           |           |
| `--t-ok`         | `#0c633a` | 6.40                                 | 7.02      | 5.58      |
| `--t-ok-bg`      | `#d9ebe4` | ok on it 5.92; text on it 11.55      |           |           |
| `--t-waiting`    | `#7a4a00` | 6.52                                 | 7.15      | 5.69      |
| `--t-waiting-bg` | `#efe7d6` | waiting on it 6.08; text on it 11.64 |           |           |
| `--t-problem`    | `#a8231c` | 6.26                                 | 6.87      | 5.47      |
| `--t-problem-bg` | `#f3dede` | problem on it 5.58; text on it 11.12 |           |           |
| `--t-note`       | `#553aa8` | 7.16                                 | 7.85      | 6.25      |
| `--t-note-bg`    | `#e3e0f4` | note on it 6.35; text on it 11.06    |           |           |
| `--t-info`       | `#0a5a85` | 6.51                                 | 7.14      | 5.68      |
| `--t-focus`      | `#0b4a9e` | 7.36                                 |           |           |

Rules that keep every theme at 4.5 to 1:

- Text is only ever set on `bg-0`, `bg-1`, `bg-2` or a state tint. Text on a tint uses `--t-text`; only the glyph and state word use the state colour.
- `--t-text-3` is never set on `bg-2` at sizes under 14 px in other themes (in this default it passes: 5.08 dark, 4.91 light).
- Control borders use `--t-border` (3 to 1 or better on every ground above). `--t-divider` is for row hairlines only, never the only edge of a control.
- Derived: grid paper `color-mix(in srgb, var(--t-text) 5% / 10%, transparent)`; hatches `color-mix(in srgb, var(--t-<state>) 70%, transparent)`; dashed inert lines `--t-text-3`. No other colour exists in the layout.

## 11. What the coding agent must check by eye

1. Squint test at 1300 px dark: it reads as a drawing (border, title block, line work), with no filled card anywhere but the primary button and tints of problem rows.
2. Everything sits on the 8 px grid: detail heads, table rows and the title block line up with the grid paper lines. A 1 px misalignment shows against the grid; fix it.
3. The title block never covers content: scroll every screen to its end at 1024, 1300 and 1920 px; the last row is fully readable above it. The review bar covers neither the command line nor the title block.
4. Dimension lines: the arrow head ends exactly at the value; the budget tick sits at the budget percent; over budget is plainly past the tick; the number at the right matches the data.
5. Phone (360 and 393): no sideways scroll on any of the eleven screens and four wizard states; header two lines at most; every control 44 px; the Menu sheet lists all seven areas and the sub-pages of the current one, inert ones dashed.
6. Tablet (768): two real columns, index tabs visible, title block as the closing strip.
7. 1920: the sheet stops at 1760 px, the table shows beside it, no column collapses, the Jobs table keeps its measure.
8. Setup screens (machines, machine, repositories, add-machine) show no job, queue or live load. Machines shows each machine once. Overview shows each machine once.
9. Uppercase lettering never touched a machine, job, repository, label, command or path.
10. Light mode looks like ink on film, not a washed dark mode: lines are dark blue, the grid is faint, tints are visible.
11. Two other themes (one dark, one light, for example Gruvbox dark and Solarized light): every line, hatch and tint follows the theme; no stray blue remains; contrast of text holds.
12. Wizard: the four states; later steps cannot be focused or pressed; Stop is there only in `running`; the working button is disabled and shows the caret; `done` shows the result line and survives reload.
13. The Step board and Pool tree keep their structure; only their frame took the detail lettering. Pause shows its lasting mark in the detail head.
14. Focus ring visible on every control on both grounds, square, never clipped by the border or the title block.
15. `prefers-reduced-motion`: no blink, no slide; `prefers-contrast: more`: no grid paper.

Human checks no test can make: the sheet looks like one drawing with its siblings; the words read as a person would say them; the next action is the obvious one.
