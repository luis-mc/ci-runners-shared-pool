# Broadsheet: design sheet

Design: Fable 5.2 · Code: Sonnet 5.5 · Task LOOK79 · for `src/layouts/broadsheet/`

## 1. Name, slug, one line

- **Name:** Broadsheet. **Slug:** `broadsheet`.
- **One line:** the pool is today's newspaper: a masthead, a lead story that says the one thing that matters now in a real headline, columns of stories ranked by importance, and the numbers in small-print tables at the back, set off the wire in monospace.
- **What the person feels:** an editor has already read the pool for them. The biggest type is the most important fact; what is small can wait. It is calm, literate and a little proud.
- **Unmistakable at a glance because:** it is the only layout with a serif headline face, a centred masthead between double rules, and text columns separated by hairline column rules instead of cards. Its lead mode is light (newsprint); its dark mode is the night edition.
- **Range:** serious 8 of 10; vintage 8 of 10. The costume is the printed page; the usability is today's (every headline is a link, every table sorts and restacks).
- **Not a copy:** no existing paper's masthead, blackletter nameplate, section names, colours or page furniture are used. The conventions (masthead, ears, dateline, kicker, headline, deck, byline, column rules, agate tables, folio line) belong to the trade.

How it differs from the nine layouts of round three (looked at in the running prototype at 390 and 1300 px): all nine are dark-first, monospace only, and built from panes, cards or a map. None ranks content by headline size, none uses a serif, none uses multi-column text or leader-dot tables, none leads in light mode. Against the other seven new directions: Blueprint is line work on blue with dimensions; Ledger is one narrow receipt roll; Sheet is a spreadsheet grid; Broadsheet is the only editorial page.

### The four complaints, answered

| Complaint            | Answer                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flat or boxy         | No boxes at all except notices. Stories are separated by rules of three kinds and by white space; hierarchy is headline size (five steps).              |
| Hard to scan         | The lead story is what needs the person, as a headline of up to 44 px. The eye reads top left to bottom right in falling importance.                    |
| Too dense, too empty | Columns: 1, 2, 3, 4 or 6 by width, so a wide window is filled with stories and a phone is one column. Small-print tables are dense where density helps. |
| Not premium          | Two faces used strictly (serif says, monospace measures), ink on paper with one spot colour, real typographic rules.                                    |

### Why a second face

The brief allows a second face only when argued. The argument: this layout's whole idea is that **importance is typographic**. A monospace cannot make a headline that reads as a headline at 44 px and a caption at 12 px on the same page; a serif can, and it is what makes the page a newspaper in two seconds. The terminal stays in everything that is data: every number, name, state, table, command, control and menu item is monospace, as copy off a wire. The serif is used for exactly three things (masthead, headlines, decks) and is a system stack: nothing is downloaded.

## 2. The frame

From the top:

1. **Folio line** (one line, 28 px, monospace 12 px, `--t-text-2`, hairline under it): at the left the place (`nav.place.words`); in the centre `ui.asOfLabel` and the data time; at the right the page number as `nav.place.realPath` and the mode glyph. On every screen.
2. **Masthead:** the product name (`nav.header.product`) centred, serif, uppercase, tracked, between a **double rule** above and below (a 3 px line and a 1 px line, 3 px apart). Left **ear** (a small bordered note beside the nameplate): pool status with its glyph (`nav.header.status`) and the live state (`nav.header.live`). Right ear: the user (`nav.header.login`, `nav.header.role`) and the Needs you count (`ui.shell.needsYou` and the number, with `◷`), a link to the lead story on Overview. The masthead is full size on Overview only; on every other screen it is the **running head**: one line, product name left in serif 18 px, the ears as plain text at the right, one double rule under it.
3. **Section index** (the area menu): one row under the masthead between two hairlines: the seven areas in monospace 13 px uppercase, spaced evenly across the measure, separated by `·`. Current: weight 700, a 3 px `--t-accent` bar over it (hanging from the hairline), `aria-current="page"`. Inert: `--t-text-3`, `aria-disabled="true"`, dotted underline.
4. **Sub-section row** (the sub-pages): under the index, monospace 13 px in sentence case, left aligned, items separated by `|`; current is underlined 2 px `--t-accent` with `aria-current`; `aria-label` is `nav.subLabel`.
5. **The page:** a column grid (see the table). Every story sits in whole columns. Column rules: 1 px `--t-divider` vertical lines in the gutters between columns that hold different stories.
6. **Wire desk** (the command line): a strip pinned to the bottom of the window from 1024 px: at the left the prompt `crsp ❯ ▌` with the placeholder `ui.shell.commandsSearch` (focus with `/` or `Ctrl+K`; it is the palette, opening upward as a list titled `ui.shell.commandsTitle`); at the right the key hints (`nav.keys`) set as a line of classifieds: key in bold monospace, label after it, items separated by `·`. A 3 px rule over the strip. The centre 420 px stays free for the shell's review bar.
7. **Status line:** the folio line and the ears are it. Nothing is said twice.
8. **Breadcrumb** (`nav.trail`, when present): above the headline, as a kicker line with `›` between items.

### The story (the one section pattern)

Every section of every screen is a **story**:

```
▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔   ← story rule (thick 3 px + hairline, the "Oxford rule")
QUEUE PLAN · 7                    ← kicker: section title and count, mono 12 px uppercase 700
Seven jobs wait; five need you    ← headline: serif (only when the data has a sentence for it)
crsp job list --state queued ──   ← byline: the cli string, mono 12 px text-3, when present
body: table, list, text
```

- **Kicker** is always there: the section title (a real heading, `h2`) and its count after `·`.
- **Headline** exists only where the data already holds a sentence or a leading figure for the section (the needs-you sentence, Best next change's line, a status line of a board, a tile's number). Where it does not, the kicker is the head and the body follows directly. The layout never writes a headline of its own.
- **Byline** is the `cli` string of the section, when it has one.
- A story that holds a problem or needs you: its story rule is drawn in the state colour and the kicker carries the glyph and word (`✕ Problem`). Nothing else changes.
- Stories in one column are separated by 24 px and the next story rule; no boxes.
- **Notice:** the one boxed element: a 1 px `--t-border` frame with a 3 px top line, used for things that must not be read past: a destructive section, the wizard's command, the sticky action bars.

### Frame by width

| Width   | Columns | Measure              | Masthead                                             | Menu                                                             | Wire desk                                                         |
| ------- | ------- | -------------------- | ---------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| 360/393 | 1       | full, 16 px margins  | running head on every screen: two lines              | one `Menu` button (`ui.shell.menuHere`: current area), 44 px     | a 44 px `❯` button beside Menu opens the palette; keys behind `?` |
| 768     | 2       | full, 24 px margins  | full on Overview (ears under the name), else running | index row (wraps to two lines if needed, 44 px targets), sub row | not pinned: closes the page as its last strip                     |
| 1024    | 3       | full, 32 px margins  | full on Overview with ears at the sides              | index row, sub row                                               | pinned, keys without labels (labels on focus)                     |
| 1300    | 4       | 1236 px              | as 1024                                              | as 1024                                                          | pinned, full                                                      |
| 1920    | 6       | max 1680 px, centred | as 1024                                              | as 1024                                                          | pinned, full, on the measure                                      |

Gutters: 24 px (32 px from 1300). Beyond 1680 px the paper's margins show on both sides: plain `--t-bg-0`.

### Wireframe, desktop (1300), Overview

```
 Overview                    Data as of 2026-11-29 14:32                      /  ◐
 ══════════════════════════════════════════════════════════════════════════════════
 ┌───────────────────┐                                        ┌──────────────────┐
 │✓ 4 of 5 machines  │   C I   R U N N E R S   S H A R E D    │ demo-admin admin │
 │  online           │              P O O L                   │ ◷ Needs you 2    │
 │● live updates     │                                        └──────────────────┘
 └───────────────────┘
 ══════════════════════════════════════════════════════════════════════════════════
 ▀▀▀▀▀▀▀▀
 OVERVIEW  ·  SETUP  ·  POOL  ·  DOCTOR  ·  ANALYTICS  ·  SETTINGS  ·  HELP
 ──────────────────────────────────────────────────────────────────────────────────
 (sub-section row, when the area has one)

 col 1            │ col 2            │ col 3            │ col 4
 stories…         │                  │                  │

 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 crsp ❯ ▌ Search areas, items…        (review bar)       / search · Enter open · ? keys · j / k Move
```

### Wireframe, phone (360)

```
┌──────────────────────────────────┐
│ Pool > Jobs      14:32  /pool/… │  folio, 12 px
│ CI Runners Shared Pool           │  running head, serif 18
│ ✓ 4 of 5 online ● live  ◷ 2      │
│══════════════════════════════════│
│ [ Menu: Pool            ▾ ][ ❯ ] │  44 px
│──────────────────────────────────│
│ KICKER · 7                       │
│ Headline in serif, 24 px, up to  │
│ three lines                      │
│ deck in serif italic 16 px       │
│ body, one column                 │
│ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │
│ NEXT STORY                       │
│        (64 px for review bar)    │
└──────────────────────────────────┘
```

The Menu sheet (phone): the section index as a contents list: each area a 48 px row with a leader of dots to its number (`Pool ............ 3`); the current area is open with its sub-pages indented under it; inert items in `--t-text-3`; a close button (`ui.shell.menuClose`); focus trapped, returned to the Menu button.

## 3. Every screen

Words: every visible word comes from `data` and `ui`; a headline is always a sentence or figure the data already holds. Uppercase and small caps are CSS only.

Sample values in the wireframes (names, numbers, sentences) only show the shape; the data decides what is written. A word in a wireframe that the data does not hold is never to be typed into the layout.

Each screen has a **page head**: the page title as a kicker-sized section name with a thick rule (`POOL`), the lead sentence as the deck in serif italic, the page `cli` as the byline. On Overview the lead story replaces it.

### 3.1 overview (Overview `/`, kind overview)

The front page. Order of importance:

1. **Lead story** (spans 3 of 4 columns; 4 of 6 at 1920): kicker `ui.sections.needsYou` and the count; **headline** = the sentence of the first needs-you item, serif 44 px (36 at 1024, 28 at 768, 24 on a phone), a link; its action as the one accent button under it (`Open`). Under the headline, in two sub-columns, the remaining needs-you items and the doctor findings as **briefs**: each a severity slug (`✕ PROBLEM`, `◷ NEEDS YOU`, `● NOTE`), a serif 18 px title, the sentence in monospace 14 px, and its action as a text button. When nothing needs the person the headline is `ui.empty.needsYou` with `✓`, the deck is the pool status (`nav.header.status`), and there is no button.
2. **The numbers** (kicker `ui.sections.pool`; right column beside the lead, a tall narrow story): the four count tiles and the two savings tiles as an agate list with leader dots: `Running ............ 8`, numbers in monospace 20 px 700; each line is the tile's link; the tile's small text under savings in 12 px.
3. **Where the jobs are** (full width): the **Step board**, scope `overview`, framed as a boxed table: kicker from the part's title, the part's view switch at the right of the kicker line.
4. **Machines** (full width, the standings): one table, a row per machine: name (serif 16 px 600), state word and glyph, CPU and memory as halftone bars (section 7) with their numbers, what runs, and the link. This is the only place machines appear on the page. From 1300 px it is one table across; at 768 and 1024 two machines per row as short blocks; one per row on a phone.
5. **Best next change** (one column): kicker; headline = the change's line in serif 20 px; the saving as the deck; the link.
6. **Next to start** (one column): three agate lines: glyph, job, status, time; link.
7. **Routing labels** (one column): labels as a comma-set run of monospace text, each a link-like chip with a hairline under it; link.
8. **Jobs over time** (full width, the back of the page): the timeline as the chart of the day: one row per slot and the waiting row, spans drawn in halftone by state, the now line a solid 1 px rule with the time set on it; scroll buttons and "Show as table" in the kicker line.

At 1300: row A = lead (3) + numbers (1); row B = board (4); row C = machines (4); row D = best next (1) + next to start (1) + routing (2); row E = timeline (4).

```
DESKTOP 1300
 NEEDS YOU · 6                                              │ THE POOL
 build-linux-03 is offline since                            │ Running ............. 8
 2026-11-28 22:14. Open it to                               │ Starting ............ 1
 bring it back.                         (serif 44)          │ Queued ............. 11
 [ Open ]                                                   │ No runner fits ...... 5
 ✕ PROBLEM                    │ ◷ NEEDS YOU                 │ ─────────────────────
 build-linux-02 is over its   │ octo/infra waits for a      │ Minutes saved today
 load budget                  │ runner with the label       │ ............... 1 384
 Its load is 91%, its budget  │ pool-infra. Open the…       │ Money saved today
 is 75%…      Stop new jobs › │                     Open ›  │ .............. $11.07
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 WHERE THE JOBS ARE                                            Board | Tree | Table
 ┌ Queued ─ Finding a runner ─ Waiting for room ─ Starting ─ Running ─ Finished ┐
 │ (Step board, overview scope)                                                 │
 └──────────────────────────────────────────────────────────────────────────────┘
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 MACHINES · 5                                                    crsp machine list ──
 build-linux-01  ✓ Online          CPU ▓▓▓▓▓▓░░░░ 62%   Mem ▓▓▓▓▓▓░░░ 14.9 of 24 GiB   typecheck, unit… ›
 build-linux-02  ✕ over its budget CPU ▓▓▓▓▓▓▓▓▓┃ 91%   Mem ▓▓▓▓▓▓▓▓░ 18.2 of 20 GiB   lint, migrations… ›
 build-linux-03  ○ Offline         CPU ·········· not known                              ›
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 BEST NEXT CHANGE · 5 │ NEXT TO START · 3   │ ROUTING LABELS · 6
 Jobs wait a median   │ ▶ e2e (chromium)    │ pool-main, linux, pool-infra, windows…
 of 4 min for a slot… │   starting … 14:33  │
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 JOBS OVER TIME                                          ◄  ►  Show as table
```

```
PHONE 360
 NEEDS YOU · 6
 build-linux-03 is offline
 since 2026-11-28 22:14. Open
 it to bring it back.     (serif 24)
 [ Open ]                  48 px, full width
 ✕ PROBLEM
 build-linux-02 is over its load budget
 Its load is 91%…
 Stop new jobs ›           44 px row
 ◷ NEEDS YOU …
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 THE POOL
 Running ................... 8
 Starting .................. 1     44 px lines
 …
 ▔▔ WHERE THE JOBS ARE (part, phone form)
 ▔▔ MACHINES · 5 (one block each: name, state, two bars)
 ▔▔ BEST NEXT CHANGE · NEXT TO START · ROUTING LABELS
 ▔▔ JOBS OVER TIME (table form by default under 600 px)
```

### 3.2 machines (Setup > Machines, kind setup)

The register: ONE list, nothing live. Page head, then one story.

- Kicker `MACHINES · 5`, byline `crsp machine list`, the primary `Add a machine` (accent) at the right of the kicker line from 768 px; a full-width 48 px button after the list on a phone.
- A tools line: search box (a hairline-underlined field with `/` before it), state chips (toggle buttons in monospace 12 px: hairline box at rest; `--t-bg-2` fill and 700 when on, `aria-pressed`), the count text at the right.
- The list, an agate table with the data's columns: Machine (name in serif 16 px 600, the only serif in the table), System, Pool (two halftone bars, CPU over memory, numbers at the right, `row.pool` words under), Load budget, State (glyph and word), and the action `Change the pool size` as a text link at the row end. Rows 56 px, hairline between rows, header in 12 px uppercase with a 1 px `--t-border` line under it and a thick rule over it.
- No job, queue, slot use or load-now (rule 1). No machine cards (rule 2).

```
DESKTOP
 SETUP ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 Machines, runners and sizes. Change things here.            (deck, serif italic)
 MACHINES · 5      crsp machine list ──                               [ Add a machine ]
 / Search machines______   Online 3 │ Finishing jobs 0 │ Not taking jobs 2      5 machines
 ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 MACHINE         SYSTEM        POOL                           LOAD BUDGET      STATE
 ─────────────────────────────────────────────────────────────────────────────────
 build-linux-01  Linux amd64   CPU ▓▓▓▓▓░░░ 5 of 8            CPU 60% Mem 85%  ✓ Online      Change the pool size ›
                               Mem ▓▓▓▓▓░░░ 14 of 24 GiB
 build-linux-03  Linux amd64   ········ not set               …                ○ Offline     Change the pool size ›
```

```
PHONE
 SETUP ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 deck
 MACHINES · 5
 / Search machines____________
 Online 3 │ Finishing 0 │ Not taking 2
 ───────────────────────────────
 build-linux-01          ✓ Online
 Linux amd64
 CPU ▓▓▓▓▓░░░ 5 of 8
 Mem ▓▓▓▓▓░░░ 14 of 24 GiB
 Load budget  CPU 60% · Memory 85%
 Change the pool size ›           44 px
 ───────────────────────────────
 [ Add a machine ]                48 px
```

### 3.3 machine (Setup > Machines > one machine, kind setup)

A long read, laid out as a feature with a contents column.

- **Head:** breadcrumb kicker; the machine name as the headline (serif 36 px; 24 on a phone); `machinePage.hint` as the deck; the stop action (`machinePage.stop`) as an outline button at the right.
- **Contents** (1024 px up: the first column, sticky; no visible heading, its accessible name is the machine name): the nine section titles as a numbered contents list with leader dots (`Facts ....... 1`), the one in view 700 with `▸` and `aria-current="true"`; choosing one scrolls to it. At 768: a two-line run of links under the head. Phone: a `<details>` whose summary is the current section's title.
- **Sections** fill the remaining columns (3 of 4; 5 of 6), each a story in the data's order: Facts, Uptime, Service, When it works, Backends, Budget and slots, Disk, Pool size, Remove crsp. Short sections (Facts, Service, Disk, Backends) pair up side by side in the remaining columns; forms (When it works, Budget and slots, Pool size) take 2 columns; Uptime takes all. Blocks by kind:
  - `facts`: agate list with leader dots.
  - `text`: monospace 14 px paragraph, max 68 characters; muted in `--t-text-2`.
  - `tiles`: figures: label in 12 px uppercase, number in monospace 20 px 700.
  - `table`: agate table; more than 10 rows: the rows flow into as many columns as the story has (a 50-row uptime table reads as 3 columns of rows at 1300, like a results table); on a phone 10 rows and the rest in a `<details>` whose summary is `+40` with the caption as its accessible name.
  - `choice`: radio rows 44 px, mark `( )` / `(•)`; help under.
  - `field`: label over a hairline-underlined input (1 px `--t-border` box on focus and on touch devices), unit after; help under; Pool size fields are followed by a halftone bar that follows the value.
  - `switch`: two words side by side, the chosen one 700 with a 2 px accent underline, `role="switch"`; its text after.
  - `check`: `[ ]` / `[x]`, label, help.
  - `button`: outline button; `danger` in `--t-problem`.
- **Remove crsp** is a notice (boxed, top line `--t-problem`).
- **Save bar** (`machinePage.saveBar`): a notice pinned above the wire desk when a value differs: `unsaved` text, `Cancel` outline, `Save` accent; while saving, Save is disabled and shows the busy word.
- Nothing live (rule 1).

```
DESKTOP 1300
 Machines › build-linux-02
 build-linux-02                                             [ machinePage.stop ]
 hint sentence as the deck
                  │ FACTS                        │ SERVICE
 ▸Facts ...... 1  │ System ....... Linux amd64   │ Service ...... running
  Uptime ..... 2  │ CPU .......... 6 cores       │ Starts ....... with the PC
  Service .... 3  │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
  When it… ... 4  │ UPTIME · 50
  Backends ... 5  │ 11-29 14:00 ✓ up   │ 11-28 20:00 ✓ up   │ 11-28 02:00 ✓ up
  Budget… .... 6  │ 11-29 13:00 ✓ up   │ 11-28 19:00 ✕ down │ …
  Disk ....... 7  │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
  Pool size .. 8  │ POOL SIZE
  Remove crsp  9  │ CPUs    5___ of 6      ▓▓▓▓▓▓▓▓▓▓░░
                  │ Memory  14__ GiB of 20 ▓▓▓▓▓▓▓▓░░░░
                  │ ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓
                  │ │ REMOVE CRSP   text                    [ Remove crsp ] │
                  │ └────────────────────────────────────────────────────────┘
 ┏━ You have unsaved changes ━━━━━━━━━━━━━━━━━━━━━━━━━━ [ Cancel ] [ Save ] ━┓
```

```
PHONE
 Machines › build-linux-02
 build-linux-02            (serif 24)
 hint
 [ machinePage.stop ]
 ▸ Facts                   (contents, folded)
 FACTS
 System ......... Linux amd64
 ▔▔ UPTIME · 50
 10 rows · ▸ +40
 …
 ▔▔ POOL SIZE
 CPUs  5___ of 6
 ▓▓▓▓▓▓▓▓▓▓░░
 ┏ unsaved ━ [Cancel] [Save] ┓  pinned above the review bar
```

### 3.4 pool (Pool > Overview, kind pool)

The live page: the city desk. Order:

1. **Page head** with the four count tiles set as a **score line** across the measure under the deck: `Running 8 · Starting 1 · Queued 11 · No runner fits 5`, numbers in monospace 20 px 700, each a link.
2. **The pool** (kicker `ui.sections.pool`; full width): one switch with two choices (`ui.steps.title`, `ui.graph.title`), remembered: the **Step board** scope `overview`, or the **Pool tree**. Both in one `<PartsLive>`. Framed as a boxed table; the part's Pause control sits at the right of the kicker line, and its lasting paused mark shows there. The part's side pane is used as is (a sheet under 1100 px).
3. **Queue plan** (3 of 4 columns): kicker and count; when rows need the person, a headline composed only of the data's own words is not available, so there is none: the kicker carries `◷ Needs you` and the number. Agate table (#, Job, Why it waits, Start, Machine and runner); a needs-you row has the waiting tint and `◷` with the words in its Why cell. Job links to the run board.
4. **Machines, live** (1 column beside it): a narrow list: name, state glyph and word, slots as words (`4 of 6`), and the `why` sentence in 12 px under a machine that takes no job.
5. **Running** (2 columns) and **Routing labels in use** (2 columns): agate tables; a label no runner carries shows `⊘` and its words in `--t-problem`. Running's empty state is its sentence in serif italic.

Rule 2 note for the coder: the board shows where each job stands; the Queue plan shows the order, forecast and planned place. Do not add tiles, counts or machine cards under the board.

```
DESKTOP
 POOL ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 What runs, what waits and why. Nothing to configure here.        crsp job list ──
 Running 8  ·  Starting 1  ·  Queued 11  ·  No runner fits 5
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 THE POOL    Where the jobs are | The pool as a map                      ❚❚ Pause
 ┌──────────────────────────────────────────────────────────────────────────────┐
 │ (Step board overview scope, or Pool tree with its pane)                      │
 └──────────────────────────────────────────────────────────────────────────────┘
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 QUEUE PLAN · 11 · ◷ Needs you 5                              │ MACHINES · 5
 #  JOB             WHY IT WAITS           START  MACHINE…    │ build-linux-01
 1  e2e (chromium)  waits for a slot       14:33  build-l… #2 │   ✓ Online · 5 of 8
 4  terraform plan  ◷ Needs you: no runner —      none yet    │ build-linux-02
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │   ✕ over budget · 4 of 6
 RUNNING · 8                           │ ROUTING LABELS IN USE│   Its load is 91%…
 typecheck  build-linux-01  ▶ 2 min 41 │ pool-infra ⊘ 5 · 0   │
```

```
PHONE
 POOL ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 deck
 Running ................... 8      (score line becomes four 44 px lines)
 ▔▔ THE POOL
 [ Where the jobs are | map ]  48 px
 ❚❚ Pause
 (part, phone form)
 ▔▔ QUEUE PLAN · 11 · ◷ 5
 1  e2e (chromium)          14:33
    waits for a slot · build-linux-01 #2
 4  terraform plan              —
    ◷ Needs you: no runner with labels
 ▔▔ MACHINES · ▔▔ RUNNING · ▔▔ ROUTING LABELS IN USE
```

### 3.5 jobs (Pool > Jobs, kind pool)

The listings page: small print done well.

- Page head. Then one story: kicker `JOBS · 30`, byline.
- Tools: state chips with counts (All, Queue, Running, Done, Runs), the view switch, the search field, the Filters toggle; closed filters show `filters.summary` as a comma-set line; open, the fields sit in a notice under the tools as a row of selects.
- The table, agate: Job (name in monospace 14 px 600; under it repository and `#run` in 12 px `--t-text-2`, a link to the run board), Status (glyph and word), Machine, Start, Why (`?` text button, opens the sentence under the row, `aria-expanded`). Rows 44 px (56 with the second line). A thick rule over the header, a hairline between rows, and every fifth row a slightly stronger hairline (`--t-border` at 40%) so the eye keeps its line, as in a printed table.
- At 1300 px and wider the table takes 3 of 4 columns (5 of 6) and the last column holds the filter fields open as a standing sidebar under the toggle's word (`jobsList.filters.toggle`) as its kicker; the toggle button is then not shown.
- Footer text and Export at the foot, under a thick rule.

```
DESKTOP
 JOBS · 30    crsp job list ──
 All 30 │ Queue 11 │ Running 8 │ Done 11 │ Runs 9      Jobs | Runs     / Search jobs_______
 ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ │ Filters
 JOB                     STATUS        MACHINE         START WHY│ Repository
 typecheck               ▶ Running     build-linux-01  14:29    │ [ octo/app    ▾ ]
   octo/app #4118                                               │ Machine
 terraform plan          ◷ Queued      —               —     ?  │ [ All         ▾ ]
   octo/infra #4121        no runner carries the label pool-infra│ When
 lint                    ✓ Succeeded   build-linux-02  14:02    │ [ Today       ▾ ]
 ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ │
 footer text                                           Export › │
```

```
PHONE
 JOBS · 30
 chips wrap, 44 px
 [ Jobs | Runs ]
 / Search jobs________________
 [ Filters ▾ ]  octo/app, today
 ───────────────────────────────
 typecheck             ▶ Running
 octo/app #4118 · build-linux-01 · 14:29
 ───────────────────────────────
 terraform plan         ◷ Queued
 octo/infra #4121              ?
```

### 3.6 repositories (Setup > Pool setup, kind setup)

The notices page. Order: page head; the four tiles as a score line (Machines, Runners, GitHub App, Repositories); the note (`repoSetup.note`) set as a pull quote: serif italic 18 px between two hairlines, its action as a text button after it; the repository groups; GitHub App; Switch to crsp runners.

- Groups in data order, each a story: `needs-you` first when it has rows (story rule in `--t-waiting`, kicker with `◷ Needs you`), spanning all columns; `using` (2 columns; 4 of 6) and `not-using` (2 columns) side by side. Each kicker line carries its header button at the right.
- Rows are tick lines, 44 px (48 on a phone): `[ ]` box, repository name in monospace 14 px, the aside in 12 px `--t-text-2` after a leader of dots; a locked row is `--t-text-3`, its box dotted and disabled, the `locked` text after it. Long lists flow into the columns of their story.
- **Action bar** (`repoSetup.actionBar`): a notice pinned above the wire desk: the selected count; `Add a repository` outline; the primary accent; when locked, the `locked` sentence replaces the buttons.
- GitHub App (1 column): leader-dot facts. Switch pane (the remaining columns): text and one outline button.
- No job counts, no queue (rule 1).

```
DESKTOP
 SETUP ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 deck                                                          crsp repo list ──
 Machines 5  ·  Runners 14  ·  GitHub App ✓  ·  Repositories 8
 ─────────────────────────────────────────────────────────────────────────────────
   “note text in serif italic”                                          action ›
 ─────────────────────────────────────────────────────────────────────────────────
 NEEDS YOU · 1 · ◷ Needs you
 [ ] octo/infra ......... runs-on asks for pool-infra; no runner carries it
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 USING THE POOL · 7          Turn off ›  │ NOT USING THE POOL · 1        Turn on ›
 [ ] octo/app   │ [ ] octo/mobile        │ [ ] octo/site ......... Off · hosted
 [x] octo/api   │ [ ] octo/data          │
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 GITHUB APP          │ SWITCH TO CRSP RUNNERS
 App ...... crsp-pool│ text                                        [ button ]
 ┏━ 1 selected ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ [ Add a repository ] [ Turn off ] ━┓
```

```
PHONE
 SETUP ▬▬▬ · deck · score line as four lines · pull quote
 NEEDS YOU · 1 · ◷
 [ ] octo/infra                      48 px rows, box 24 px
     runs-on asks for pool-infra…
 ▔▔ USING THE POOL · 7   Turn off ›
 [ ] octo/app
 ▔▔ NOT USING THE POOL · 1 … ▔▔ GITHUB APP … ▔▔ SWITCH…
 ┏ 1 selected ━ [Add] [Turn off] ┓
```

### 3.7 suggestions (Analytics > Suggestions, kind analytics)

The opinion page: ranked pieces, the best one biggest.

- Page head. The view switch (Do next, Tests, Guardrails) as the sub-heads of the page: three words in monospace 13 px uppercase, the current 700 with the accent bar over it (`role="tablist"`). Repository chips under it.
- **The first suggestion is the lead** (2 of 4 columns; 3 of 6): rank as a large serif numeral `1`; headline = the change title, serif 28 px; the fix label as a kicker and the fix sentence as body; then a facts line: `Sure?` with glyph (`● sure`, `◐ likely`, `○ a guess`), `Saves a week`, `Who decides`; the primary `Review the first change` (accent) under it. The primary appears once.
- **The others** fill the remaining columns as ranked briefs, one after another down the columns: numeral in serif 20 px, title in serif 18 px, fix sentence in monospace 14 px, the same facts line in 12 px. Hairline between briefs.
- **Table form** for the same data is under the pieces as an agate table (the data's columns) inside a `<details>` whose summary is the table caption: a person who wants to compare numbers opens it. This is the same content in a second form on demand, not shown twice at once.
- Empty: the `empty` sentence as a serif italic deck under the page head; nothing else.

```
DESKTOP
 ANALYTICS ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 Changes that would make the pool faster. Ranked by the time they save.
 ▀▀▀▀▀▀▀
 DO NEXT  ·  TESTS  ·  GUARDRAILS            All │ octo/app │ octo/api │ octo/data
 SUGGESTIONS, BEST FIRST · 5                 │
 1  Jobs wait a median of 4 min for a        │ 2  The Rust build cache of build-linux-02
    slot on the linux pool    (serif 28)     │    is near its cap             (serif 18)
    THE FIX                                  │    fix sentence
    Add 1 job slot to build-linux-01. The    │    ◐ likely · 60 min · you
    p95 wait would fall from about 9 min…    │ ────────────────────────────────────────
    ● sure · Saves 190 min a week · you      │ 3  …
    [ Review the first change ]              │ 4  …
 ▸ Suggestions, best first (table)
```

```
PHONE
 ANALYTICS ▬▬▬ · deck
 DO NEXT · TESTS · GUARDRAILS       44 px
 chips wrap
 1  Jobs wait a median of 4 min
    for a slot…           (serif 22)
    THE FIX  Add 1 job slot…
    ● sure · 190 min · you
 [ Review the first change ]  48 px
 ───────────────────────────────
 2  The Rust build cache…  (serif 18)
 ▸ table
```

### 3.8 add-machine (Setup > Machines > Add a machine, kind setup)

A wizard is a serial: one instalment at a time. Own page; the masthead is the running head; the section index stays, quiet. A link back to Machines above the title.

- **Head:** the page title as the headline (serif 36 px; 24 on a phone); the current step's `line` as the deck.
- **Step line** (from `wizard.steps`): one row of the five step names in monospace 13 px separated by `›`, each with its number before it. Done: `✓` before the name, a link back. Current: 700, a 3 px accent bar over it, `aria-current="step"`. Later: `--t-text-3`, not focusable, `aria-disabled="true"` (cannot be pressed). Phone: `3 / 5` and the current name only, with a thin progress rule of five segments under it.
- **Body** (2 of 4 columns; one column on phone and 768) and, beside it, **the join so far** (1 column): the three progress steps (`state.progress`) as a vertical list with status glyphs and a connecting hairline. No pool map, no jobs (rule 1).
- **Actions** under the body: primary (accent) at the left under the text, as a reader finds the next thing at the end of the column; Stop (outline, `--t-problem` text) beside it when `state.stop` is present.

States (all four of `wizardState`; the data has no others):

| State       | Step line                      | Body                                                                                                                                              | Progress             | Actions                                                                                |
| ----------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------------------------------------------------------- |
| `first-run` | 1 current, 2–5 later           | `state.line`; the three systems as large radio rows (56 px), name in serif 20 px, none chosen                                                     | three `○`            | primary `Next`, disabled until a system is chosen (`aria-disabled`, `--t-text-3`)      |
| `running`   | 1–3 done, 4 current, 5 later   | `state.line`; the join command in a notice (monospace, wraps anywhere, a Copy text button); `codeLine` under it in 12 px                          | `✓`, `▶` active, `○` | primary shows `state.primary`, disabled, with the block caret after it; `Stop` enabled |
| `done`      | all done, 5 current with `✓`   | `state.line` becomes the headline (serif 28 px) with `✓` and the ok tint behind it; the deck is the step line's `line`; survives reload (address) | three `✓`            | primary `Open Machines`; no Stop                                                       |
| `failed`    | 1–3 done, 4 current marked `✕` | `state.line` becomes the headline (serif 28 px) with `✕` and the problem tint; the ended code struck through in the notice                        | `✕`, `○`, `○`        | primary `Try again`; no Stop                                                           |

```
DESKTOP, running
 ‹ Machines
 Add a machine                                            (serif 36)
 Waiting for the agent to reach the controller.           (deck)
                                    ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
 ✓ 1 System › ✓ 2 How to join › ✓ 3 Review › 4 Joining the machine › 5 Done
 ─────────────────────────────────────────────────────────────────────────────────
 Waiting for the agent. Run the command on the         │ JOINING THE MACHINE
 machine; this page goes on by itself.                 │ ✓ Waiting for the agent
 ┏━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┓  │ │
 │ ❯ curl -fsSL …/join.sh | sh -s -- --code ……       │  │ ▶ Agent connected ▌
 │                                           Copy ›  │  │ ┆
 └───────────────────────────────────────────────────┘  │ ○ Machine ready
 The code works once and ends after 30 min.
 [ Joining the machine ▌ ]   [ Stop ]
```

```
PHONE, failed
 ‹ Machines
 Add a machine                     (serif 24)
 4 / 5  Joining the machine  ✕
 ▬▬ ▬▬ ▬▬ ▬▬ ──
 ✕ No agent reached the controller
   in 30 min. The code has ended…  (serif 22, problem tint)
 ✕ Waiting for the agent
 ○ Agent connected
 ○ Machine ready
 [ Try again ]                     48 px
```

The join command holds a one-time code from the data; render it from `wizard.joinCommand`, never write one in the layout.

### 3.9 run (Pool > Jobs > a run, kind pool)

A match report.

- Breadcrumb kicker `Jobs › Run #4118`. **Headline** = the board's status line (`ui.steps.status.run(...)`), serif 28 px, live (`aria-live="polite"`); it changes in place. The page lead is the deck.
- One story: the **Step board**, scope `run`, subject from `?run=`, full measure, framed as a boxed table; the part's Board, Tree, Table switch in the kicker line. Six columns always from 1024 px (min 150 px each).
- Frame restyle only: column heads take the agate header style (12 px uppercase, thick rule above, hairline below) with each step's count after the name.

```
DESKTOP
 Jobs › Run #4118
 Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting    (serif 28)
 Every job of one run, each in its step. Nothing to configure here.  (deck)
 WHERE THE JOBS ARE                                        Board | Tree | Table
 ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 QUEUED 0 │ FINDING A RUNNER 1 │ WAITING FOR ROOM 1 │ STARTING 0 │ RUNNING 2 │ FINISHED 3
          │ ◷ deploy check     │ ◷ integration      │            │ ▶ unit    │ ✓ lint
          │   no runner with…  │   waits for a slot…│            │   running…│   succeeded…
```

```
PHONE
 Jobs › Run #4118
 Run 4118 on octo/api: 3 of 7
 jobs finished, 2 running…   (serif 22)
 WHERE THE JOBS ARE
 [ Board | Tree | Table ]
 (part, phone form; an empty step is one thin line)
```

### 3.10 runner (kind pool)

- Breadcrumb kicker to the machine and the runner. **Headline** = the runner board's status line (serif 28 px, live). The page lead is the deck.
- Story 1: **Step board**, scope `runner`, subject from `?runner=`.
- Story 2: **Step board**, scope `machine`, for the runner's machine: one lane per runner; this runner's lane is marked `▸` and 700. Each board has its own `id`; both in one `<PartsLive>`; `headingLevel={2}`.
- Full measure, stacked, on every width.

```
DESKTOP
 Machines › build-linux-01 › build-linux-01-r2
 build-linux-01-r2: 1 running, 2 waiting, 5 finished                 (serif 28)
 WHERE THE JOBS ARE · build-linux-01-r2                    Board | Tree | Table
 (six step columns, this runner's jobs)
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 WHERE THE JOBS ARE · build-linux-01
  r1 ─────────────────────────────────────────── (empty lane: one thin line)
 ▸r2  ◷ e2e …                     ▶ typecheck …         ✓ ✓ ✓
  r3                              ▶ unit …
```

### 3.11 The machine scope of the Step board

The `machine` screen is a Setup screen and shows no board (rule 1). The machine-scope board lives on `runner` (above) and is reached from the live Machines list of Pool > Overview.

## 4. Settings > UX in this layout

The page of small ads: tidy boxes in a grid, the one place boxes are the convention. Order: Layout, Theme, Graphs, Text size, Mode.

- **Layout cards:** a grid matching the page columns (2 across on a phone, 2 at 768, 3 at 1024, 4 at 1300, 6 at 1920). Each card is a boxed ad (1 px `--t-border`, 3 px top line): the live preview (4:3) on top, the name in serif 18 px, the description in monospace 12 px. Cards are radios in a `radiogroup`. The current: the top line and frame in `--t-accent` 2 px, and `✓` with `ux.current` at the top right in 12 px 700 uppercase.
- **This layout's own preview:** a double rule across the top, a short centred thick line (the nameplate), one wide thick line (the headline), and three columns of four thin lines separated by two vertical hairlines. Drawn with `--t-text`, `--t-divider`, `--t-bg-0`.
- **Theme swatches:** first `Broadsheet (Default)`, then the twelve. Each theme is a boxed ad: name in serif 16 px, then two tiles labelled `ux.sides.dark` and `ux.sides.light`. A tile shows that side's `bg-0`, a thick line and two thin lines in `text` (a tiny headline and copy), a short bar in `accent`, and `✓ ◷ ✕ ●` in ok, waiting, problem, note. Each tile is a radio for theme and side; the current has the 2 px accent frame and the mark. Grid: 1 per row on a phone, 2 at 768, 3 at 1024, 4 at 1300, 6 at 1920.
- **Graphs:** two radio rows, each with a sample bar drawn that way. In this layout "Dots" is the halftone bar and "Blocks" the block bar (section 7).
- **Text size:** `−  100%  +` (buttons 44 px), and a specimen line under it: the first words of the page lead set in the serif at the chosen size, so the person sees the result.
- **Mode:** three words `System · Dark · Light` as a radio group, the chosen 700 with the accent bar over it; 44 px targets.
- Graphs, Text size and Mode sit as three one-column stories side by side from 1024 px.

```
DESKTOP
 SETTINGS ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬
 The layout, the colours and the size of the text. Each choice is saved at once.
 LAYOUT
 ┏━━━━━━━━━━┓ ┏━━━━━━━━━━┓ ┏━━━━━━━━━━┓ ┏━━━━━━━━━━┓
 │ preview  │ │ preview  │ │ preview  │ ║ ═══════  ║ ✓ CURRENT
 │ Classic  │ │ Bulletin │ │ Mission… │ ║ Broadsh… ║
 │ descr.   │ │ descr.   │ │ descr.   │ ║ descr.   ║
 └──────────┘ └──────────┘ └──────────┘ ╚══════════╝
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 THEME
 ┏━━━━━━━━━━━━━━━━━━━┓ ┏━━━━━━━━━━━━━━━━━━━┓ ┏━━━━━━━━━━━━━━━━━━━┓
 │Broadsheet (Default)│ │ Phosphor          │ │ Tokyo Night       │
 │ Dark     ║Light ✓ ║│ │ Dark    │ Light   │ │ …
 │ ▬ ── ✓◷✕●║▬ ── ✓◷✕●║│ │ …
 └───────────────────┘ └───────────────────┘
 ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ │ ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔
 GRAPHS              │ TEXT SIZE             │ MODE
 (•) Blocks ▮▮▮▯     │ −  100%  +            │ System · Dark · Light
 ( ) Dots   ▓▓▓░     │ The layout, the colo… │          ▀▀▀▀
```

```
PHONE
 SETTINGS ▬▬▬ · deck
 LAYOUT
 [ad][ad]                 2 across, min height 132 px
 ▔▔ THEME
 Broadsheet (Default)
 [ Dark ] [ Light ✓ ]     tiles 56 px
 Phosphor
 [ Dark ] [ Light ]
 ▔▔ GRAPHS · ▔▔ TEXT SIZE · ▔▔ MODE   stacked, 44 px controls
```

## 5. Type

- **Data face (monospace), for everything that is data or a control:** `ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", Menlo, Consolas, "DejaVu Sans Mono", monospace`.
- **Headline face (serif), for the masthead, headlines, decks, pull quote and the names set as headlines** (machine name in the standings and register, suggestion titles, layout and theme names on UX): `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", P052, Georgia, "Times New Roman", serif`. System fonts only. Where none of the named faces exists, Georgia or the platform serif carries it; the layout must still look right (check item 3 of section 11).
- **Scale** (rem, so Text size scales everything):

  | Step     | Face  | Size (desktop / phone) | Weight     | Line    | Use                                              |
  | -------- | ----- | ---------------------- | ---------- | ------- | ------------------------------------------------ |
  | agate    | mono  | 12 / 12                | 400        | 16      | folio, bylines, table heads, small print, chips  |
  | body     | mono  | 14 / 14                | 400        | 22      | story text, table cells, controls                |
  | figure   | mono  | 20 / 18                | 700        | 24      | numbers in the score line and the numbers column |
  | kicker   | mono  | 12 / 12                | 700        | 16      | kickers, slugs, section index (13)               |
  | deck     | serif | 18 / 16                | 400 italic | 26 / 22 | decks, pull quote, empty sentences               |
  | brief    | serif | 18 / 18                | 600        | 24      | brief titles, names in tables (16)               |
  | head     | serif | 28 / 22                | 700        | 32 / 28 | story headlines, status line headlines           |
  | banner   | serif | 44 / 24                | 700        | 48 / 30 | the lead headline (36 at 1024, 28 at 768)        |
  | masthead | serif | 40 / 18                | 700        | 48 / 24 | product name; uppercase, 0.12 em tracking        |

- **Letter case:** kickers, slugs, table heads, the section index and the masthead are uppercase by CSS (kickers 0.08 em tracking). Headlines and decks stay exactly as the data writes them. **Never transformed:** machine, runner, repository, job, workflow and label names, commands, paths.
- Headlines: `text-wrap: balance`; decks: `text-wrap: pretty`; a headline is never longer than three lines at desktop (the lead story narrows its measure to keep that) and never truncated.
- Numbers: monospace always, `tabular-nums`. A sentence in serif that holds a number keeps it in serif (it is prose); a number standing alone is monospace.
- No drop cap. (Considered and left out: the lead is a sentence from the data and often starts with a machine name; a decorated first letter would distort an identifier.)

## 6. Space and shape

- **Spacing scale:** 4, 8, 12, 16, 24, 32, 48. Baseline rhythm 4 px.
- **Rules** (the whole vocabulary of shape):

  | Rule         | Drawing                                                           | Use                                                         |
  | ------------ | ----------------------------------------------------------------- | ----------------------------------------------------------- |
  | Double rule  | 3 px `--t-text` + 3 px gap + 1 px `--t-text`                      | above and below the masthead; under the running head        |
  | Story rule   | 3 px `--t-text` (or state colour) + 2 px gap + 1 px `--t-divider` | above every story                                           |
  | Thick rule   | 2 px `--t-text`                                                   | page head; above a table header; above the wire desk (3 px) |
  | Hairline     | 1 px `--t-divider`                                                | between rows, between briefs, column rules                  |
  | Control line | 1 px `--t-border`                                                 | every control edge, notices, the boxed frame of a part      |

- **Corners:** 0. **Shadows:** none. **Fills:** the primary button (`--t-accent`); pressed chips and chosen tiles (`--t-bg-2`); state tints behind a row or a result headline; the palette, the phone menu sheet and pinned notices (`--t-bg-1`).
- **Boxes:** only notices, the frame around a shared part, and the UX page's ads. Everything else is rules and space.
- **Box drawing characters:** not used for frames (CSS borders). Leader dots are a CSS dotted `border-bottom` on a flex spacer, never typed dots, so they fill any width and are skipped by screen readers.
- **Column rules:** drawn only between columns holding different stories; a story that spans columns has none inside, except its own sub-columns (briefs, flowed tables).
- **Density:** table rows 44 px; agate lists 32 px on desktop (pointer), 44 px on touch; story gap 24 px; gutter 24 / 32 px.
- **Measure:** page max 1680 px; a mono paragraph max 68 characters; a serif headline max 28 characters per line at banner size; forms max 560 px.
- **Tap targets:** 44 px on phone and tablet (`pointer: coarse`), including agate lines that are links.

## 7. Decoration and terminal feeling

The terminal is the wire room of this paper: copy arrives in monospace, and the desk at the foot of the page is where you type.

Allowed, and how much:

- **Wire desk:** the prompt `crsp ❯` and one block caret `▌` (1000 ms blink) in the command line. The same caret after the busy word of a working button and after the active wizard step. Nowhere else.
- **Bylines:** every `cli` string the data has is set as a byline under its kicker, with a short rule after it: the story is credited to the command that reads the same thing. This makes the command line visible on every page without a single invented word.
- **Key hints as classifieds:** always visible from 1024 px in the wire desk.
- **Halftone bars** (the print answer to block meters), when Graphs is "Dots": a bar 10 px high whose filled part is a `radial-gradient` dot screen (dots 3 px on a 4 px pitch, `--t-text`; state colour when the value is a state) and whose rest is a sparse screen (dots 1 px, `color-mix(in srgb, var(--t-text) 35%, transparent)`). The budget mark is a 2 px vertical line `--t-text` with the percent in agate above it. The number is always written beside the bar. When Graphs is "Blocks": the same bar from block characters `▓░` in monospace. Timeline spans use the same two screens, by state: running dense, done medium (2 px dots), waiting outlined with no screen, failed dense in `--t-problem` with `✕`, forecast dotted outline.
- **Paper:** `--t-bg-0` flat. No texture, no yellowing gradient, no fold lines, no torn edges.
- **Slugs:** severity words set as kickers with their glyph (`✕ PROBLEM`).
- **Not allowed:** glow, scan lines, gradients as colour, rounded corners, shadows, images, icon fonts, blackletter or any display face, fake photographs, justified text with rivers (text is left aligned, ragged right), hyphenation of identifiers, any colour literal outside `theme.ts`. Every derived colour is `color-mix` or opacity of a `--t-*` variable.

## 8. Motion

Print does not move; almost nothing here does.

| Event                             | What changes                                                                                  | Duration              | Reduced motion     |
| --------------------------------- | --------------------------------------------------------------------------------------------- | --------------------- | ------------------ |
| A live number changes             | the figure swaps; a 2 px `--t-accent` underline shows under it and fades                      | 150 ms + 600 ms fade  | swap, no underline |
| A status-line headline changes    | the sentence swaps in place (no slide); `aria-live="polite"`                                  | 150 ms cross-fade     | swap               |
| A job changes step                | the Step board's own card move (the part)                                                     | under 600 ms          | the part's swap    |
| A bar value changes               | the dense screen's width eases to the value                                                   | 150 ms                | jump               |
| A new needs-you item              | it enters at its ranked place with the waiting tint, which fades to none; the ear count swaps | 150 ms + 1000 ms fade | appears            |
| Wizard progress step turns done   | `▶` swaps to `✓`                                                                              | 150 ms                | swap               |
| Command line focused, button busy | block caret blink                                                                             | 1000 ms steps         | caret steady       |
| Palette, menu sheet, side sheet   | appear, no transition                                                                         | 0                     | same               |

The lead headline on Overview never changes while the person is reading it without notice: when the first needs-you item changes, the new sentence swaps in with the cross-fade and the kicker's count changes; no layout shift (the lead story keeps a min-height of three headline lines).

## 9. States

| State           | Glyph | Word (from the data)               | Colour role                      | Treatment                                                             |
| --------------- | ----- | ---------------------------------- | -------------------------------- | --------------------------------------------------------------------- |
| Running         | `▶`   | the job state word                 | `--t-info`                       | dense screen in bars and spans                                        |
| Starting        | `▸`   | `Starting`                         | `--t-info`                       | outlined span                                                         |
| Waiting         | `◷`   | the wait reason or `Queued`        | `--t-waiting`                    | outlined, no screen                                                   |
| Needs you       | `◷`   | `Needs you`                        | `--t-waiting`, tint `waiting-bg` | slug; story rule in the colour; ranked first                          |
| Problem         | `✕`   | the data's word                    | `--t-problem`, tint `problem-bg` | slug; story rule in the colour; 3 px left bar on a table row          |
| Done            | `✓`   | `Succeeded`, `Done`, `Online`      | `--t-ok`                         | medium screen; result headline with `ok-bg`                           |
| Note            | `●`   | `Note`                             | `--t-note`, tint `note-bg`       | slug                                                                  |
| Offline         | `○`   | `Offline`                          | `--t-text-3`                     | name in `--t-text-2` italic; bars replaced by a dotted line           |
| Not taking jobs | `⊘`   | the machine state word             | `--t-waiting`                    | word after the name                                                   |
| Paused          | `❚❚`  | the part's paused mark             | `--t-waiting`                    | shown in the kicker line of the part's story                          |
| Empty           | none  | the section's `empty` sentence     | `--t-text-2`                     | serif italic deck under the kicker; an empty lane is one thin line    |
| Loading         | `▌`   | the busy word from `ui.busy`       | `--t-text-2`                     | kicker with caret; body shows three hairlines at row pitch            |
| Error           | `✕`   | the error sentence the shell gives | `--t-problem`                    | a notice with the problem top line and a `ui.actions.tryAgain` button |
| Disabled, inert | none  | its own label; `aria-disabled`     | `--t-text-3`                     | dotted underline (menu) or dotted box (tick)                          |
| Focus           | none  | none                               | `--t-focus`                      | 2 px solid outline, 2 px offset, square; never removed                |
| Current place   | bar   | `aria-current`                     | `--t-accent`                     | 3 px bar over the item, weight 700                                    |

Colour is never alone: every state has a glyph and a word or an ARIA state.

## 10. Default theme: Broadsheet (Default)

`src/layouts/broadsheet/theme.ts`. Light is newsprint and ink with one spot colour, an ink blue; dark is the night edition: warm near-black with the paper's colour as text. Red is kept for problems only. Contrast is WCAG relative luminance, text on its ground, computed for this sheet.

### Light (the lead mode of this layout)

| Variable         | Value     | On `bg-0`                            | On `bg-1` | On `bg-2` |
| ---------------- | --------- | ------------------------------------ | --------- | --------- |
| `--t-bg-0`       | `#f3eee2` |                                      |           |           |
| `--t-bg-1`       | `#faf7ef` |                                      |           |           |
| `--t-bg-2`       | `#e3dccb` |                                      |           |           |
| `--t-text`       | `#1a1714` | 15.42                                | 16.67     | 13.06     |
| `--t-text-2`     | `#4a443b` | 8.32                                 | 8.99      | 7.04      |
| `--t-text-3`     | `#5e574c` | 6.16                                 | 6.66      | 5.22      |
| `--t-border`     | `#6f675a` | 4.82                                 | 5.21      | 4.08      |
| `--t-divider`    | `#cfc7b5` | 1.45 (quiet line, not text)          |           |           |
| `--t-accent`     | `#1c3f73` | 9.03                                 | 9.77      | 7.65      |
| `--t-on-accent`  | `#faf7ef` | 9.77 on accent                       |           |           |
| `--t-ok`         | `#1f5c2e` | 6.90                                 | 7.46      | 5.85      |
| `--t-ok-bg`      | `#dfe6d3` | ok on it 6.24; text on it 13.94      |           |           |
| `--t-waiting`    | `#754800` | 6.76                                 | 7.31      | 5.73      |
| `--t-waiting-bg` | `#ece2c8` | waiting on it 6.07; text on it 13.84 |           |           |
| `--t-problem`    | `#9b1c14` | 7.06                                 | 7.63      | 5.98      |
| `--t-problem-bg` | `#f0dcd3` | problem on it 6.18; text on it 13.50 |           |           |
| `--t-note`       | `#56368f` | 7.82                                 | 8.46      | 6.62      |
| `--t-note-bg`    | `#e4dde6` | note on it 6.80; text on it 13.42    |           |           |
| `--t-info`       | `#0f5560` | 7.29                                 | 7.88      | 6.17      |
| `--t-focus`      | `#1c3f73` | 9.03                                 |           |           |

### Dark (the night edition)

| Variable         | Value     | On `bg-0`                            | On `bg-1` | On `bg-2` |
| ---------------- | --------- | ------------------------------------ | --------- | --------- |
| `--t-bg-0`       | `#14120f` |                                      |           |           |
| `--t-bg-1`       | `#1c1915` |                                      |           |           |
| `--t-bg-2`       | `#2e2921` |                                      |           |           |
| `--t-text`       | `#ece5d6` | 14.91                                | 13.96     | 11.51     |
| `--t-text-2`     | `#bdb4a2` | 9.09                                 | 8.52      | 7.02      |
| `--t-text-3`     | `#a39a88` | 6.71                                 | 6.28      | 5.18      |
| `--t-border`     | `#8a8170` | 4.86                                 | 4.55      | 3.75      |
| `--t-divider`    | `#3a352c` | 1.54 (quiet line, not text)          |           |           |
| `--t-accent`     | `#a9c8ee` | 10.85                                | 10.16     | 8.37      |
| `--t-on-accent`  | `#10161f` | 10.53 on accent                      |           |           |
| `--t-ok`         | `#9fd3a0` | 10.95                                | 10.26     | 8.45      |
| `--t-ok-bg`      | `#1f2a1f` | ok on it 8.73; text on it 11.88      |           |           |
| `--t-waiting`    | `#e8c36a` | 11.08                                | 10.38     | 8.55      |
| `--t-waiting-bg` | `#2e2818` | waiting on it 8.69; text on it 11.69 |           |           |
| `--t-problem`    | `#f0978a` | 8.46                                 | 7.92      | 6.53      |
| `--t-problem-bg` | `#331f1b` | problem on it 7.02; text on it 12.38 |           |           |
| `--t-note`       | `#c9b8e8` | 10.24                                | 9.59      | 7.91      |
| `--t-note-bg`    | `#27222e` | note on it 8.49; text on it 12.36    |           |           |
| `--t-info`       | `#8fcfd6` | 10.74                                | 10.06     | 8.29      |
| `--t-focus`      | `#a9c8ee` | 10.85                                |           |           |

Rules that keep every theme at 4.5 to 1:

- Text is only ever set on `bg-0`, `bg-1`, `bg-2` or a state tint. Text on a tint uses `--t-text`; only the glyph and the slug use the state colour.
- The heavy rules (double, story, thick) use `--t-text`, so they follow any theme. Hairlines use `--t-divider` and are never the only edge of a control; controls use `--t-border` (3 to 1 or better on every ground above).
- Halftone screens derive from `--t-text` or the state variable by `color-mix`. No other colour exists in the layout.
- The layout does not force light mode: Mode (System, Dark, Light) decides; "lead mode" only means the light side is the one the gallery card and the preview are drawn from when the mode is System and the device is light.

## 11. What the coding agent must check by eye

1. Two-second test at 1300 px light: masthead between double rules, a serif headline that says what needs the person, columns with hairline rules. It reads as a front page, and no card or pane is in sight.
2. Hierarchy: on every screen the largest type is the most important thing (lead headline, status line, machine name). If a kicker or a table looks louder than the headline, sizes or weights are wrong.
3. The serif fallback: force `Georgia` and then the generic `serif` in dev tools; headlines still fit their lines at 360, 768 and 1300 px, with no overflow and at most three lines at desktop.
4. Serif never touches data: every number standing alone, name in a table cell (other than the machine name set as a headline), state word, command, chip, button and menu item is monospace. Uppercase never touched an identifier.
5. Columns: 1 at 360 and 393, 2 at 768, 3 at 1024, 4 at 1300, 6 at 1920. No column narrower than 260 px; no story is left as a lone short stub with empty paper beside it at 1920 (re-span it); column rules appear only between different stories.
6. Phone: no sideways scroll on any of the eleven screens and four wizard states; the running head is two lines at most; every link line and control is 44 px; the Menu sheet lists all seven areas and the sub-pages of the current one.
7. Setup screens (machines, machine, repositories, add-machine) show no job, queue or live load. Machines shows each machine once. Overview shows each machine once (the standings) and the doctor findings once (the briefs).
8. Leader dots line up to the value on every width and do not appear in copied text.
9. Halftone bars: readable in dark and light, the budget mark visible on a full bar, the number always beside the bar; switching Graphs to Blocks changes every bar on the page.
10. The wire desk never covers the last line of a page, and the shell's review bar covers neither the prompt nor the key hints. Pinned notices (save bar, action bar) sit above it.
11. Night edition: warm, not grey; the double rules stay visible; tints are visible but quiet.
12. Two other themes (one dark, one light, for example Nord dark and Gruvbox light): rules, screens and tints follow; no newsprint colour remains; text contrast holds.
13. Wizard: the four states; later steps cannot be focused or pressed; Stop only in `running`; the working button is disabled and shows the caret; `done` and `failed` put the result in the headline; `done` survives reload.
14. The Step board and Pool tree keep their structure; only the frame (box, kicker, header style) is this layout's. Pause shows its lasting mark in the kicker line.
15. Headline changes do not shift the page: let the live clock run for a minute on Overview, run and runner and watch for jumps.
16. Focus ring visible on every control, square, in both modes. `prefers-reduced-motion`: no blink, no fades.

Human checks no test can make: the page looks like one paper with its siblings; the words read as a person would say them; the next action is the obvious one.
