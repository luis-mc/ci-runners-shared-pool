# Classic: design sheet (LOOK78)

Credits: as the table in `V3-BRIEF.md` ("Who designs and who codes"). The coding agent builds what this sheet says in `src/layouts/classic/`. Where the sheet is silent, pick the plainest option. Every word on screen comes from `src/data.ts` and `src/pages.ts`; this sheet names the field. The sheet invents no word.

## 1. Name, slug, one line

- **Name:** Classic. **Slug:** `classic`.
- **One line:** the console you already know, with the clutter taken out: the same header, the same two menu rows, the same boxed panes with the title set into the top border, and now the thing that needs you is the first thing you read.
- **Unmistakable at a glance by:** black page, panes whose title sits in the border line with a small number before it, the pink underline under the current menu item, one solid green button at the bottom right, the key-hint bar along the foot.
- **Range:** serious, and in the middle between vintage and modern-cool. It is the calm reference the other layouts are compared with. Not a copy of any other product: it is this product's own shipped look.
- **What must stay the same as the shipped console** (so that it reads as the current app): the order header, area menu, title with lead, sub-page row; the names and order of every menu item; boxed panes with numbered titles in the border; count tiles; monospace everywhere; the foot bar; one primary button per page at the bottom right.
- **What changes** (each answers a weak point of `REAL-CONSOLE.md`):

| Weak point                                    | Fix in Classic                                                                                                                                                         |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. 280 px of rows before content              | Title and lead share one line; rows are 48 + 40 + 36 + 36 = 160 px on desktop, 88 + 36 = 124 px on a phone. The third Analytics row moves into the pane head.          |
| 2. Count tiles repeat; two machine pages      | Tiles are full size only on Overview. Pool > Overview shows them as one count strip of one line. Setup shows settings only, Pool shows live state only (rule 1).       |
| 3. "Needs you" hides in table cells           | Overview opens with the pane `Needs you`. In the queue plan, a row that needs you carries a bar and its chip in the first column.                                      |
| 4. Empty width, then a 900 px chart           | Overview is a 12-column grid: the Step board at 8 columns, three short panes beside it at 4. `Jobs over time` is at most 280 px tall and folds machines with no spans. |
| 5. Six screens of panes, no way to jump       | The machine page has a section index (a sticky column on desktop, a jump list on a phone); short sections sit two abreast; the uptime table shows 5 rows, then a fold. |
| 6. Every pane the same weight, random colours | Three pane ranks (lead, normal, folded). A pane border has a colour only when the pane holds a state: waiting or problem. Otherwise it is the divider colour.          |
| 7. Almost blank pages                         | An empty pane folds to one line with its empty sentence; the page never shows a tall empty box.                                                                        |
| 8. Key hints and commands hardly visible      | The Commands button becomes a command field in the header. The foot bar gains the page's `crsp` command, with Copy, at its right.                                      |

## 2. The frame

Five parts, top to bottom. All are in the page flow except the foot bar and the action bar, which are fixed to the window foot.

1. **Header**, one line, 48 px, `bg-0`, a `divider` line under it. Left: product name (`nav.header.product`), weight 700. Then the pool status (`nav.header.status`) with its glyph: `✓` in `ok` when all machines are online, `◷` in `waiting` when one is not. Then `✓` and `nav.header.live` in `text-2`. Right: the command field and the user button (`nav.header.login`).
2. **Area menu**, 40 px: the seven items of `nav.areas` as text links, 24 px apart. Current item: `text`, weight 700, a 2 px underline in `info` (the pink of the shipped console). Other items: `text-2`. An item with `href: null`: `text-3`, `aria-disabled="true"`, no underline, cursor default.
3. **Title line**, 36 px: the trail (`nav.trail`) when the page has one, else the page title (`data.pages[screen].title`), 18 px weight 700; then the lead (`data.pages[screen].lead`) on the same line in `text-2` 14 px, cut with an ellipsis when it does not fit (its full text is the `title` attribute). When the page has a trail, the last step is the title and earlier steps are links, split by `ui.shell.placeSeparator`.
4. **Sub-page row**, 36 px, same style as the area menu at 14 px, a `divider` line under it. Absent when `nav.sub` is empty. It carries `aria-label={nav.subLabel}`.
5. **Page area**: the 12-column grid, see section 6.
6. **Action bar** (only on pages with a primary action): fixed above the foot bar, right aligned, transparent; holds the one primary button and, on the machine page, the save bar.
7. **Foot bar**, 32 px, fixed, `bg-1`, a `divider` line above. Left: the key hints of `nav.keys`, each as a keycap (`key` in a 1 px `border` box) and its label in `text-2`. Right: when the page has a command (`data.pages[screen].cli`), `❯` in `accent`, the command in `text`, and a `Copy` text button (`ui.actions.copy`); then `ui.asOfLabel` and `data.asOf` in `text-3`.

**Command field** (header right, ≥ 1024 px): a 280 px wide button that looks like an input: `❯` in `accent`, `ui.shell.commands` in `text-2`, and `ui.shell.paletteHint` as a keycap at its right edge. Pressing it, or Ctrl+K, opens the command palette: a centred sheet 560 px wide, `bg-1`, 1 px `border`; a search input with placeholder `ui.shell.commandsSearch`; the list of `nav.commands`, each row the label at the left and `hint` in `text-3` at the right; a row with `href: null` is inert and shows `ui.shell.notBuilt`; empty result: `ui.shell.commandsEmpty`. Arrow keys move, Enter opens, Escape closes.

**Number keys:** each pane title starts with a small number (`¹ ² ³`). Pressing that digit moves focus to the pane heading. The foot bar does not list this; the numbers are the hint.

### Desktop, 1300 px

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│ CI Runners Shared Pool   ◷ 4 of 5 machines online   ✓ live updates                       │
│                                          [❯ Commands                Ctrl+K] [demo-admin] │ 48
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ Overview   Setup   Pool   Doctor   Analytics   Settings   Help                           │ 40
│                    ════                                                                  │
│ Pool   What runs, what waits and why. Nothing to configure here.                         │ 36
│ Overview   Live   Queue Analysis   Jobs   Machines                                       │ 36
│                                    ════                                                  │
├──────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                          │
│   page area: 12 columns, gutter 16, side margin 24                                       │
│                                                                                          │
│                                                                    [ Add a machine ]     │ action bar
├──────────────────────────────────────────────────────────────────────────────────────────┤
│ [/] search  [Enter] open  [?] keys  [j / k] Move        ❯ crsp job list  Copy   Data as  │ 32
│                                                                      of 2026-11-29 14:32 │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

(The header is one line; it is drawn on two here only to fit the page.)

### Phone, 360 px

```
┌────────────────────────────────────┐
│ crsp     [Menu: Jobs ▾]  [❯] [d-a] │ 44
│ ◷ 4 of 5 machines online  ✓ live   │ 44
├────────────────────────────────────┤
│ Pool › Jobs                        │ 36
├────────────────────────────────────┤
│ page area: one column, margin 16   │
│                                    │
│            [ Add a machine ]       │ full-width button, 44 high
├────────────────────────────────────┤
│ [/] search   [?] keys   ❯ Copy     │ 40
└────────────────────────────────────┘
```

- Line 1: the short product name (`ui.product`), the Menu button (`ui.shell.menuHere`, a colon, the current page name from `ui.screens[screen]`), the command button as an icon button `❯` with `aria-label={ui.shell.commands}`, the user button cut to its first letters with the full login as `aria-label`.
- The Menu button opens a full-height sheet: the seven areas, the current area open with its sub-pages indented under it, the others closed (a tap opens them). Close: `ui.shell.menuClose`.
- No sub-page row on a phone: the sub-pages are in the Menu sheet. The lead sentence is not shown on a phone (it is the `title` of the heading).
- The foot bar shows two key hints (`/`, `?`) and, when the page has a command, `❯` with `Copy`; the command text and the date are left out.

### How the frame changes

| Width | Header                                        | Menus                                              | Title line                   | Page grid                            | Foot bar                           |
| ----- | --------------------------------------------- | -------------------------------------------------- | ---------------------------- | ------------------------------------ | ---------------------------------- |
| 360   | two lines of 44 px; command and user as icons | one Menu button; sheet                             | trail or title only          | 1 column, margin 16                  | 40 px, two hints, Copy             |
| 393   | as 360                                        | as 360                                             | as 360                       | as 360                               | as 360                             |
| 768   | one line 48 px; command button 160 px wide    | both rows, 44 px high, wrap allowed on the sub row | title, lead on a second line | 6 columns, margin 20                 | 32 px, all hints, command, no date |
| 1024  | command field 280 px                          | both rows, 40 and 36 px                            | title and lead on one line   | 12 columns, margin 24                | all                                |
| 1300  | as 1024                                       | as 1024                                            | as 1024                      | 12 columns, margin 24                | all                                |
| 1600  | as 1024                                       | as 1024                                            | as 1024                      | 12 columns, margin 32                | all                                |
| 1920  | as 1024                                       | as 1024                                            | as 1024                      | 12 columns, measure 1760 px, centred | all, same measure                  |

The header, menus and foot bar use the same side margin and measure as the page grid, so every left edge lines up.

## 3. Every screen

A **pane** is the boxed section of the shipped console. Its three ranks:

- **Lead pane:** `bg-1`, 1 px border in the colour of its state (`waiting` or `problem`), title in that colour. At most one per page.
- **Normal pane:** `bg-1`, 1 px `divider` border, title in `text`.
- **Folded pane:** one line, 36 px: `▸`, number, title, count, and at the right its one-line summary in `text-2`. Enter or a click opens it into a normal pane (`▾`). Used for a section that is empty, or whose rows are all visible in a shared part on the same screen (rule 2).

Pane head, drawn into the top border: `┌─ ¹ Queue plan 11 ─────────────── ❯ crsp job list --state queued ─┐`. The number is superscript-size (12 px, `text-3`); the title is 14 px weight 700; the count follows in `text-2`; the command (`section.cli`), when present, sits at the right end of the border line in `text-3` and copies on click. The hint (`section.hint`) is the first line inside the pane, `text-2`. Build it as a `section` with an `h2` and a border, the heading moved up over the border with a `bg-0` backing; do not use box-drawing characters for the pane itself.

Grid words below: "8 | 4" means 8 columns and 4 columns side by side. Under 1024 px everything is full width in the order written, unless a line says otherwise.

### 3.1 overview (Overview `/`)

What leads: the pane `Needs you`. Then the numbers, then where the jobs are.

Order of sections:

1. **Needs you** (lead pane, `waiting` border; title `ui.sections.needsYou`, count `data.needsYou.length`). One row per item: `◷`, the sentence (`text`), and at the right a button with `action` that goes to `screen`. When the list is empty the pane is a folded pane with `ui.empty.needsYou` and an `ok` glyph `✓`.
2. **Tiles:** the four count tiles and the two savings tiles in one row of six at ≥ 1300 px, three by two from 768, two by three on a phone. A tile: label 12 px `text-2` with its tone glyph before it; value 28 px weight 700; unit 14 px `text-2` after the value; note 12 px `text-3`; the whole tile is the link when `link.screen` is set (its label is the `aria-label`), else not a link and the link label is not shown. Tiles have no box: a 2 px top rule in the tone colour and `bg-1`.
3. **Where the jobs are | side column** (8 | 4):
   - Left: the **Step board, scope `overview`** (`<StepBoard scope="overview" headingLevel={2}>`) inside a normal pane frame whose title is the part's own title; pass `bare` and draw the title and the part's view switch in the pane head.
   - Right, stacked: `Best next change` (normal pane: the line in `text` weight 700, the saving in `text-2`, the link); `Next to start` (normal pane: three rows of job, status word with glyph, when; the link under them); `Routing labels` (normal pane: the labels as chips; the link).
4. **Machines** (12): one card per machine, `auto-fit` columns of at least 232 px (five across at 1300, three at 1024, two at 768, one on a phone). A card is a normal pane without a number: title, the status word with glyph when `status` is set, the CPU and memory meters. The line of running job names (`card.running`) is **not** shown: the Step board above shows those jobs (rule 2). The link label of the card is shown only when `link.screen` is set.
5. **Jobs over time** (12): a normal pane, at most 280 px tall. A machine with no span in the window is one folded row (its name and `ui.graph.noJobs`). The scroll buttons, the legend and `Show as table` stay. On a phone it opens as the table.

Desktop, 1300 px:

```
┌─ ¹ Needs you 2 ────────────────────────────────────────────────────────────────────────┐ waiting
│ ◷ build-linux-03 is offline since 2026-11-28 22:14. Open it to bring it back.  [ Open ] │
│ ◷ octo/infra waits for a runner with the label pool-infra. Open the repo...    [ Open ] │
└────────────────────────────────────────────────────────────────────────────────────────┘
▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔
▶ Running     ◔ Starting    ◷ Queued      ✕ No runner   ◔ Minutes     $ Money saved
8             1             11            fits          saved today   today
                                          5             1 384 min     $11.07 estimate
┌─ ² Where the jobs are ──── [Board|Tree|Table] [‖ Pause] ─┐ ┌─ ³ Best next change 5 ────┐
│ crsp: 9 running, 13 waiting, 28 finished                 │ │ Jobs wait a median of 4   │
│ Queued 0│Finding 6│Waiting for room 7│Start 1│Run 8│Fin 28│ │ min for a slot ...        │
│ octo/app 15 jobs                                          │ │ Saves about 190 min a week│
│          │        │◷ lint ◷ e2e ..  │◔ type.│● unit│ ✓ 8 │ │ Open it in Analytics > .. │
│ octo/api 11 jobs                                          │ └───────────────────────────┘
│          │        │◷ deploy ◷ integ.│       │● unit│ ✓ 6 │ ┌─ ⁴ Next to start 11 ──────┐
│ octo/infra 6 jobs                                         │ │ e2e (chromium) ◷ Waiting  │
│          │✕ terra.│                 │       │      │ ✓ 3 │ │ for room  starts 14:36    │
│ ...                                                       │ │ ...                       │
└───────────────────────────────────────────────────────────┘ └───────────────────────────┘
                                                              ┌─ ⁵ Routing labels ────────┐
                                                              │ [gpu] [linux] [macos] ... │
                                                              └───────────────────────────┘
┌─ ⁶ Machines 5 ─────────────────────────────────────────────────── ❯ crsp machine list ─┐
│ build-linux-01     build-linux-02     win-build-01     mac-mini-01      build-linux-03  │
│ 8 CPU / 24 GiB     6 CPU / 20 GiB     6 CPU / 16 GiB   ◷ not taking     ○ offline       │
│ CPU ████▒▒ 5 of 8  CPU █████▌ 5.5/6   CPU ██▒▒▒ 2.1/6  jobs             CPU ▒▒▒▒ 0 of 4 │
│ Mem ████▒▒ 14.9/24 Mem █████▌ 18.2/20 Mem ██▒▒▒ 5.6/16 CPU not known    Mem ▒▒▒▒ 0/12   │
└────────────────────────────────────────────────────────────────────────────────────────┘
┌─ ⁷ Jobs over time ─────────────────────────────────── [◂] [● Auto] [▸] Show as table ──┐
│            12:00      13:00      14:00    │now 14:32     15:00      16:00               │
│ build-linux-01 slot 1  ▓▓▓▓   ▓▓      ▓▓▓▓│░░░                                          │
│ ... (at most 280 px; the pane scrolls by its buttons, not by a scroll bar)             │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone, 360 px:

```
┌─ ¹ Needs you 2 ──────────────────┐
│ ◷ build-linux-03 is offline      │
│   since 2026-11-28 22:14. ...    │
│   [ Open                       ] │
│ ◷ octo/infra waits for a runner  │
│   [ Open                       ] │
└──────────────────────────────────┘
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
▶ Running        ◔ Starting
8                1
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
◷ Queued         ✕ No runner fits
11               5
(savings tiles: the same, 2 across)
┌─ ² Where the jobs are ───────────┐
│ [Board|Tree|Table]    [‖ Pause]  │
│ (the part's own phone form)      │
└──────────────────────────────────┘
┌─ ³ Best next change 5 ───────────┐
┌─ ⁴ Next to start 11 ─────────────┐
┌─ ⁵ Routing labels ───────────────┐
┌─ ⁶ Machines 5 ───────────────────┐  one card per row
┌─ ⁷ Jobs over time ───────────────┐  as a table
```

### 3.2 machines (Setup > Machines)

A Setup screen: settings and the actions that change them. No job, no queue, no load of the moment.

What leads: the one list. Order:

1. A tool line: the search input (placeholder `machinesList.search`, 320 px on desktop, full width on a phone, `/` focuses it), the state chips (`machinesList.chips`, each chip a toggle button with its count), and at the right the count text (`machinesList.countText`) in `text-2`.
2. **Machines** (normal pane, title `machinesList.section.title`, count, command): a real `table` with caption `machinesList.caption` (visually hidden) and the six columns of `machinesList.columns`.
   - Machine: the name, weight 700, a link to the machine screen.
   - System: text.
   - Pool: two small meters on two lines, each 10 block cells wide (`████▒▒▒▒▒▒`), the short label (`ui.columns.cpu`, `ui.columns.memory`; the long meter label is the `aria-label`), then the meter text (`8 of 16 CPU`). A machine with `percent: null` shows the text only (`not set`) in `waiting` with `◷`.
   - Load budget: text.
   - State: glyph and word (section 9).
   - Action: a text button with `row.action.label`.
3. The primary button `machinesList.primary.label` in the action bar.

Empty list: the pane is replaced by the sentence `machinesList.empty` and the primary button moves under it, left aligned.

Desktop:

```
[/ Search machines        ]  [Online 3] [Finishing jobs 0] [Not taking jobs 1]      5 machines
┌─ ¹ Machines 5 ───────────────────────────────────────────────── ❯ crsp machine list ───┐
│ Machine         System                    Pool                 Load budget      State      Action               │
│ ─────────────────────────────────────────────────────────────────────────────────────  │
│ build-linux-01  linux amd64     CPU    █████▒▒▒▒▒  8 of 16 CPU     80% memory,  ▶ Busy     Change the pool size │
│                                 Memory ████▒▒▒▒▒▒ 24 of 64 GiB     80% CPU                                      │
│ build-linux-02  linux amd64     CPU    ████████▒▒  6 of 8 CPU      75% memory,  ▶ Busy     Change the pool size │
│                                 Memory ██████▒▒▒▒ 20 of 32 GiB     75% CPU                                      │
│ mac-mini-01     macos arm64     ◷ not set                          70% memory,  ◷ Not      Change the pool size │
│                                                                    70% CPU      taking jobs                     │
│ build-linux-03  linux amd64     CPU    █████▒▒▒▒▒  4 of 8 CPU      80% memory,  ○ Offline  Change the pool size │
└────────────────────────────────────────────────────────────────────────────────────────┘
                                                                          [ Add a machine ]
```

Phone: the table restacks; each machine is a block split by a `divider` rule, no box:

```
[/ Search machines             ]
[Online 3] [Finishing jobs 0]
[Not taking jobs 1]   5 machines
┌─ ¹ Machines 5 ───────────────────┐
│ build-linux-01          ▶ Busy   │
│ linux amd64                      │
│ CPU    █████▒▒▒▒▒ 8 of 16 CPU    │
│ Memory ████▒▒▒▒▒▒ 24 of 64 GiB   │
│ Load budget 80% memory, 80% CPU  │
│ [ Change the pool size         ] │
│ ──────────────────────────────── │
│ build-linux-02          ▶ Busy   │
│ ...                              │
└──────────────────────────────────┘
[ Add a machine                   ]
```

### 3.3 machine (Setup > Machines > one machine)

A Setup screen. No Step board, no job list here.

What leads: the title line carries the trail (`Machines › build-linux-02`) and the lead (`linux amd64`); at its right end the button `machinePage.stop` with the hint (`machinePage.hint`) as its description in `text-2` under the title line.

Layout at ≥ 1024 px: **section index | sections** (2 | 10).

- **Section index:** a sticky list of the nine section titles, each with its number; the section in view is marked with the `info` bar at its left and `aria-current="true"`. It is a `nav` whose `aria-label` is the machine name.
- **Sections** as normal panes, in the real order, paired where short:
  - Facts | Service (5 | 5)
  - Uptime (10): three tiles, the note, then the table with its first 5 rows; under it a fold line `▸` with `ui.actions.seeAll` that shows the rest in place.
  - When it works (10): the fact, the Mode choice as three radio rows with their help, the switch, the CPU choice as a four-part segmented control, the note.
  - Backends | Disk (5 | 5)
  - Budget and slots | Pool size (5 | 5)
  - Remove crsp (10): a normal pane; its button is a danger button (1 px `problem` border, `problem` text, no fill).
- **Save bar:** when a field has changed, the action bar shows `saveBar.unsaved` in `waiting` with `◷`, then `saveBar.cancel` (plain) and `saveBar.save` (primary). The prototype shows it after any edit.

Blocks: `facts` as a two-column definition list (label `text-2`, value `text`); `field` as label, input (120 px, right aligned number, unit after it), help under it in `text-2`; `check` as a checkbox row with help; `switch` as a two-state button showing `ui.poolOn` or `ui.poolOff` with the text beside it; `text` muted as `text-2`.

Desktop:

```
Machines › build-linux-02   linux amd64                                   [ Stop new jobs ]
                            Running jobs finish first. Resume takes jobs again.
┌───────────────┐ ┌─ ¹ Facts ─────────────────────────┐ ┌─ ³ Service ───────────────────────┐
│▌¹ Facts       │ │ State        ▶ Busy               │ │ Stop and start the service after  │
│ ² Uptime      │ │ Last seen    2026-11-29 14:31:58  │ │ the running jobs end. ...         │
│ ³ Service     │ │ Load budget  memory 75%, CPU 75%  │ │ [ Restart the service ]           │
│ ⁴ When it     │ │ CPU          Intel Xeon ..., 8    │ └───────────────────────────────────┘
│   works       │ │ Memory       32 GiB               │
│ ⁵ Backends    │ │ Agent        0.1.27               │
│ ⁶ Budget and  │ └───────────────────────────────────┘
│   slots       │ ┌─ ² Uptime ────────────────────────────────────────────────────────────┐
│ ⁷ Disk        │ │ Last 24 hours    Last 7 days     Last 30 days                         │
│ ⁸ Pool size   │ │ 99.6 % online    99.9 % online   99.7 % online                        │
│ ⁹ Remove crsp │ │ From              Lasted      State                 Why               │
└───────────────┘ │ 2026-11-29 13:58  Now         Online, took no jobs  Busy: the load .. │
  sticky          │ ... 5 rows                                                            │
                  │ ▸ See all                                                             │
                  └───────────────────────────────────────────────────────────────────────┘
                  ┌─ ⁴ When it works ─────────────────────────────────────────────────────┐
                  ┌─ ⁵ Backends ──────────────────────┐ ┌─ ⁷ Disk ──────────────────────────┐
                  ┌─ ⁶ Budget and slots ──────────────┐ ┌─ ⁸ Pool size ─────────────────────┐
                  ┌─ ⁹ Remove crsp ───────────────────────────────────────────────────────┐
                                        ◷ Unsaved changes        [ Cancel ]  [ Save ]
```

Phone: the index becomes one jump control at the top, a `details` whose summary is the current section title and whose body is the nine links; the panes stack in the order 1 to 9; `Stop new jobs` is a full-width button under the title line; the save bar is two buttons side by side, fixed above the foot bar.

```
Machines › build-linux-02
[ Stop new jobs                  ]
Running jobs finish first. ...
[▾ ¹ Facts                       ]   jump list
┌─ ¹ Facts ────────────────────────┐
│ State                            │
│ ▶ Busy                           │
│ Last seen                        │
│ 2026-11-29 14:31:58              │
└──────────────────────────────────┘
┌─ ² Uptime ───────────────────────┐   table restacked, 5 rows, See all
┌─ ³ Service ──────────────────────┐
... to ⁹
◷ Unsaved changes
[ Cancel       ] [ Save          ]
```

### 3.4 pool (Pool > Overview)

A Pool screen: live state, nothing to configure.

What leads: the Pool tree. Order:

1. **Count strip**, one line, no box: the four count tiles of `pool.tiles` as `glyph value label` groups split by a middle dot, each a link when its tile has one. 14 px; the value weight 700 in the tone colour. On a phone it wraps to two lines.
2. **The pool** (normal pane, 12 columns; the title is the title of the shown part). In the pane head a switch of two (`ui.steps.title` | `ui.graph.title`), remembered; **the default is the Pool tree** (`<PoolTree>`), because Overview already leads with the Step board. The other choice is `<StepBoard scope="overview" bare>`. Wrap both in one `<PartsLive>`. The part's own view switch, Pause and side pane stay as the part draws them.
3. **Queue plan** (normal pane; lead pane with a `waiting` border when a row has `needsYou`): the table with the five columns. A row that needs you has a 2 px `waiting` bar at its left and, in the `#` cell under the number, the chip `◷` with `row.needsYou`. The job cell: the job name weight 700, then repository and run in `text-2`. The link to Queue Analysis is shown as inert text (no prototype page).
4. **Machines** (folded pane: the tree shows every machine with its state and slots): summary line built from the rows, `name state` pairs; opens to the four-column table; a row with `why` shows the sentence under it in `text-2`.
5. **Running** (folded pane for the same reason; summary: the count): opens to the table.
6. **Routing labels in use** (normal pane): the table.

Desktop:

```
▶ 8 Running  ·  ◔ 1 Starting  ·  ◷ 11 Queued  ·  ✕ 5 No runner fits
┌─ ¹ The pool as a map ── [Where the jobs are|The pool as a map] ── [Map|Tree|Table] [‖ Pause] ─┐
│ Demand tree: what asks for work      Gates: where ..     Supply tree: what you own     │ Details │
│ ▾ ✓ octo/app crsp                                        ▾ ◆ crsp pool-main            │ Pick a  │
│ ├ ◷ e2e (chromium)                   6 waits for a slot  ├ ▾ Linux amd64 3 machines    │ node    │
│ ├ ◔ typecheck                        starting            │ ├ ▾ ● build-linux-01 4/6    │         │
│ ├ ● unit (node 24)                   running             │ │ ├ ■ 1 CI ◂ typecheck      │         │
│ ...                                                      │ │ └ □ 6 CI free             │         │
└────────────────────────────────────────────────────────────────────────────────────────┘
┌─ ² Queue plan 11 ────────────────────────────────── ❯ crsp job list --state queued ────┐ waiting
│ In the order crsp will start them.                                                      │
│ #   Job                          Why it waits                 Start             Machine and runner  │
│ 1   e2e (chromium)               waits for a free slot        Starts about      build-linux-01 ·    │
│     octo/app #28400                                           14:36             build-linux-01-5    │
│▌2   terraform plan               No runner has the label      Does not start    none yet            │
│▌◷ Needs you  octo/infra #28407   pool-infra. Check the ...    by itself                             │
│ ...                                                                                     │
└────────────────────────────────────────────────────────────────────────────────────────┘
▸ ³ Machines 5        build-linux-01 Busy · build-linux-02 Busy · win-build-01 Taking jobs · ...
▸ ⁴ Running 9
┌─ ⁵ Routing labels in use 5 ────────────────────────────────────────────────────────────┐
│ Label        Jobs                              Runner carrying it                       │
│ pool-infra   terraform plan, tflint, ...       ◷ none yet                               │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone:

```
▶ 8 Running · ◔ 1 Starting
◷ 11 Queued · ✕ 5 No runner fits
┌─ ¹ The pool as a map ────────────┐
│ [Where the jobs are|The pool..]  │
│ (the part's phone form: the two  │
│  trees stacked, the route of the │
│  chosen item as a line of chips) │
└──────────────────────────────────┘
┌─ ² Queue plan 11 ────────────────┐
│ 1 e2e (chromium)                 │
│   octo/app #28400                │
│   waits for a free slot          │
│   Starts about 14:36             │
│   build-linux-01 · ...-5         │
│ ──────────────────────────────── │
│▌2 terraform plan   ◷ Needs you   │
│▌  octo/infra #28407              │
│▌  No runner has the label ...    │
│▌  Does not start by itself       │
└──────────────────────────────────┘
▸ ³ Machines 5
▸ ⁴ Running 9
┌─ ⁵ Routing labels in use 5 ──────┐
```

### 3.5 jobs (Pool > Jobs)

What leads: the table, with the waiting jobs first (the data is already in that order).

Order:

1. A tool line: the state chips (`jobsList.stateChips`), the Jobs or Runs switch (`jobsList.view`, a two-part segmented control), the search input (`/` focuses it).
2. A filter line: the button `jobsList.filters.toggle` with `▸` or `▾`, then the summary (`filters.summary`) as text split by middle dots. Open, it shows the six selects in a row of six (three by two at 768, one column on a phone). Closed by default.
3. **Jobs** (normal pane, with count, hint, command): `countText` in `text-2`; the table with the four columns and a last column for `jobsList.why`.
   - Job cell: the name weight 700 as a link to the run screen with `?run=`; repository and run number in `text-2`.
   - Status cell: glyph and word in the tone colour (section 9).
   - The `Why` button shows only for a row with `why`; it opens a line under the row, `bg-2`, holding the sentence. `aria-expanded` on the button.
   - A waiting row that needs you (its `why` starts with the no-runner sentence or the drained sentence) has the 2 px `waiting` bar.
4. Under the table: `jobsList.footer` in `text-3` 12 px, and the text button `jobsList.export` at the right.

Desktop:

```
[All 48] [Queue 11] [Running 9] [Done 28]     [Jobs|Runs]     [/ Search, or repo: state: runner: ... ]
▸ Filters   State: All · Last 90 days · Group: none
┌─ ¹ Jobs 48 ───────────────────────────────────────────────────────── ❯ crsp job list ──┐
│ Waiting jobs first, then running, then the latest finished.              One row per job │
│ Job                               Status        Machine          Start                   │
│ e2e (chromium) octo/app #28400    ◷ waiting     —                Starts about 14:36  Why │
│▌terraform plan octo/infra #28407  ◷ waiting     —                Does not start      Why │
│▌  No runner has the label pool-infra. Check the repository's runs-on variable.          │
│ typecheck octo/app #28477         ◔ starting    build-linux-01   not known               │
│ unit (node 24) octo/app #28484    ▶ running     build-linux-01   since 14:29             │
│ unit (node 24) octo/app #28540    ✓ success     build-linux-01   finished 14:15          │
│ integration octo/api #28673       ✕ failure     build-linux-02   finished 12:24          │
└────────────────────────────────────────────────────────────────────────────────────────┘
Showing 28 of 28 finished jobs in the last 90 days. ...                          Export CSV
```

Phone: chips wrap; the switch and the search each take a full line; each job is two lines and a `Why` line.

```
[All 48] [Queue 11] [Running 9]
[Done 28]          [Jobs|Runs]
[/ Search, or repo: state: ...  ]
▸ Filters  State: All · Last 90 ..
┌─ ¹ Jobs 48 ──────────────────────┐
│ e2e (chromium)      ◷ waiting    │
│ octo/app #28400                  │
│ Starts about 14:36        [Why]  │
│ ──────────────────────────────── │
│▌terraform plan      ◷ waiting    │
│▌octo/infra #28407                │
│▌Does not start by itself  [Why]  │
│ ──────────────────────────────── │
│ unit (node 24)      ▶ running    │
│ octo/app · build-linux-01        │
│ since 14:29                      │
└──────────────────────────────────┘
```

### 3.6 repositories (Setup > Pool setup)

A Setup screen. What leads: the repositories that need you.

Order:

1. **Tiles:** the four tiles of `repoSetup.tiles` in one row (two by two on a phone), same tile as on Overview.
2. **Note:** one line, `note` glyph `●`, the sentence in `text-2`, the text button `note.action`. No box; a `note-bg` backing with 8 px padding.
3. **Needs you** (lead pane, `waiting` border; folded with `ui.empty.needsYou` when empty): tick rows.
4. **Using the pool | Not using the pool** (6 | 6): two normal panes with tick rows; each pane's header button (`group.action.label`) sits at the right end of the pane head and is disabled with its `locked` sentence as the description until a row is ticked.
5. **GitHub App | Switch to crsp runners** (6 | 6): facts; text and its button.
6. **Action bar:** `actionBar.selected` in `text-2`, the plain button `actionBar.add`, the primary button `actionBar.primary` (disabled with `actionBar.locked` until a row is ticked).

A tick row: a checkbox, the repository name, and `aside` at the right in `waiting` with `◷`. A row with `locked` has a disabled checkbox and the sentence as its description in `text-3`.

Desktop:

```
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
◷ Machines          ✓ Runners           ◷ GitHub App        ◷ Repositories
4 online            13 ready            Installed           5 of 7 use the pool
1 offline           4 idle, 9 busy      1 repository ...    2 needs you
● 1 public repository is not listed: the pool serves private ...      Open the setting
┌─ ¹ Needs you 2 ────────────────────────────────────────────────────────────────────────┐ waiting
│ ☐ octo/infra                                                       ◷ missing variable  │
│ ☐ octo/data                                                        ◷ wrong variable    │
└────────────────────────────────────────────────────────────────────────────────────────┘
┌─ ² Using the pool 3 ──────── [ Turn off ] ─┐ ┌─ ³ Not using the pool 2 ──── [ Turn on ] ─┐
│ ☐ octo/app                                 │ │ ☐ octo/docs                               │
│ ☐ octo/api                                 │ │ ☒ octo/site      ◷ left the installation  │
│ ☐ octo/mobile                              │ │   You need admin rights on this ...       │
└────────────────────────────────────────────┘ └───────────────────────────────────────────┘
┌─ ⁴ GitHub App ─────────────────────────────┐ ┌─ ⁵ Switch to crsp runners ────────────────┐
│ App       installed                        │ │ crsp opens one pull request on each ...   │
│ Webhooks  1 repository missed a delivery   │ │ [ Switch all to crsp runners ]            │
│ Owners    octo                             │ └───────────────────────────────────────────┘
└────────────────────────────────────────────┘
                                             0 selected   [ Add a repository ]  [ Repair ]
```

Phone: tiles two by two; every pane full width in the order 1 to 5; the action bar is the count on one line and the two buttons side by side under it.

```
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
◷ Machines       ✓ Runners
4 online         13 ready
(two more)
● 1 public repository is not ...
  Open the setting
┌─ ¹ Needs you 2 ──────────────────┐
│ ☐ octo/infra                     │
│   ◷ missing variable             │
└──────────────────────────────────┘
┌─ ² Using the pool 3 ─────────────┐
│ [ Turn off                     ] │
│ ☐ octo/app                       │
└──────────────────────────────────┘
┌─ ³ Not using the pool 2 ─────────┐
┌─ ⁴ GitHub App ───────────────────┐
┌─ ⁵ Switch to crsp runners ───────┐
0 selected
[ Add a repository ] [ Repair    ]
```

### 3.7 suggestions (Analytics > Suggestions)

What leads: the first suggestion, because it is the best one.

Order:

1. A tool line: the project chips (`suggestions.projects`). The second switch of the shipped page (`suggestions.views`: Do next, Tests, Guardrails) is **in the pane head** as a three-part segmented control; it is no longer a third menu row.
2. **Suggestions, best first** (normal pane, count, hint): the table with five columns. Row 1 has `bg-2` and its number in `accent`: it is the one the primary button reviews. The Change cell: the title weight 700; under it `fixLabel` in `text-2` and the fix sentence. `Sure?`: the word with a glyph: `✓` sure (`ok`), `≈` likely (`note`), `?` a guess (`text-2`). `Saves a week`: the words, and under them a meter of 10 cells scaled to the largest `minutes` in the list.
3. The primary button `suggestions.primary` in the action bar.

Empty: a folded pane with `suggestions.empty` and `✓`.

Desktop:

```
[All] [octo/app] [octo/api] [octo/data]
┌─ ¹ Suggestions, best first 5 ───────────────────────── [Do next|Tests|Guardrails] ─────┐
│ About how many minutes a week each change saves. An estimate.                           │
│ #  Change                                             Sure?     Saves a week  Who decides│
│▓1  Jobs wait a median of 4 min for a slot on the ...  ✓ sure    about 190 min your yes   │
│▓   Fix: Add 1 job slot to build-linux-01. The p95 ...           ██████████               │
│ 2  Jobs in ci.yml have no timeout (octo/api)          ✓ sure    about 45 min  your yes   │
│    Fix: Give each job a timeout-minutes so a ...                ██▒▒▒▒▒▒▒▒               │
│ 3  octo/app waited for its parallel limit while ...   ≈ likely  about 30 min  you, in the│
│    Fix: Raise the parallel jobs limit of ...                    ██▒▒▒▒▒▒▒▒    repository │
└────────────────────────────────────────────────────────────────────────────────────────┘
                                                                [ Review the first change ]
```

Phone: each suggestion is a block: number and title; the fix; then one line `Sure?` word, saving, who.

```
[All] [octo/app] [octo/api]
[octo/data]
┌─ ¹ Suggestions, best first 5 ────┐
│ [Do next|Tests|Guardrails]       │
│▓1 Jobs wait a median of 4 min    │
│▓  for a slot on the linux pool   │
│▓  Fix: Add 1 job slot to ...     │
│▓  ✓ sure · about 190 min         │
│▓  your yes                       │
│ ──────────────────────────────── │
│ 2 Jobs in ci.yml have no timeout │
└──────────────────────────────────┘
[ Review the first change        ]
```

### 3.8 add-machine (Setup > Machines > Add a machine)

A wizard on its own page, as shipped: the title line shows the trail, a link back (`ui.actions.back`, to the machines screen) sits at its right end. The sub-page row stays. A Setup screen: no live jobs.

Parts, top to bottom, in a measure of 8 columns centred (full width under 1024):

1. **Step row:** the five steps of `wizard.steps`, each `number name`. Done steps: `✓` in `ok` replaces the number, and they are links back. Current step: `text` weight 700, `info` underline, `aria-current="step"`. Later steps: `text-3`, not focusable, `aria-disabled="true"`: they cannot be pressed. A failed step: `✕` in `problem`. On a phone the row is one line: `2 / 5` and the current name, with the full list behind a fold.
2. **Step pane** (normal pane; lead pane with a `problem` border in the failed state): the step's line (`steps[current].line`) in `text-2`, then the state's line (`state.line`) in `text`, then the body below.
3. **Buttons** at the foot of the pane, right aligned: `Back` (plain; absent on step 1, disabled while work runs), `Stop` (plain, only when `state.stop` is set), the primary button with `state.primary`.

The four states (`wizardState`):

- **first-run** (step 1, System): body is the system choice, three radio cards in a row (`wizard.systems`), none chosen; primary `Next` is disabled until one is chosen. Step 2 (How to join, reached by Next in the prototype): the three methods as radio rows. Step 3 (Review): the command of the chosen system in a command box with `Copy`, the code line (`wizard.codeLine`), and `ui.wizardWords.nothingChanged`.
- **running** (step 4): body is the live progress list (`state.progress`), three rows: `✓` done, a caret `▍` blinking on the active row, `○` later; under it the command box again. `Stop` is shown. The primary button shows `state.primary` (`Joining the machine`), is disabled, has `aria-busy="true"` and the caret after its words: a button that started work is disabled and says so.
- **done** (step 5): body is the result line with `✓` in `ok`, 18 px; the progress list all done; primary `Open Machines` goes to the machines screen. Reloading the page in this state shows the same result (the state is in the address).
- **failed** (step 4): the pane has the `problem` border; the state's line starts with `✕`; the progress list shows the failed row in `problem`; primary `Try again` returns to step 3; `Back` is enabled.

Command box: `bg-0`, 1 px `border`, the command in 14 px with `❯` before it, wrapping on any character; `Copy` at its top right. The one-time code is shown as it is in the data.

Desktop, running state:

```
Machines › Add a machine                                                            ‹ Back
Summary  Machines  Runners  Images and caches  Size and backends  Pool setup
         ════════
              ✓ System    ✓ How to join    ✓ Review    4 Joining the machine    5 Done
                                                       ═════════════════════
              ┌─ Joining the machine ───────────────────────────────────────────┐
              │ Waiting for the agent to reach the controller.                  │
              │ Waiting for the agent. Run the command on the machine; this     │
              │ page goes on by itself.                                         │
              │                                                                 │
              │ ✓ Waiting for the agent                                         │
              │ ▍ Agent connected                                               │
              │ ○ Machine ready                                                 │
              │ ┌───────────────────────────────────────────────────── Copy ─┐ │
              │ │ ❯ curl -fsSL https://controller.example.test/join.sh | sh  │ │
              │ │   -s -- --code <one-time code>                           │ │
              │ └────────────────────────────────────────────────────────────┘ │
              │ The code works once and ends after 30 min.                      │
              │                        [ Back ]  [ Stop ]  [ Joining the machine ▍ ] │
              └─────────────────────────────────────────────────────────────────┘
```

The other three states, desktop, pane only:

```
first-run                            done                                 failed
┌─ System ───────────────────────┐   ┌─ Done ─────────────────────────┐   ┌─ Joining the machine ──────────┐ problem
│ Choose the system of the       │   │ What really happened.          │   │ Waiting for the agent to ...   │
│ machine.                       │   │ ✓ build-linux-04 joined the    │   │ ✕ No agent reached the         │
│ No machine has joined yet. ... │   │   pool with 4 slots and 4      │   │   controller in 30 min. The    │
│ (○ Linux) (○ Windows) (○ macOS)│   │   runners.                     │   │   code has ended. Make a ...   │
│                                │   │ ✓ Waiting for the agent        │   │ ✕ Waiting for the agent        │
│                                │   │ ✓ Agent connected              │   │ ○ Agent connected              │
│                                │   │ ✓ Machine ready                │   │ ○ Machine ready                │
│                      [ Next ]  │   │              [ Open Machines ] │   │        [ Back ]  [ Try again ] │
└────────────────────────────────┘   └────────────────────────────────┘   └────────────────────────────────┘
```

Phone, running state:

```
Machines › Add a machine    ‹ Back
▸ 4 / 5  Joining the machine
┌─ Joining the machine ────────────┐
│ Waiting for the agent. Run the   │
│ command on the machine; ...      │
│ ✓ Waiting for the agent          │
│ ▍ Agent connected                │
│ ○ Machine ready                  │
│ ┌──────────────────────── Copy ┐ │
│ │ ❯ curl -fsSL https://contr.. │ │
│ └──────────────────────────────┘ │
│ The code works once and ends ... │
└──────────────────────────────────┘
[ Stop                           ]
[ Joining the machine ▍          ]   disabled
```

### 3.9 run (Pool > Jobs > a run)

A Pool screen. What leads: the board's status line.

- The title line: trail `Jobs › Run`, the lead beside it.
- **One pane, 12 columns:** `<StepBoard scope="run" subject={run from the address}>` in a normal pane frame (`bare`, title and view switch in the pane head). The status line is the first line in the pane: 16 px weight 700, a 2 px `accent` bar at its left. The six columns fill the width; an empty column stays, narrow, as the part draws it.
- The part's side pane opens at the right inside the pane at ≥ 1100 px; under that it is the part's sheet.
- Nothing else on this screen.

Desktop:

```
Jobs › Run   Every job of one run, each in its step. Nothing to configure here.
Overview  Live  Queue Analysis  Jobs  Machines
┌─ ¹ Where the jobs are ─────────────────────────────── [Board|Tree|Table] [‖ Pause] ● live updates ─┐
│▌Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting                        │
│ Queued 0 │ Finding a │ Waiting for room 2   │ Starting 1     │ Running 2       │ Finished 1    │
│          │ runner 0  │                      │                │                 │               │
│          │           │ ◷ e2e (chromium)     │ ◔ typecheck    │ ● unit (node 24)│ ○ build       │
│          │           │ waits for a slot on  │ starting on    │ running 2 min   │ cancelled     │
│          │           │ build-linux-01,      │ build-linux-01 │ 42 s on build-  │ after 47 s    │
│          │           │ place 1              │ slot 1         │ linux-01 slot 2 │               │
│          │           │ ◷ lint               │                │ ● build         │               │
│          │           │ waits for a slot ... │                │ running 3 min ..│               │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone: the part's own phone form (the steps stacked, each a heading with its count and its cards under it; a step with no job is one thin line).

```
Jobs › Run
┌─ ¹ Where the jobs are ───────────┐
│ [Board|Tree|Table]    [‖ Pause]  │
│▌Run 4120 on octo/app: 1 of 6     │
│▌jobs finished, 3 running, 2 ..   │
│ Queued 0 ─────────────────────── │
│ Finding a runner 0 ───────────── │
│ Waiting for room 2               │
│ ┌──────────────────────────────┐ │
│ │ ◷ e2e (chromium)             │ │
│ │ waits for a slot on build-.. │ │
│ └──────────────────────────────┘ │
│ Starting 1                       │
│ ...                              │
└──────────────────────────────────┘
```

### 3.10 runner (Pool > Machines > a machine > a runner)

A Pool screen. What leads: the runner's own board; under it, the board of its machine, so the person sees the runner among its neighbours. This is where the **machine scope** of the Step board lives: the prototype has no live machine page, and the `machine` screen is a Setup screen (rule 1).

Order, in one `<PartsLive>`:

1. **Runner board** (normal pane): `<StepBoard scope="runner" subject={runner from the address} id="classic-runner">`.
2. **Machine board** (normal pane, `headingLevel={2}`): `<StepBoard scope="machine" subject={the runner's machine} id="classic-machine">`: one lane per runner of the machine. The lane of the runner shown above has `bg-2` and the `info` bar at its left. A lane heading is a link to that runner.

Desktop:

```
Machines › Runner   The jobs of one runner, each in its step. Nothing to configure here.
┌─ ¹ Where the jobs are ─────────────────────────────── [Board|Tree|Table] [‖ Pause] ────┐
│▌build-linux-01-2: 1 running, 0 waiting, 3 finished                                      │
│ Queued 0 │ Finding 0 │ Waiting for room 0 │ Starting 0 │ Running 1          │ Finished 3 │
│          │           │                    │            │ ● unit (node 24)   │ ✓ lint     │
│          │           │                    │            │ running 2 min 42 s │ succeeded  │
└────────────────────────────────────────────────────────────────────────────────────────┘
┌─ ² Where the jobs are ─────────────────────────────────────────────────────────────────┐
│▌build-linux-01: 4 running, 3 waiting, 12 finished                                       │
│ Queued 0 │ Finding 0 │ Waiting for room 3 │ Starting 1   │ Running 3        │ Finished 12│
│ build-linux-01-1                          │ ◔ typecheck  │                  │ ✓ 3        │
│▌build-linux-01-2                          │              │ ● unit (node 24) │ ✓ 3        │
│ build-linux-01-3                          │              │ ● build          │ ✓ 2        │
│ build-linux-01-5 ──────────────────────────────────────────────────────────────────────│
│ Not on a runner yet   │ ◷ e2e ◷ lint ◷ deploy check                                     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

Phone: the two panes stacked, each in the part's phone form; in the machine board each lane is a fold whose summary is the lane's status line.

```
Machines › Runner
┌─ ¹ Where the jobs are ───────────┐
│▌build-linux-01-2: 1 running, ... │
│ Running 1                        │
│ ● unit (node 24)                 │
│ running 2 min 42 s on ...        │
│ Finished 3  ✓ ✓ ✓                │
└──────────────────────────────────┘
┌─ ² Where the jobs are ───────────┐
│▌build-linux-01: 4 running, ...   │
│ ▸ build-linux-01-1  ◔ 1          │
│ ▾▌build-linux-01-2  ● 1          │
│ ▸ build-linux-01-3  ● 1          │
│ ▸ Not on a runner yet  ◷ 3       │
└──────────────────────────────────┘
```

### 3.11 ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

Five normal panes in the order of the brief, in a measure of 12 columns. Every choice applies at once and is saved; there is no Save button and no primary button on this page. The mark of the choice in force is always the glyph `●` and the word `ux.current`, never colour alone.

1. **Layout** (pane title `ux.layout.title`, help as the first line): one card per layout of `data.layouts`, `auto-fit` columns of at least 280 px (four across at 1300 and wider, three at 1024, two at 768, one on a phone). A card is a button (`aria-pressed`):
   - A **preview**, 280 by 120 px at most, `bg-0` with a 1 px `divider` border, drawn with boxes in the current theme's variables, no text: a 6 px header bar in `bg-1`; then the mark of that layout in three or four blocks. Classic: two thin menu lines, the second with a short `info` stroke, and two outlined boxes side by side with a short stroke breaking their top border. Draw the other eight plainly from their descriptions (one row of blocks for a strip, a ring for the radar, six columns for the gate board, and so on); a block uses only `bg-1`, `bg-2`, `divider`, `accent`, `info`.
   - Under it the name, 14 px weight 700; the description, 12 px `text-2`, two lines at most.
   - The current card: 1 px `accent` border, and `● Current` in `accent` at the right of the name. Others: `divider` border; on hover and focus `border`.
   - Choosing a card switches the layout and stays on Settings > UX.
2. **Theme** (title `ux.theme.title`, help): a list, one row per theme, the first row is `Classic (Default)` (the layout name and `ui.review.themeDefaultSuffix`), then the twelve of `THEMES` in order. Rows sit in two columns at ≥ 1024 px, one under it. A row: the theme name at the left (14 px); at the right a **swatch pair**, two buttons labelled `ux.sides.dark` and `ux.sides.light`. A swatch is 112 by 40 px, filled with that side's `bg-0`, a 1 px border in that side's `border`, and holds, in that side's own colours, the letters `Aa` in `text` and four 10 px squares: `accent`, `ok`, `waiting`, `problem`. The side label is under the swatch, 12 px `text-2`. The swatch in force has a 2 px `focus` outline with 2 px offset and `●` before its label with the word `ux.current`. Choosing a swatch sets the theme and the mode to that side at once.
3. **Graphs** (label, help): a two-part segmented control from `ux.graphs.choices`; beside it a sample meter of ten cells drawn in the chosen style (blocks `█▒` or dots `⣿⣀`).
4. **Text size** (label, help): a stepper: a `−` button, the value as percent (`fmt.percent`), a `+` button; steps of 10 from 80 to 150; the value applies to the root font size. Beside it one sample line: the product name at the new size.
5. **Mode** (label, help): a three-part segmented control from `ux.mode.choices`.

On a phone Graphs, Text size and Mode are three panes one under another; at ≥ 1024 px they sit three abreast (4 | 4 | 4).

Desktop:

```
┌─ ¹ Layout ─────────────────────────────────────────────────────────────────────────────┐
│ How the console is arranged. The choice is saved at once.                               │
│ ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐     │
│ │ ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ │ │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │ │ ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ │ │ ▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁▁ │     │
│ │ ── ═            │ │ ░░ ░░ ░░ ░░      │ │ ████████████     │ │ ▌▌▌▌▌▌           │     │
│ │ ┌─ ─┐ ┌─ ──┐    │ │ ▒▒▒▒▒▒▒▒▒▒       │ │ ▢ ▢ ▢ ▢ ▢        │ │ ┌──────────┐     │     │
│ └──────────────────┘ └──────────────────┘ └──────────────────┘ └──────────────────┘     │
│ Classic   ● Current   Bulletin             Mission Control      Phosphor                │
│ The current layout    A dial-up board:     One status sentence  An old terminal: ...    │
│ of the console: ...   ANSI blocks, ...     ...                                          │
│ (five more cards)                                                                       │
└────────────────────────────────────────────────────────────────────────────────────────┘
┌─ ² Theme ──────────────────────────────────────────────────────────────────────────────┐
│ The colours of the console. The choice is saved at once.                                │
│ Classic (Default)   [Aa ■■■■] [Aa ■■■■]      Solarized          [Aa ■■■■] [Aa ■■■■]      │
│                     ● Current   Light                           Dark      Light         │
│ Phosphor            [Aa ■■■■] [Aa ■■■■]      Nord               [Aa ■■■■] [Aa ■■■■]      │
│ Tokyo Night         [Aa ■■■■] [Aa ■■■■]      Terminal Green     [Aa ■■■■] [Aa ■■■■]      │
│ ...                                                                                     │
└────────────────────────────────────────────────────────────────────────────────────────┘
┌─ ³ Graphs ────────────────┐ ┌─ ⁴ Text size ─────────────┐ ┌─ ⁵ Mode ──────────────────┐
│ How charts are drawn ...  │ │ How big the text is ...   │ │ System follows your ...   │
│ [Blocks|Dots]  █████▒▒▒▒▒ │ │ [−] 100% [+]              │ │ [System|Dark|Light]       │
└───────────────────────────┘ └───────────────────────────┘ └───────────────────────────┘
```

Phone:

```
┌─ ¹ Layout ───────────────────────┐
│ How the console is arranged. ... │
│ ┌──────────────────────────────┐ │
│ │ (preview 120 high)           │ │
│ └──────────────────────────────┘ │
│ Classic              ● Current   │
│ The current layout of the ...    │
│ ┌──────────────────────────────┐ │
│ │ (preview)                    │ │
│ └──────────────────────────────┘ │
│ Bulletin                         │
└──────────────────────────────────┘
┌─ ² Theme ────────────────────────┐
│ Classic (Default)                │
│ [Aa ■■■■]      [Aa ■■■■]         │
│ ● Current Dark Light             │
│ Phosphor                         │
│ [Aa ■■■■]      [Aa ■■■■]         │
└──────────────────────────────────┘
┌─ ³ Graphs ───────────────────────┐
┌─ ⁴ Text size ────────────────────┐
┌─ ⁵ Mode ─────────────────────────┐
```

The Phosphor row in the Theme list is the theme. The layout card named Phosphor is the layout. They never share a row or a mark; when the Phosphor layout is current its own theme row reads `Phosphor (Default)` and comes first.

## 5. Type

One family, as shipped: monospace everywhere. No second face.

- **Stack:** `"JetBrains Mono Variable", ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, "Liberation Mono", monospace` (the package already ships JetBrains Mono Variable). Numbers are tabular by nature; set `font-variant-ligatures: none`.
- **Scale** (px, at text size 100%; all in `rem` so Text size scales them):

| Step | Size | Weight | Line height | Used for                                            |
| ---- | ---- | ------ | ----------- | --------------------------------------------------- |
| xs   | 12   | 400    | 16          | pane numbers, notes, column heads, footers, keycaps |
| sm   | 14   | 400    | 20          | body, tables, menus, buttons, chips (the default)   |
| md   | 16   | 400    | 24          | a status line, a wizard result on a phone           |
| lg   | 18   | 700    | 24          | page title, a wizard result                         |
| xl   | 22   | 700    | 28          | tile values on a phone                              |
| xxl  | 28   | 700    | 32          | tile values from 768 px                             |

- **Weights:** 400 and 700 only. 700 marks a name (machine, job, pane title, the current menu item).
- **Case:** as the data writes it. Never upper case by CSS, never letter spacing. Column heads are 12 px `text-2` in the data's own case.
- **Links:** `accent` text with a 1 px underline 2 px below; in tables a name link is `text` weight 700 and gains the underline on hover and focus.
- Lines of prose are at most 80 characters wide (`max-width: 80ch`).

## 6. Space and shape

- **Spacing scale:** 4, 8, 12, 16, 24, 32, 48 px. Inside a pane: 16 px padding (12 on a phone). Between panes: 16 px. Between a tool line and its pane: 12 px. Table rows: 36 px high on desktop (8 px cell padding), 44 px for any row that is itself a control on a phone.
- **Grid:** 12 columns, 16 px gutter; 6 columns at 768; 1 column under 768. Measure 1760 px at most, centred.
- **Corners:** 0 everywhere. No rounded corner in this layout.
- **Borders:** 1 px. `divider` for panes, table rules, the header and foot lines. `border` for controls (inputs, plain buttons, chips, keycaps). A state colour only on a lead pane, a danger button and a row bar (2 px, left).
- **No shadow, no gradient, no backdrop.**
- **Buttons:** 32 px high on desktop, 44 px on a phone, 16 px side padding. Primary: `accent` fill, `on-accent` text, weight 700, no border. Plain: `bg-1` fill, 1 px `border`, `text`. Text button: no box, `accent` text. Danger: 1 px `problem` border, `problem` text. Disabled: `text-3` text, 1 px `divider` border, no fill, `aria-disabled` with its reason as the description.
- **Chips and segmented controls:** 28 px high (40 on a phone), 1 px `border`; chosen: `bg-2` fill, `text` weight 700 and a `✓` before the word for a toggle chip; a segmented control marks the chosen part with `bg-2` and a 2 px `info` line under it.
- **Inputs:** 32 px high, `bg-0`, 1 px `border`; a `/` or `❯` prompt glyph inside at the left in `text-3`.
- **Box-drawing characters:** only inside the shared parts and in meters. The pane border is a CSS border.
- **Density:** medium. A 900 px tall window at 1300 px shows on Overview: the frame, Needs you, the tiles and the top of the board.

## 7. Decoration and terminal feeling

Allowed, and how much:

- **Pane title in the border** with its number: on every pane. This is the signature.
- **Prompt glyph `❯`:** in the command field, before every `crsp` command, in the command box of the wizard. Always `accent`.
- **Keycaps** in the foot bar and the command field.
- **Block meters** (`█` full, `▒` empty, ten cells; the half cell `▌` for a remainder of half a cell or more): for pool size, CPU and memory, savings. The full cells take the tone colour: `ok` under the budget, `waiting` from 85% of the budget, `problem` over it; the number always follows the meter, so colour is never alone. With Graphs set to Dots the cells are `⣿` and `⣀`.
- **Caret `▍`:** one, only on the thing that works now (the active wizard row, the busy button, the loading line). It blinks at 1000 ms as shipped.
- **Focus:** a 2 px `focus` outline with 2 px offset on every control; the shipped scan line on the focused table row is kept as a `bg-2` row backing.
- Not allowed: glow, gradients, scan lines over the page, ANSI colour bars, ASCII art, pane borders in decorative colours, more than one caret on a screen.

## 8. Motion

| Event                                   | What moves                                         | Duration          | Reduced motion   |
| --------------------------------------- | -------------------------------------------------- | ----------------- | ---------------- |
| A job changes step (in the Step board)  | the part moves the card; Classic adds nothing      | the part's, < 600 | the part's swap  |
| A live number changes (a tile, a count) | the value swaps; a 150 ms `bg-2` backing fades out | 150 ms            | swap, no backing |
| A pane folds or unfolds                 | height                                             | 120 ms            | swap             |
| The `Why` line opens                    | height                                             | 120 ms            | swap             |
| The palette or the Menu sheet opens     | opacity                                            | 100 ms            | swap             |
| Work runs (wizard, busy button)         | the caret blinks                                   | 1000 ms steps     | a still caret    |
| Hover and focus                         | colour                                             | none (instant)    | the same         |

Nothing else moves. No entrance animation of a page.

## 9. States

Colour is never alone: each state is a glyph, a word from the data, and a colour role.

| State           | Glyph       | Word (field)                                                                  | Colour role                            |
| --------------- | ----------- | ----------------------------------------------------------------------------- | -------------------------------------- |
| running         | `▶`         | `ui.jobState.running`; machine `ui.machineState.busy`                         | `note`                                 |
| starting        | `◔`         | `ui.jobState.starting`                                                        | `note`                                 |
| waiting         | `◷`         | `ui.jobState.queued`, `ui.jobState.reserved` (`◆`); `ui.shell.needsYou`       | `waiting`                              |
| problem         | `✕`         | `ui.jobState.failed`, `timed_out`, `lost`; `ui.severity.problem`              | `problem`                              |
| done            | `✓`         | `ui.jobState.succeeded`; machine `ui.machineState.online`                     | `ok`                                   |
| cancelled, off  | `○`         | `ui.jobState.cancelled`; `ui.poolOff`                                         | `text-2`                               |
| offline         | `○`         | `ui.machineState.offline`                                                     | glyph and word `text-3`, name `text-2` |
| not taking jobs | `◷`         | `ui.machineState.drained`                                                     | `waiting`                              |
| paused          | `‖`         | `ui.graph.live.paused` beside the Pause button (the part draws it)            | `waiting`                              |
| empty           | `✓` or none | the section's `empty` sentence, in a folded pane                              | `text-2`                               |
| loading         | `▍`         | `ui.busy.loading` as one line where the content will be                       | `text-2`                               |
| error           | `✕`         | the state's own sentence (the wizard's failed line) and `ui.actions.tryAgain` | `problem`, lead pane border            |

Inside the shared parts the parts' own glyphs stand (`●` running, `◷` waiting, `✕` problem, `✓` done, `○` off, `◔` time). Classic uses `▶` for running outside the parts because the shipped chart does; the word is the same, so the two never disagree in words.

Tone to role, for tiles (`Tone`): `ok` to `ok`, `info` to `note`, `warn` to `waiting`, `problem` to `problem`, `off` to `text-2`, `time` and `money` to `info`.

## 10. Default theme: Classic (Default)

The shipped console's colours (the Dracula family on a black page), with two changes: `info` is the pink of the current-place underline, and `problem` is lightened to pass on its tint. The file is `src/layouts/classic/theme.ts`.

| Variable         | Dark      | Light     |
| ---------------- | --------- | --------- |
| `--t-bg-0`       | `#000000` | `#ebe8f5` |
| `--t-bg-1`       | `#0a0a0a` | `#f6f4fc` |
| `--t-bg-2`       | `#2b2e40` | `#d6cff0` |
| `--t-text`       | `#f8f8f2` | `#1c1930` |
| `--t-text-2`     | `#b4bce0` | `#423c6a` |
| `--t-text-3`     | `#9099c2` | `#544e7c` |
| `--t-border`     | `#6c7cb0` | `#625b9c` |
| `--t-divider`    | `#272c3c` | `#cac6df` |
| `--t-accent`     | `#50fa7b` | `#14652a` |
| `--t-on-accent`  | `#000000` | `#ffffff` |
| `--t-ok`         | `#50fa7b` | `#14652a` |
| `--t-ok-bg`      | `#142c1a` | `#dbe4e3` |
| `--t-waiting`    | `#f1fa8c` | `#6b5a00` |
| `--t-waiting-bg` | `#2a2c1c` | `#e5e2de` |
| `--t-problem`    | `#ff6e6e` | `#b01e3c` |
| `--t-problem-bg` | `#2c1515` | `#eedae5` |
| `--t-note`       | `#8be9fd` | `#0a6a85` |
| `--t-note-bg`    | `#1c292c` | `#dae3ee` |
| `--t-info`       | `#ff79c6` | `#a3146f` |
| `--t-focus`      | `#8be9fd` | `#0a6a85` |

Contrast (WCAG 2 ratio, computed; text needs 4.5, control edges and the focus ring need 3):

| Pair                  | Dark | Light |
| --------------------- | ---- | ----- |
| text on bg-0          | 19.7 | 14.1  |
| text on bg-1          | 18.6 | 15.6  |
| text on bg-2          | 12.6 | 11.4  |
| text-2 on bg-0        | 11.2 | 8.3   |
| text-2 on bg-1        | 10.6 | 9.2   |
| text-2 on bg-2        | 7.2  | 6.7   |
| text-3 on bg-0        | 7.5  | 6.3   |
| text-3 on bg-1        | 7.1  | 7.0   |
| accent on bg-0        | 15.3 | 5.9   |
| accent on bg-1        | 14.4 | 6.6   |
| on-accent on accent   | 15.3 | 7.2   |
| ok on bg-0            | 15.3 | 5.9   |
| ok on bg-1            | 14.4 | 6.6   |
| ok on ok-bg           | 10.9 | 5.5   |
| waiting on bg-0       | 18.8 | 5.6   |
| waiting on bg-1       | 17.7 | 6.2   |
| waiting on waiting-bg | 12.7 | 5.3   |
| problem on bg-0       | 7.7  | 5.6   |
| problem on bg-1       | 7.3  | 6.2   |
| problem on problem-bg | 6.3  | 5.1   |
| note on bg-0          | 15.2 | 5.1   |
| note on bg-1          | 14.3 | 5.6   |
| note on note-bg       | 10.8 | 4.7   |
| info on bg-0          | 8.8  | 6.0   |
| info on bg-1          | 8.3  | 6.7   |
| info on bg-2          | 5.6  | 4.9   |
| accent on bg-2        | 9.8  | 4.8   |
| border on bg-0        | 5.1  | 5.0   |
| border on bg-1        | 4.9  | 5.5   |
| focus on bg-0         | 15.2 | 5.1   |
| focus on bg-1         | 14.3 | 5.6   |
| text on ok-bg         | 14.0 | 13.2  |
| text on waiting-bg    | 13.4 | 13.2  |
| text on problem-bg    | 16.1 | 12.8  |
| text on note-bg       | 14.0 | 13.2  |

Derived colours (no literal in CSS): a row backing on hover is `color-mix(in srgb, var(--t-bg-2) 50%, var(--t-bg-1))`; a disabled fill is none; the note backing is `--t-note-bg`; meter empty cells are `--t-text-3`.

## 11. What the coding agent must check by eye

1. Put the shipped console and Classic side by side at 1300 px on Overview and on Pool > Jobs. A person who knows the shipped console must say "the same app, tidier". If it reads as a new product, it is wrong.
2. From the top of the window to the first pane: 160 px on desktop at most, 124 px on a phone. Measure it.
3. Overview at 1300 by 900: `Needs you`, the six tiles and the top of the board are all visible without scrolling. At 1920 the page does not leave a blank third at the right.
4. Pane titles sit on the border line, with the border visibly broken behind them, in dark and light and in two other themes (one dark, one light). No border line runs through a title.
5. Only a pane that holds a waiting or problem state has a coloured border. Count the coloured borders on each screen: at most one.
6. The pink underline (`info`) is under the current area and the current sub-page, and nowhere else as decoration.
7. One primary (green) button per page at most; none on Settings > UX, run and runner.
8. The machine page: the index follows the scroll, and a click on it lands the pane title under the frame, not behind it. On a phone the jump list does the same.
9. The wizard in first-run, running, done, failed, and done after a reload: later steps cannot be focused or pressed; Stop is there only while running; the busy button is disabled and has the caret; done shows the result line.
10. Setup screens (machines, machine, repositories, add-machine) show no job name, no queue and no live load. Pool screens show no setting control.
11. Nothing twice on a screen: no machine cards under the Pool tree, no running names on the Overview machine cards, Machines and Running on Pool > Overview are folded.
12. 360 and 393 px: no sideways scroll on any of the eleven screens; every control is at least 40 px high; the foot bar and the action bar do not cover the last row of a page (add bottom padding equal to their height).
13. Settings > UX: switching the layout card, a swatch, the graphs, the text size and the mode each change the page at once, and the `● Current` mark moves. The Phosphor theme row and the Phosphor layout card are not confused.
14. Text contrast: check `text-3` on `bg-1` and the state colours on their tints in each theme you screenshot; the default theme's numbers are in section 10.
15. Reduced motion: the caret is still, nothing slides.
