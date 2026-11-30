# Zen (design sheet, LOOK79)

Design: Fable 5.2 · Code: Sonnet 5.5

Read with `V3-BRIEF.md`. Where this sheet is silent, pick the plainest option. Every visible word comes from `src/data.ts` and `src/pages.ts`; the wireframes below use those words and name the data key where it is not obvious. Glyphs and numbers are free.

## 1. Name, slug, one line

- **Name:** Zen. **Slug:** `zen`.
- **One line:** the console as one quiet column of text: what needs you is written out in full, everything that is well folds to a single line, and one warm colour marks the only things worth a look.
- **Unmistakable at a glance because:** the page is mostly empty. No box, no tile, no fill, no table rule: one centred column of mono text about 72 characters wide, lines parted by space, and at most a handful of words in colour. Every other layout fills the window; this one answers "is anything wrong?" and then gets out of the way. When all is well, Overview is a sentence and nine quiet lines.
- **Where it sits:** serious, modern. The terminal feeling is the plainest kind: a prompt line, a caret, leader dots, line meters, a transcript that grows downward. No retro costume.
- **Not a copy of a known product.** A reading column is a general pattern; the quiet line, the attention filter and the wizard as a transcript are this layout's own.

### The three ideas the coder must not lose

1. **Quiet lines.** Every section has two forms. Quiet: one line, 44 px high: state glyph, title, leader dots, count, `›`. Open: the same line with `⌄`, and its content under it, indented, beside a hairline. A section is open by default only when this sheet says it needs attention. Anything opens and closes in place; nothing navigates away to show a section.
2. **The attention filter.** On Overview and the Pool screens, a list shows the rows that need attention and folds the rest into one last line (`+ 2 ✓ See all`). Setup, Analytics and Settings lists show every row: a person goes there to change things, not to be told what is wrong.
3. **One colour.** Only three things take colour: the current place and the one primary action (`accent`), what waits for you (`waiting`), and what is broken (`problem`). In Zen (Default) accent and waiting are the same persimmon, so the page has one colour and a red for real trouble. Done, note and info states are never coloured in this layout: they are a glyph and a word in `text-2`.

## 2. The frame

### Parts

| Part              | What it holds                                                                                                                                                                                                                                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Top line**      | One line, 56 px, full width, no rule under it. Left: the product (`nav.header.product`; `ui.product` under 1300 px). Middle: the seven areas (`nav.areas`) as plain words 28 px apart. Right: `✓` + `nav.header.status`, the live dot `●` + `nav.header.live`, the user (`nav.header.login`).               |
| **Areas**         | Words in `text-2`. The current one is `text`, weight 600, with an accent `›` before it and `aria-current="page"`. Inert ones `text-3`, `aria-disabled`. No underline, no pill.                                                                                                                              |
| **Sub-page line** | The current area's sub-pages (`nav.sub`), one line, 36 px, 13 px type, starting at the left edge of the column. Same marking as the areas. Absent when the area has none.                                                                                                                                   |
| **Prompt line**   | The first line of the column, and the only chrome inside it: `❯ crsp pool jobs` (area and sub-page in lower case, then the trail `nav.trail` as further words, each a link) with a block caret at its end, and `Ctrl+K` as a keycap at the right. It is the breadcrumb **and** the command line.            |
| **Command line**  | Press the prompt line, `/` or `Ctrl+K`: the path text gives way to an input with the placeholder `ui.shell.commandsSearch`; `nav.commands` drop down under it as plain lines inside the column (hint word at the right, in `text-3`), on a `bg-1` sheet with a hairline around it. `Esc` restores the path. |
| **Title block**   | Under the prompt line, 40 px lower: the page title (`pages[screen].title`), 32 px, weight 300. Under it the lead in `text-2`. The primary action, when the screen has one, sits at the right end of the title's line.                                                                                       |
| **Page index**    | 1300 px and up, and only on the long form screens (machine, repositories, ux): the section titles as a list in the right margin, 48 px from the column, sticky, 13 px, each with its state glyph; the section in view is `text`, the rest `text-3`.                                                         |
| **Key hints**     | The last line of the column, 64 px under the last section: `nav.keys` as `/ search · Enter open · ? keys · j / k Move`, 13 px, `text-3`, keys as keycaps. Static. Then `ui.asOfLabel` + `data.asOf` on the next line.                                                                                       |
| **Status line**   | None of its own. The pool status is in the top line. A board's status line is the lead sentence over the board.                                                                                                                                                                                             |
| **Command echo**  | A section with a `cli` string shows it at the end of its open content as `❯ crsp job list` in `text-3`, with `ui.actions.copy` on hover and focus. Quiet lines do not show it.                                                                                                                              |

The column leaves 96 px of empty space at its bottom so the shell's review bar covers nothing.

### Widths

| Width   | Column                   | Side padding | Top line                                                                                           | Wide parts (break-out)               |
| ------- | ------------------------ | ------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------ |
| 360/393 | the window minus padding | 20 px        | `crsp`, then `✓ ●` (glyphs only, with their words as accessible names), then the `Menu` button     | the part's phone form, in the column |
| 768     | 72 ch (648 px), centred  | 32 px        | `crsp`, seven areas, `✓ ●`, user. Sub-page line under it.                                          | to the window minus padding (704 px) |
| 1024    | 72 ch, centred           | 40 px        | `crsp`, seven areas, status words, user                                                            | to 944 px                            |
| 1300    | 72 ch, centred           | 48 px        | full product name, seven areas, status words, user. Page index in the right margin on form screens | to 1200 px, centred                  |
| 1600    | 76 ch (684 px), centred  | 48 px        | as 1300                                                                                            | to 1320 px                           |
| 1920    | 80 ch (720 px), centred  | 48 px        | as 1300                                                                                            | to 1440 px                           |

- **The column never grows past 80 characters.** On a wide window the margins are empty on purpose: that emptiness is the design. Width is used only by break-outs.
- **Break-out:** the shared parts (Step board, Pool tree), the Jobs over time chart and any list with five or more columns leave the column and take the width in the table above, centred on the same axis. Text above and below them stays in the column. Nothing else breaks out.
- The top line is not sticky. The prompt line is sticky at the top of the window from 768 px (on `bg-0`, with a hairline under it only while content is scrolled beneath it).
- Phone: nothing is fixed at the bottom (the review bar lives there).

### Desktop frame, 1300 px

```
 CI Runners Shared Pool     Overview  Setup  › Pool  Doctor  Analytics  Settings  Help      ✓ 4 of 5 machines online  ● live updates  demo-admin

                              Overview  Live  Queue Analysis  › Jobs  Machines                    (sub-page line, starts at the column's left edge)

                              ❯ crsp pool jobs ▍                                    [Ctrl+K]      (prompt line: breadcrumb and command line)


                              Pool                                                                (title, 32 px, weight 300)
                              What runs, what waits and why. Nothing to configure here.           (lead, text-2)



                              ◷ Section that needs you ··································· 3 ⌄     (open)
                              │ its content, indented two characters
                              │

                              ✓ Section that is well ····································· 8 ›     (quiet line)
                              ✓ Section that is well ····································· 5 ›

                    |<-------------------------- 72 ch -------------------------->|
                                                                                      (margins stay empty; on form screens the page index sits here)

                              [/] search · [Enter] open · [?] keys · [j / k] Move
                              Data as of 2026-11-29 14:32
```

### Phone frame, 360 px

```
┌──────────────────────────────────┐
│ crsp   ✓ ●               Menu    │  top line, 48 px
│                                  │
│ ❯ crsp pool jobs ▍               │  prompt line, 44 px; press: command sheet
│                                  │
│ Pool                             │  title, 26 px
│ What runs, what waits and why.   │
│ Nothing to configure here.       │
│                                  │
│ ◷ Queue plan ············· 11 ⌄  │
│ │ …                              │
│ ✓ Running ················· 8 ›  │
└──────────────────────────────────┘
```

- **Menu sheet (phone):** the whole screen, `bg-0`, same column. The seven areas as lines 48 px high in 20 px type; under the current area its sub-pages, indented two characters, 44 px high, 15 px type. Then the status words in full, the user, the key hints. `ui.shell.menuClose` at the top right. No tiles, no icons.
- The command sheet on a phone is the whole screen too: the input on top, the commands as 48 px lines.
- 768 and 1024 px are the desktop frame with a narrower top line; the column is already at its measure, so a tablet shows the page as a sheet of paper with margins, never a stretched phone.

### Focus and keys

- `j` / `k` move from section line to section line; `Enter` or `→` opens a quiet line, `←` closes it; inside an open section the arrow keys move by row. `/` puts the caret in the prompt line; `?` lists the keys in the command sheet.
- Focus is shown two ways together: the line gets a `bg-2` band that bleeds 12 px past the column on both sides (radius 4 px), and a 2 px `--t-focus` bar at its left edge. Buttons and inputs get a 2 px `--t-focus` ring, 2 px outside.
- Skip link target: the title.

## 3. Every screen

**Section anatomy, used everywhere:**

```
quiet     ✓ Running ······································· 8 ›
open      ◷ Queue plan ···································· 11 ⌄
          │ #  Job              Why it waits               Start
          │ 1  e2e (chromium)   waits for a slot           14:36
          │ ❯ crsp job list                     Open the queue plan ›
```

- The line is a button (`aria-expanded`). The glyph is the worst state inside the section; the count is the section's count. A section with nothing in it is a quiet line with `·` and no count, and opening it shows the section's `empty` sentence.
- The open content is indented two characters with a 1 px hairline at its left: `divider` normally, `waiting` when the section needs you, `problem` when it holds a problem.
- **Lists** are aligned mono columns with no rules: a `text-3` head line, rows 36 px high (44 px on a phone). They are real `table`s. More than eight rows: the first eight, then a `See all` line (`ui.actions.seeAll`) that opens the rest in place. On a phone a row restacks to the name line and one or two `text-2` lines under it.
- **Facts** are leader lines: `label ·················· value`, dots in `text-3`.
- **A line of pairs** replaces count tiles: `Running 8 · Starting 1 · Queued 11 · No runner fits 5`: labels in `text-2`, numerals in `text` weight 600, each pair a link. A pair that needs attention has its glyph before it and takes the state colour. On a phone the pairs sit two per line.
- **See all** at the right end of the title line (Overview and Pool screens only) opens every section and lifts the attention filter for this screen; the choice is remembered per screen. Pressed again, the page folds back.

Below, each screen gives: what leads, the sections in order, and for each whether it starts **open** or **quiet**.

### overview (Overview)

**Leads:** Needs you, written out. With nothing waiting, the lead is the one sentence `ui.empty.needsYou` at 20 px and the rest of the page is quiet lines.

| #   | Section                                                           | Starts                                                                                |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | Needs you (`data.needsYou`, then the Doctor findings as one line) | open, always. Numbered sentences at 20 px, each with its action as a link.            |
| 2   | The counts and the savings                                        | two lines of pairs, always shown, never folded                                        |
| 3   | Where the jobs are (Step board, `overview`)                       | open when a job waits or runs; else quiet. Break-out.                                 |
| 4   | Machines                                                          | open with the attention filter when any machine is not simply taking jobs; else quiet |
| 5   | Best next change                                                  | open: it is one sentence and one link                                                 |
| 6   | Next to start                                                     | quiet                                                                                 |
| 7   | Routing labels                                                    | quiet                                                                                 |
| 8   | Jobs over time                                                    | quiet. Opens to the chart as a break-out; `Show as table` inside.                     |

```
1300 px (column of 72 ch; the board breaks out)

 ❯ crsp overview ▍                                             [Ctrl+K]

 Overview                                                       See all
 The pool at a glance. Open a card for the detail.


 ◷ Needs you ················································· 2 ⌄
 │
 │ 1  build-linux-03 is offline since 2026-11-28 22:14.
 │    Open it to bring it back.                              Open ›
 │
 │ 2  octo/infra waits for a runner with the label
 │    pool-infra. Open the repository to fix its
 │    runs-on variable.                                      Open ›
 │
 │ ✗ Doctor ·················································· 4 ›


 ▸ Running 8 · ▹ Starting 1 · ◷ Queued 11 · ◷ No runner fits 5
 Minutes saved today 1 384 min · Money saved today $11.07 estimate


 ◷ Where the jobs are ········································ ⌄
┌──────────────────────────────── break-out, 1200 px ─────────────────────────────────┐
│ <status line of the board, 15 px>                                                   │
│ Queued    Finding a runner    Waiting for room    Starting    Running    Finished   │
│ <StepBoard scope="overview" bare>   lanes per repository, chips, +n                 │
└─────────────────────────────────────────────────────────────────────────────────────┘

 ✗ Machines ·················································· 5 ⌄
 │ ✗ build-linux-02   over its load budget
 │      CPU ━━━━━━━━━╌ 5.5 of 6    Memory ━━━━━━━━━╌ 18.2 of 20 GiB
 │ ○ build-linux-03   Offline
 │ ◌ mac-mini-01      Not taking jobs
 │ + 2 ✓                                                    See all ›
 │                                                     Add a machine ›

 ◇ Best next change ·········································· ⌄
 │ Jobs wait a median of 4 min for a slot on the linux pool (octo/app)
 │ Saves about 190 min a week (estimate).
 │                                  Open it in Analytics > Suggestions ›

 ◷ Next to start ············································· 3 ›
 · Routing labels ············································ 6 ›
 · Jobs over time ············································· ›
```

- The break-out frame drawn above is only the wireframe's way to show the width: on screen the board has no box around it. The part's own border is removed; its cards keep a `bg-1` fill and a 4 px radius.
- A machine row under the filter shows its meters only when the reason is load (over budget). Offline and not taking jobs are one line: glyph, name, word.
- Rule 2: the board shows no machine cards; the machines section shows no jobs; the counts are one line and appear once.

```
360 px
 ❯ crsp overview ▍

 Overview                See all
 The pool at a glance. …

 ◷ Needs you ············ 2 ⌄
 │ 1 build-linux-03 is offline
 │   since 2026-11-28 22:14.
 │   Open it to bring it back.
 │   Open ›
 │ 2 octo/infra waits for a …
 │   Open ›
 │ ✗ Doctor ············· 4 ›

 ▸ Running 8   ▹ Starting 1
 ◷ Queued 11   ◷ No runner fits 5
 Minutes saved today 1 384 min
 Money saved today $11.07 estimate

 ◷ Where the jobs are ······ ⌄
 <StepBoard overview, phone form>

 ✗ Machines ············· 5 ⌄
 │ ✗ build-linux-02
 │   over its load budget
 │   CPU ━━━━━━━━━╌ 5.5 of 6
 │   Memory ━━━━━━━━━╌ 18.2 of 20
 │ ○ build-linux-03  Offline
 │ ◌ mac-mini-01  Not taking jobs
 │ + 2 ✓            See all ›
 ◇ Best next change ········ ⌄
 ◷ Next to start ········ 3 ›
 · Routing labels ······· 6 ›
 · Jobs over time ·········· ›
```

### machines (Setup > Machines)

Setup: no jobs, no queue, no load now. **Leads:** the one list, every row shown (no attention filter in Setup). Primary: `machinesList.primary` (Add a machine) at the right of the title line.

```
1300 px
 ❯ crsp setup machines ▍                                       [Ctrl+K]

 Setup                                              [ Add a machine ]
 <lead>

 / ▍<machinesList.search>
 › All 5 · Online 3 · Finishing jobs 0 · Not taking jobs 1


 Machines ···················································· 5

 build-linux-01        Linux amd64                           ✓ Online
   Pool size   CPU ━━━━━╌╌╌╌╌ 8 of 16    Memory ━━━━╌╌╌╌╌╌ 24 of 64 GiB
   Load budget 80%                              Change the pool size ›

 build-linux-02        Linux amd64                           ✓ Online
   Pool size   CPU ━━━━━━━╌╌╌ 6 of 8     Memory ━━━━━━╌╌╌╌ 20 of 32 GiB
   Load budget 75%                              Change the pool size ›

 mac-mini-01           macOS arm64                  ◌ Not taking jobs
   Pool size   not set
   Load budget 70%                              Change the pool size ›
 …
 ❯ crsp machine list                          <machinesList.countText>
```

- One list. A machine is a block of three lines parted from the next by 24 px of space: line 1 machine, system, state; line 2 the pool size as two line meters with their numbers; line 3 the load budget and the action. No card per machine, nothing repeated.
- The section head here is a plain heading with its count, not a fold line: the list is the page.
- The search is a prompt-style line (`/` and a caret), not a boxed field: a 1 px `border` line under it, 40 px high. The state chips are a line of words parted by `·`; the current one has the accent `›` and `text` weight 600.
- Empty: `machinesList.empty` at 20 px, then the primary.

```
360 px
 Setup
 <lead>
 [ Add a machine            ]   full width, 48 px
 / ▍search
 › All 5 · Online 3 ·
   Finishing jobs 0 · Not taking 1

 Machines ·················· 5

 build-linux-01
 Linux amd64          ✓ Online
 CPU ━━━━━╌╌╌╌╌ 8 of 16
 Memory ━━━━╌╌╌╌╌╌ 24 of 64 GiB
 Load budget 80%
 Change the pool size ›
```

### machine (Setup > Machines > one machine)

Setup: settings and the actions that change them; no jobs. **Leads:** the section the person came for. Arriving from `Change the pool size` opens **Pool size**; arriving any other way opens **Facts**. The other eight are quiet lines, so a page that was six screens tall is nine lines and one open section.

```
1300 px
 ❯ crsp setup machines build-linux-01 ▍                        [Ctrl+K]

 build-linux-01                                    [ Stop new jobs ]      1 Facts
 <machinePage.hint>                                                       2 Uptime
                                                                          3 Service
                                                                          4 When it works
 · 1 Facts ··················································· ›           5 Backends
 · 2 Uptime ················································· 50 ›          6 Budget and slots
 · 3 Service ················································· ›           7 Disk
 · 4 When it works ··········································· ›         › 8 Pool size
 · 5 Backends ················································ ›           9 Remove crsp
 · 6 Budget and slots ········································ ›
 · 7 Disk ···················································· ›          (page index, right margin,
 · 8 Pool size ··············································· ⌄           sticky, 13 px)
 │ CPU     [ 8  ] of 16       ━━━━━╌╌╌╌╌
 │ Memory  [ 24 ] of 64 GiB   ━━━━╌╌╌╌╌╌
 │ <help text, text-2>
 · 9 Remove crsp ············································· ›

 ─────────────────────────────────────────────────────────────────────
 ● <saveBar.unsaved>                       <saveBar.cancel>  [ <save> ]   (only while unsaved)
```

- Several sections may be open at once; the page remembers which, per machine.
- Blocks: `facts` are leader lines; `field` is a mono input with a 1 px `border` box, radius 4 px, 40 px high, the unit after it; `switch` is two words parted by `·` with the chosen one marked `◉`; `choice` is radio lines (`◉` / `○`, the help in `text-2` under the label); `check` is `▣` / `□` with its word; `tiles` become a line of pairs; `table` is a list (first eight rows, then See all); `button` is a text button with a `border` outline, danger in `problem`.
- `Stop new jobs` is an outlined button (not the primary): it is a setting. The primary of this screen is Save, and it exists only in the save bar.
- **Save bar:** when a field changes, one line appears, sticky 88 px above the window bottom, on `bg-1` with a hairline above: an accent dot, `saveBar.unsaved`, `saveBar.cancel` as a text link, `saveBar.save` as the primary.
- Remove crsp opens like any section; its hairline is `problem` and its button is the danger button. Its quiet line is not red: nothing is wrong until someone opens it.

```
360 px
 ❯ crsp setup machines build-li… ▍
 build-linux-01
 <hint>
 [ Stop new jobs            ]
 · 1 Facts ················· ›
 · 2 Uptime ············· 50 ›
 …
 · 8 Pool size ············· ⌄
 │ CPU
 │ [ 8  ] of 16
 │ ━━━━━╌╌╌╌╌
 │ Memory
 │ [ 24 ] of 64 GiB
 │ ━━━━╌╌╌╌╌╌
 · 9 Remove crsp ··········· ›
```

No page index on a phone or tablet: the nine quiet lines are the index.

### pool (Pool > Overview)

Pool: watching. **Leads:** the Pool tree, as a break-out, right under the line of counts.

| #   | Section               | Starts                                                                                                            |
| --- | --------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | The counts            | one line of pairs, always shown                                                                                   |
| 2   | The pool as a map     | open, always. Pool tree by default; the view switch offers Tree, Board (Step board `overview`), Table. Break-out. |
| 3   | Queue plan            | open when a row needs you; else quiet. All rows shown in queue order (the order is the content).                  |
| 4   | Running               | quiet                                                                                                             |
| 5   | Machines (live)       | open with the attention filter when a machine is not simply taking jobs; else quiet                               |
| 6   | Routing labels in use | open, filtered to labels no runner carries, when there is one; else quiet                                         |

```
1300 px
 ❯ crsp pool ▍                                                 [Ctrl+K]

 Pool                                                           See all
 What runs, what waits and why. Nothing to configure here.

 ▸ Running 8 · ▹ Starting 1 · ◷ Queued 11 · ◷ No runner fits 5

 The pool as a map              View  › Tree · Board · Table      Pause
┌──────────────────────────────── break-out, 1200 px ─────────────────────────────────┐
│ <PoolTree env>                                                                      │
│ demand tree (repository > job)      state word, route      supply tree (pool >      │
│                                     of the chosen item     system > machine > slot) │
└─────────────────────────────────────────────────────────────────────────────────────┘

 ◷ Queue plan ················································ 11 ⌄
 │ #  Job                  Why it waits                Start   Machine and runner
 │ 1  e2e (chromium)       waits for a slot            14:36   build-linux-01-5
 │ 2  terraform plan       no runner with its labels   ◷ Needs you
 │ 3  deploy check         reserved                    14:39   build-linux-01-6
 │ …  (eight rows, then See all)
 │                                              Open the queue plan ›

 ▸ Running ···················································· 8 ›
 ✗ Machines ··················································· 5 ⌄
 │ ✗ build-linux-02   Busy   4 of 4   <why sentence>
 │ ○ build-linux-03   Offline          <why sentence>
 │ ◌ mac-mini-01      Not taking jobs  <why sentence>
 │ + 2 ✓                                                    See all ›
 ◷ Routing labels in use ······································ ⌄
 │ pool-infra   3 jobs   no runner carries it
 │ gpu          2 jobs   no runner carries it
 │ + 4 ✓                                                    See all ›
```

- The view switch and Pause are words on the map's heading line, in the column; the part's own switch is hidden (`bare` where the part allows it) so the control appears once. The choice is remembered.
- Paused: the heading line shows `‖ PAUSED` and the held count in `text` weight 600, and stays until resumed.
- The part's side pane: from 1100 px it is the part's pane inside the break-out, at its right; below, the part's sheet.
- A queue row that needs you has the `◷ Needs you` words in `waiting` and a `waiting` 2 px bar at its left edge. No row fill.
- Rule 2: with the view on Board, the board's column totals stand in for nothing else on the page; the counts line stays (it counts states, the board counts steps).

```
360 px
 Pool                    See all
 ▸ Running 8   ▹ Starting 1
 ◷ Queued 11   ◷ No runner fits 5

 The pool as a map
 › Tree · Board · Table    Pause
 <PoolTree, trees stacked, the
  route as a line of chips>

 ◷ Queue plan ··········· 11 ⌄
 │ 1 e2e (chromium)
 │   waits for a slot · 14:36
 │   build-linux-01-5
 │ 2 terraform plan
 │   no runner with its labels
 │   ◷ Needs you
 ▸ Running ················ 8 ›
 ✗ Machines ··············· 5 ⌄
 ◷ Routing labels in use ··· ⌄
```

### jobs (Pool > Jobs)

Pool. **Leads:** the jobs, grouped by what they are doing, filtered for attention.

```
1300 px
 ❯ crsp pool jobs ▍                                            [Ctrl+K]

 Pool                                                           See all
 <lead>

 › All 48 · Queue 11 · Running 8 · Done 28 · Runs        <view options>
 / ▍Job, workflow or repository
 Filters ····················································· ›     (opens to the filter fields)


 ◷ waiting ··················································· 11 ⌄
 │ ◷ e2e (chromium)          octo/app #4121    14:36
 │      waits for a slot
 │ ◷ terraform plan          octo/infra #4119  ◷ Needs you
 │      no runner with its labels
 │ …  (eight rows, then See all)

 ▸ running ···················································· 8 ›
 ▹ starting ··················································· 1 ›

 ✗ failure ···················································· 5 ⌄
 │ ✗ migrations              octo/api #4102    13:58   build-linux-02
 │ …
 ✗ timed out ·················································· 1 ⌄
 ? lost ······················································· 1 ⌄
 ⊘ cancelled ·················································· 3 ›
 ✓ success ··················································· 18 ›

 ❯ crsp job list                              <footer>   <export>
```

- With the chip on All, the list is grouped by status word (`ui.jobState`), in the order above. Waiting and the failed kinds start open; running, starting, cancelled and success start quiet. With any other chip, or with a search, the list is flat and every row shows.
- A row is two lines: the name, repository and run (a link to the `run` screen), start, machine; under it, in `text-2`, the Why sentence when there is one. The Why button of the real page is not needed: the sentence is already there.
- The Filters line shows `jobsList.filters.summary` as its value when a filter is set.
- This list stays in the column (four short columns). At 1600 px and up the Machine column joins line 1; below, it is on line 2.

```
360 px
 › All 48 · Queue 11 · Running 8
   Done 28 · Runs
 / ▍Job, workflow or repository
 Filters ··················· ›

 ◷ waiting ·············· 11 ⌄
 │ ◷ e2e (chromium)
 │   octo/app #4121 · 14:36
 │   waits for a slot
 │ ◷ terraform plan
 │   octo/infra #4119
 │   no runner with its labels
 │   ◷ Needs you
 ▸ running ················ 8 ›
 ✗ failure ················ 5 ⌄
 ✓ success ··············· 18 ›
```

### repositories (Setup > Pool setup)

Setup: what is set, not what runs. **Leads:** the group Needs you when it has rows; else Using the pool. Primary: `repoSetup.actionBar.primary`; `actionBar.add` is an outlined button beside it.

```
1300 px
 ❯ crsp setup pool ▍                                           [Ctrl+K]

 Setup                              [ Add a repository ]  [ <primary> ]        Needs you
 <lead>                                                                        Using the pool
                                                                               Not using the pool
 Machines 5 · Runners 14 · GitHub App ✓ · Repositories 7                       GitHub App
                                                                               Switch to crsp runners
 ◇ <repoSetup.note.text>                              <note.action> ›          (page index)


 ◷ Needs you ·················································· 1 ⌄
 │ □ octo/infra        <aside>
 │                                                   <header action> ›

 ✓ Using the pool ············································· 6 ›
 · Not using the pool ········································· 1 ›
 · GitHub App ················································· ›
 · Switch to crsp runners ····································· ›

 ─────────────────────────────────────────────────────────────────────
 ● <actionBar.selected> 2                      Turn on · Turn off          (only while boxes are ticked)
```

- Tick rows are 40 px, `▣` / `□` drawn as real checkboxes with a 1 px `border`. A locked row shows `locked` in `text-3` and its box is inert.
- The selection line behaves like the save bar. While it shows, the primary in the title line is disabled (one primary at a time).
- GitHub App opens to three leader lines; Switch to crsp runners to its text and its outlined button.
- No repository activity here (jobs today, waits): that is Pool.

```
360 px
 Setup
 [ <primary>                ]
 [ Add a repository         ]
 Machines 5 · Runners 14
 GitHub App ✓ · Repositories 7
 ◇ <note>            <action> ›
 ◷ Needs you ·············· 1 ⌄
 │ □ octo/infra
 │   <aside>
 ✓ Using the pool ········· 6 ›
 · Not using the pool ····· 1 ›
 · GitHub App ·············· ›
 · Switch to crsp runners ·· ›
```

### suggestions (Analytics > Suggestions)

**Leads:** the first suggestion, written out as a short text to read. The rest are quiet lines in rank order with what they save at the right. Primary: `suggestions.primary` (Review the first change).

```
1300 px
 ❯ crsp analytics suggestions ▍                                [Ctrl+K]

 Analytics                               [ Review the first change ]
 <lead>

 › Do next · Tests · Guardrails
 › All · octo/app · octo/api · octo/data · …


 Suggestions, best first ······································ 6

 1  Jobs wait a median of 4 min for a slot on the linux pool         (20 px)
    octo/app

    <fixLabel>  Add 1 job slot to build-linux-01. The p95 wait
    would fall from about 9 min to about 3 min.

    Sure? ·························································· sure
    Saves a week ················································ 190 min
    Who decides ················································· <who>

 2  <title> ·············································· 120 min ›
 3  <title> ··············································· 60 min ›
 4  <title> ··············································· 45 min ›
 5  <title> ··············································· 20 min ›
 6  <title> ··············································· 10 min ›

 · <ui.graph.title> ············································· ›
```

- Suggestion 1 is always open. A quiet suggestion opens in place to the same three parts (repository, fix sentence, the three facts as leader lines). Opening one does not close the first.
- The numbers 1 to 6 are `text-2`; only the first title is 20 px. No colour on this screen except the primary and the current chips.
- The last line opens to the Pool tree local piece (`<PoolTree compact only="pool" marks={…}>`), in the column, marking where each change would act. It is quiet by default: a picture is there for whoever wants it.
- The same content as the real table (`suggestions.columns`) is one switch away: the word `ui.graph.view.table` at the right of the view line swaps the reading list for a list of aligned columns (a break-out). The choice is remembered. This screen has no `See all` in its title line.

```
360 px
 Analytics
 [ Review the first change  ]
 › Do next · Tests · Guardrails
 › All · octo/app · octo/api · …

 Suggestions, best first ··· 6

 1 Jobs wait a median of 4 min
   for a slot on the linux pool
   octo/app
   Add 1 job slot to build-…
   Sure? ················ sure
   Saves a week ····· 190 min
   Who decides ········ <who>
 2 <title, two lines at most>
   ················· 120 min ›
```

### add-machine (Setup > Machines > Add a machine)

Setup wizard. The step, lock, Stop and busy state come from the shared wizard part; this sheet says how they look.

**The wizard is a transcript.** The five steps are five lines down the column, in order. A step that is done is one quiet line with its answer at the right. The current step is open. Later steps are dim lines that cannot be pressed (`aria-disabled`, `text-3`). The page grows downward like a shell session, and there is never more than one open step.

```
1300 px, first run (step 1 current)
 ❯ crsp setup machines add ▍                                   [Ctrl+K]

 Add a machine                                                  ‹ Back

 ▸ 1 System ···················································· ⌄
 │ <step line>
 │
 │   ◉ Linux
 │   ○ Windows
 │   ○ macOS
 │
 │ Nothing has changed yet.                               [ Next ]

 · 2 How to join
 · 3 Review
 · 4 Joining
 · 5 Done

running (step 4 current)
 ✓ 1 System ················································ Linux
 ✓ 2 How to join ··································· <method label>
 ✓ 3 Review
 ▸ 4 Joining ·················································· ⌄
 │ <state line>
 │
 │   ✓ <progress 1>
 │   ▸ <progress 2> ▍
 │   · <progress 3>
 │
 │ One-time join code ·································· <oneTimeCode>
 │ ❯ <joinCommand>                                            Copy
 │
 │                             Stop        [ ▍ Waiting for the agent ]
 · 5 Done

done (step 5 current)
 ✓ 1 System ················································ Linux
 ✓ 2 How to join ··································· <method label>
 ✓ 3 Review
 ✓ 4 Joining
 ✓ 5 Done ······················································ ⌄
 │ <state line: the machine that joined>                        (20 px)
 │                                                    [ <primary> ]

failed (step 4 current)
 ✓ 1 System ················································ Linux
 ✓ 2 How to join ··································· <method label>
 ✓ 3 Review
 ✗ 4 Joining ·················································· ⌄
 │ <state line>                                   (hairline in problem)
 │
 │   ✓ <progress 1>
 │   ✗ <progress 2>
 │   · <progress 3>
 │
 │ Nothing has changed yet.                          [ Try again ]
 · 5 Done
```

- Done lines can be pressed to go back to that step, except while work runs. Later lines can never be pressed.
- The primary is at the bottom right of the open step, the only filled button on the page. While work runs it is disabled: `bg-2` fill, `text-2`, a steady caret and the busy word (`ui.busy.joining`), `aria-disabled`. Stop is a text button beside it, present exactly while `states[id].stop` is not null.
- Back (`ui.actions.back`) is a text link at the right of the title line; hidden while work runs.
- The join command is a prompt line with Copy; it wraps inside the column, never scrolls sideways.
- Paused, stopped and done after reload (the checklist in `AGENTS.md`) use the same shapes when the shell gives those states: paused is the running transcript with `‖` on step 4, the caret steady, and Resume as the primary; stopped is the failed transcript with `◷` in `waiting` and Start again; done after reload is the done transcript unchanged.
- No pool activity on this screen.

```
360 px, running
 Add a machine
 ✓ 1 System ··········· Linux
 ✓ 2 How to join ····· <label>
 ✓ 3 Review
 ▸ 4 Joining ··············· ⌄
 │ <state line>
 │  ✓ <progress 1>
 │  ▸ <progress 2> ▍
 │  · <progress 3>
 │ One-time join code
 │ <oneTimeCode>
 │ ❯ <joinCommand, wraps>
 │ Copy
 │ [ ▍ Waiting for the agent ]
 │ Stop                         (44 px text button, full width, under the primary)
 · 5 Done
```

### run (Pool > Jobs > a run)

Pool. **Leads:** the run's status line as the sentence of the page, then the Step board (scope `run`, subject from `?run=`) as a break-out. Nothing else.

```
1300 px
 ❯ crsp pool jobs run ▍                                        [Ctrl+K]

 Run #4118
 Run 4118 on octo/api: 3 of 7 jobs finished, 2 running, 2 waiting     (the board's status line, 20 px, live)

 View  › Board · Tree · Table
┌──────────────────────────────── break-out, 1200 px ─────────────────────────────────┐
│ Queued    Finding a runner    Waiting for room    Starting    Running    Finished   │
│           ◷ tflint            ◷ integration                   ▸ unit     ✓ lint     │
│           no runner with…     machine load too…               running 2… succeeded… │
│ <StepBoard scope="run" bare>                                                        │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

- The board's own title, status line and view switch are hidden (`bare`); this page writes the status line as its lead and the switch as a line of words, so each appears once.
- Cards: `bg-1`, radius 4 px, no border; the part's two lines unchanged. Column heads are `text-3` words with their count; an empty column is the part's thin line.
- The chosen job's details (`ui.steps.pane`) are the part's pane inside the break-out from 1100 px; below that the part's sheet.

```
360 px
 Run #4118
 Run 4118 on octo/api: 3 of 7
 jobs finished, 2 running,
 2 waiting
 › Board · Tree · Table
 <StepBoard run, phone form>
```

### runner (Pool > Machines > a machine > a runner)

Pool. **Leads:** the runner's status line and its Step board (scope `runner`, subject from `?runner=`). Then the machine's board (scope `machine`) under its own quiet heading: this screen is the machine's live page; the Setup machine page stays free of jobs.

```
1300 px
 ❯ crsp pool machines build-linux-01 runner ▍                  [Ctrl+K]

 build-linux-01-2
 <status line of the runner board, 20 px>

 · <runner facts as one line of pairs: kind, size, labels, state>

 View  › Board · Tree · Table
┌──────────────────────────────── break-out ──────────────────────────────────────────┐
│ <StepBoard scope="runner" bare>                                                     │
└─────────────────────────────────────────────────────────────────────────────────────┘

 ▸ build-linux-01 ············································· ⌄
 <status line of the machine board, 15 px>
┌──────────────────────────────── break-out ──────────────────────────────────────────┐
│ <StepBoard scope="machine" bare headingLevel=3>   a lane per runner;                │
│ an empty lane is one thin line                                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

- The machine board starts open when the machine has jobs that wait or run on another runner; else it is a quiet line.
- The current runner's lane is marked with the accent `›` before its heading and `aria-current`. Choosing another lane heading goes to that runner.
- Phone: the same order, each board in the part's phone form.

### ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

A settings page as a list of choices: every option is a line, the chosen one is marked, and choosing is immediate. No cards. **Order:** Layout, Theme, Graphs, Text size, Mode. All five are open (they are the page); the page index in the right margin jumps between them.

```
1300 px
 ❯ crsp settings ux ▍                                          [Ctrl+K]

 UX                                                                            › Layout
 The layout, the colours and the size of the text.                               Theme
 Each choice is saved at once.                                                   Graphs
                                                                                 Text size
                                                                                 Mode
 Layout
 How the console is arranged. The choice is saved at once.

 ◉ Zen (Current)                                              ┌──────┐
   <description>                                              │  ──  │   live preview, 96 × 60 px,
                                                              │  ─── │   drawn with the current theme
 ○ Classic                                                    └──────┘
   <description>                                              ┌──────┐
                                                              │▭▭▭▭▭▭│
 ○ Bulletin                                                   └──────┘
   <description>                                              …
 …

 Theme
 The colours of the console. The choice is saved at once.

 ◉ Zen (Default) ······························ [ Dark ● ● ● ● ]  [ Light ● ● ● ● ]
 ○ Phosphor ··································· [ Dark ● ● ● ● ]  [ Light ● ● ● ● ]
 ○ Tokyo Night ································ [ Dark ● ● ● ● ]  [ Light ● ● ● ● ]
 … (thirteen lines)

 Graphs ··············································· ◉ Blocks · ○ Dots
   ━━━━━╌╌╌╌╌   sample
   <help>
 Text size ·············································· [ − ]  100%  [ + ]
   <help>
 Mode ········································ ◉ System · ○ Dark · ○ Light
   <help>
```

- **Layout lines:** a radio list. Each option is two lines (name at weight 600, description in `text-2`) and, at the right end, a small live preview 96 × 60 px (64 × 40 on a phone): a 1 px `border` frame, radius 4 px, `bg-0` inside, with a few shapes drawn in `text-3`, `divider` and `accent` that say the layout's structure (Zen: three short centred lines, one in accent; Bento: one big and three small rounded shapes). `aria-hidden`; the words carry the meaning. Options are 24 px apart; the whole block is the press target.
- The current one is marked `◉`, its name followed by `(` `ux.current` `)`, with the accent `›` in the margin before it. Choosing another switches the app at once and stays on Settings > UX.
- **Theme lines:** first `Zen (Default)`, then the twelve, one line each: the name, leader dots, then two swatch chips labelled `ux.sides.dark` and `ux.sides.light`. A chip is 120 × 32 px, radius 4 px, filled with that side's `bg-0`, a 1 px frame in that side's `border`, the side word in that side's `text`, and four dots in its `text`, `accent`, `waiting` and `problem`. Each chip is a radio that sets theme and mode together. The current chip has a 2 px `--t-focus`-coloured ring 2 px outside it and `✓` before its word. These chips are the only filled shapes on any Zen page, and they are there because a colour can only be shown as a colour.
- The theme named Phosphor and the layout named Phosphor are in different lists under different headings; the layout's own theme is always written with `(Default)`.
- **Graphs, Text size, Mode:** one line each with the choices at the right as words with radio marks; the help in `text-2` under it. Graphs shows one sample line meter that redraws in the chosen style. Text size is a stepper; the page itself is the sample.
- No primary on this screen.

```
360 px
 UX
 The layout, the colours and …

 Layout
 How the console is arranged. …

 ◉ Zen (Current)        ┌────┐
   <description, wraps  │ ── │
   beside the preview>  └────┘
 ○ Classic              ┌────┐
   <description>        └────┘
 …
 Theme
 ◉ Zen (Default)
   [ ✓ Dark ● ● ● ● ] [ Light ● ● ● ● ]     chips under the name, 44 px high, each half the column
 ○ Phosphor
   [ Dark ● ● ● ● ] [ Light ● ● ● ● ]
 …
 Graphs
 ◉ Blocks · ○ Dots
 Text size
 [ − ]  100%  [ + ]
 Mode
 ◉ System · ○ Dark · ○ Light
```

## 5. Type

- **One face, monospace, everywhere:** `'JetBrains Mono Variable', ui-monospace, 'SF Mono', 'Cascadia Mono', Menlo, Consolas, monospace` (already a dependency). No second face. A reading column would take a text face well, but the brief asks for a terminal-feeling app, and here the calm comes from the measure, the line height and the light weights, not from a softer font. The variable font gives the light weight this layout needs.
- `font-variant-numeric: tabular-nums` everywhere.

| Step | Size / line height | Weight | Used for                                                                                         |
| ---- | ------------------ | ------ | ------------------------------------------------------------------------------------------------ |
| `s`  | 13 / 22            | 400    | sub-page line, column heads, key hints, page index, command echo, help text                      |
| `m`  | 15 / 26            | 400    | everything else: section lines, rows, facts, leads. 600 for names, numerals and the current item |
| `l`  | 20 / 30            | 400    | the sentence that leads a page: a needs-you item, a status line, the first suggestion's title    |
| `xl` | 32 / 40            | 300    | the page title                                                                                   |

- Four sizes and three weights (300, 400, 600), no more. No bold 700 anywhere. No big numerals: a number is part of a line, at the line's size, in weight 600.
- **Case:** as the data writes it. The prompt line's path and the jobs group heads are shown in lower case (CSS), as a shell would. No upper case, no letter-spacing, except `PAUSED` as the data writes it.
- A sentence never runs wider than the column (72 to 80 characters).
- Phone: `xl` is 26 / 34; `l` is 18 / 28; `m` stays 15 / 26; `s` stays 13.
- The text-size setting scales the root; the column's measure in characters stays, so the column gets wider in pixels and the margins give way.

## 6. Space and shape

- **Spacing scale:** 8, 16, 24, 40, 64, 96 px. The steps are far apart on purpose: things are either together or clearly apart.
- **Rhythm down the page:** top line; 16; sub-page line; 24; prompt line; 40; title; 8; lead; 64; first section. Between sections that are both quiet: 0 (they stack as a list of 44 px lines). Before and after an open section: 40. Before the key hints: 64. Bottom: 96.
- **Indent:** open content is indented two characters (2 ch) from the column edge; the hairline sits at the column edge.
- **Lines:** three hairlines exist, all 1 px: the left edge of open content (`divider`, or `waiting` / `problem`), the line above the save bar and under a stuck prompt line (`divider`), and the line under a search or command input (`border`). No rule between rows, no rule under headings, no frame around a section.
- **Borders:** 1 px `border` on inputs, outlined buttons, checkboxes, the layout preview and the command sheet. Radius 4 px on all of them. Nothing else has a border or a corner.
- **Fills:** the page is `bg-0` from edge to edge. `bg-1`: the command sheet, the save bar, the cards inside the shared parts. `bg-2`: the focus and selection band, a disabled primary. The primary button is filled `accent`. The theme swatch chips. Nothing else is filled; the state tints (`*-bg`) are used only inside the shared parts.
- **Box-drawing:** not used for frames. Characters only: the prompt `❯`, leader dots `·`, the line meters `━ ╌`, the fold marks `› ⌄`, the tree lines of the Pool tree part.
- **Density:** low by default, and it rises only where a person opens something. Section lines 44 px; rows 36 px (44 on a phone); at 1300 px Overview shows the needs-you sentences, the counts and the top of the board without scrolling.
- **Measure:** 72 characters to 1599 px, 76 at 1600, 80 at 1920. Break-outs as in section 2. The column is centred on the window; the page index hangs in the right margin and never pushes the column off centre.

## 7. Decoration and terminal feeling

Allowed, and how much:

- **Prompt `❯`** in `accent`: once, at the start of the prompt line; and in `text-3` before a command echo.
- **Caret `▍`:** one on the page: at the end of the prompt line, blinking 1200 ms. In the wizard a second, steady caret marks the progress line that is working.
- **The prompt line as breadcrumb and command line** is the layout's main terminal gesture: where you are is written as what you would type.
- **Leader dots** join a label to its value on every section line and fact. They are `text-3` and `aria-hidden`.
- **Line meters:** one character high: `━` for the filled part, `╌` for the rest, ten characters (sixteen in a break-out). Filled part in `text-2`; in `waiting` at or near the budget; in `problem` over it. The budget mark is a `╷` above its place. The numbers always follow. With Graphs set to Dots: `●` and `·`.
- **Glyphs with meaning** (section 9), always with their word.
- **Keycaps:** the key in a 1 px `border` box, radius 4 px, 13 px type. Only in the key hints and on the prompt line.
- **Live dot `●`** in the top line: it breathes (section 8). It is the one thing that moves when nothing happens, and it is slow enough to ignore.
- **Not allowed:** fills behind sections, cards, tiles, shadows (the command sheet has a hairline, not a shadow), gradients, glow, scan lines, ANSI bars, ASCII art, icons that are not text glyphs, big numerals, a second accent, colour on done, note or info states, any rule between rows.

## 8. Motion

Quiet: slow enough to feel like breath, short enough never to make a person wait.

| Event                                         | What moves                                                                                      | Time                        | Reduced motion  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------- | --------------- |
| A section opens or closes                     | Height grows from the line; content fades in; `›` turns to `⌄`                                  | 220 ms, ease-out            | swap            |
| A live number changes                         | The old value fades out, the new fades in, in place                                             | 300 ms                      | swap            |
| A section's state changes (well to needs you) | The glyph swaps; the section opens (as above); its hairline draws from top to bottom            | 400 ms                      | swap, opened    |
| A section that needed you becomes well        | It stays open until the person closes it or leaves the page; only the glyph and hairline change | 300 ms                      | swap            |
| A new needs-you sentence arrives              | It fades in at the end of the list; nothing above it moves                                      | 400 ms                      | swap            |
| A meter value changes                         | The boundary between `━` and `╌` moves                                                          | 200 ms                      | swap            |
| A job changes step (Step board)               | The part's own card move                                                                        | under 600 ms                | the part's swap |
| Page change                                   | The column fades in                                                                             | 150 ms                      | none            |
| Wizard step changes                           | The finished step folds to its line, the next opens                                             | 220 ms, one after the other | swap            |
| Save bar or selection line appears            | Fades in                                                                                        | 200 ms                      | swap            |
| Live dot                                      | Opacity 1 to 0.45 and back                                                                      | 4 s, ease-in-out, loops     | steady          |
| Caret                                         | Blink                                                                                           | 1200 ms steps               | steady          |

- **A page never folds by itself.** Data may open a section (something now needs you); only the person closes one. Lines never reorder.
- Nothing slides sideways, nothing bounces, nothing scales. Easing: `cubic-bezier(0.2, 0, 0, 1)`.

## 9. States

Colour never stands alone: every state is a glyph and a word. In this layout only waiting and problem are coloured at all.

| State                        | Glyph | Word (data)                                   | Colour role                            | Also                                                                    |
| ---------------------------- | ----- | --------------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| Running                      | `▸`   | `ui.jobState.running`                         | `text`                                 | section starts quiet                                                    |
| Starting                     | `▹`   | `ui.jobState.starting`                        | `text`                                 | quiet                                                                   |
| Waiting                      | `◷`   | `ui.jobState.queued` and the wait reason      | `text-2`; `waiting` when it needs you  | open when it needs you                                                  |
| Reserved                     | `◆`   | `ui.jobState.reserved`                        | `text-2`                               |                                                                         |
| Needs you                    | `◷`   | `ui.severity['needs-you']`                    | `waiting`                              | section open; hairline and row bar in `waiting`                         |
| Problem, failed, timed out   | `✗`   | `ui.severity.problem`, `failure`, `timed out` | `problem`                              | section open; hairline in `problem`                                     |
| Lost                         | `?`   | `ui.jobState.lost`                            | `problem`                              | open                                                                    |
| Cancelled                    | `⊘`   | `ui.jobState.cancelled`                       | `text-2`                               | quiet                                                                   |
| Done, success, taking jobs   | `✓`   | `success`, `ui.machineState.online`           | `text-2`                               | quiet; folded by the attention filter                                   |
| Note                         | `◇`   | `ui.severity.note`                            | `text-2`                               | the sentence in `text`                                                  |
| Busy machine                 | `▸`   | `ui.machineState.busy`                        | `text`                                 |                                                                         |
| Not taking jobs              | `◌`   | `ui.machineState.drained`                     | `text-2`                               | shown by the attention filter                                           |
| Offline                      | `○`   | `ui.machineState.offline`                     | `text-2`; `waiting` in Needs you       | shown by the attention filter                                           |
| Over budget                  | `✗`   | `ui.overBudget`                               | `problem`                              | its meter's filled part in `problem`                                    |
| Paused                       | `‖`   | `ui.graph.live.paused`                        | `text`, weight 600                     | lasting, on the map's heading line, with the held count                 |
| Empty                        | `·`   | the section's `empty` sentence                | `text-2`                               | a quiet line without a count                                            |
| Loading                      | `▍`   | `ui.busy.loading`                             | `text-2`                               | the section line with a steady caret in place of its count; no skeleton |
| Error                        | `✗`   | the error sentence + `ui.actions.tryAgain`    | `problem`                              | section open                                                            |
| Inert (not in the prototype) | none  | `ui.shell.notBuilt` as the title              | `text-3`                               |                                                                         |
| Disabled while busy          | `▍`   | the busy word                                 | `text-2` on `bg-2`                     |                                                                         |
| Current place                | `›`   | `aria-current`                                | `accent` glyph, `text` weight 600 word |                                                                         |

In a theme where accent and waiting differ, the rule holds: `accent` for place, primary and focus; `waiting` for needs you; `problem` for trouble; `ok`, `note` and `info` are not used by this layout's own drawing (the shared parts use them as they do everywhere).

## 10. Default theme: Zen (Default)

`src/layouts/zen/theme.ts`. Warm ink on warm paper, one persimmon. The done, note and info colours are near-neutral on purpose: they exist for the shared parts and stay quiet there too. Ratios are WCAG contrast against the three surfaces; a state colour is also checked on its own tint.

### Dark

| Variable         | Value     | On `bg-0` | On `bg-1` | On `bg-2` | On its tint    |
| ---------------- | --------- | --------- | --------- | --------- | -------------- |
| `--t-bg-0`       | `#121110` |           |           |           |                |
| `--t-bg-1`       | `#191817` |           |           |           |                |
| `--t-bg-2`       | `#262422` |           |           |           |                |
| `--t-text`       | `#e8e4dc` | 14.88     | 13.98     | 12.20     |                |
| `--t-text-2`     | `#a9a39a` | 7.54      | 7.09      | 6.18      |                |
| `--t-text-3`     | `#8f897f` | 5.44      | 5.11      | 4.46      |                |
| `--t-border`     | `#7a746b` | 4.08      | 3.83      | 3.34      |                |
| `--t-divider`    | `#2a2826` | 1.28      | 1.21      |           |                |
| `--t-accent`     | `#f08a5d` | 7.63      | 7.18      | 6.26      |                |
| `--t-on-accent`  | `#1a0f09` |           |           |           | 7.61 on accent |
| `--t-ok`         | `#a8b5a0` | 8.79      | 8.26      | 7.20      | 7.43           |
| `--t-ok-bg`      | `#1f231d` |           |           |           |                |
| `--t-waiting`    | `#f08a5d` | 7.63      | 7.18      | 6.26      | 6.55           |
| `--t-waiting-bg` | `#2d1d15` |           |           |           |                |
| `--t-problem`    | `#ff7b72` | 7.48      | 7.03      | 6.13      | 6.40           |
| `--t-problem-bg` | `#331a18` |           |           |           |                |
| `--t-note`       | `#a3b1bd` | 8.61      | 8.09      | 7.06      | 7.32           |
| `--t-note-bg`    | `#1d2226` |           |           |           |                |
| `--t-info`       | `#b9aec4` | 8.90      | 8.37      | 7.30      |                |
| `--t-focus`      | `#f08a5d` | 7.63      | 7.18      | 6.26      |                |

### Light

| Variable         | Value     | On `bg-0` | On `bg-1` | On `bg-2` | On its tint    |
| ---------------- | --------- | --------- | --------- | --------- | -------------- |
| `--t-bg-0`       | `#f5f2eb` |           |           |           |                |
| `--t-bg-1`       | `#fbf9f4` |           |           |           |                |
| `--t-bg-2`       | `#e9e4d9` |           |           |           |                |
| `--t-text`       | `#23211d` | 14.37     | 15.27     | 12.68     |                |
| `--t-text-2`     | `#56524a` | 6.95      | 7.39      | 6.13      |                |
| `--t-text-3`     | `#635e55` | 5.76      | 6.12      | 5.08      |                |
| `--t-border`     | `#78736a` | 4.21      | 4.48      | 3.71      |                |
| `--t-divider`    | `#dcd7cc` | 1.28      | 1.36      |           |                |
| `--t-accent`     | `#a8431a` | 5.39      | 5.73      | 4.76      |                |
| `--t-on-accent`  | `#ffffff` |           |           |           | 6.03 on accent |
| `--t-ok`         | `#4c5c45` | 6.42      | 6.83      | 5.66      | 5.79           |
| `--t-ok-bg`      | `#e6e8dc` |           |           |           |                |
| `--t-waiting`    | `#a8431a` | 5.39      | 5.73      | 4.76      | 4.78           |
| `--t-waiting-bg` | `#f3e2d6` |           |           |           |                |
| `--t-problem`    | `#b3221c` | 5.94      | 6.31      | 5.24      | 5.08           |
| `--t-problem-bg` | `#f4dcd6` |           |           |           |                |
| `--t-note`       | `#44566a` | 6.74      | 7.17      | 5.95      | 6.00           |
| `--t-note-bg`    | `#e2e6e8` |           |           |           |                |
| `--t-info`       | `#5f5170` | 6.48      | 6.89      | 5.72      |                |
| `--t-focus`      | `#a8431a` | 5.39      | 5.73      | 4.76      |                |

- Every text and state colour is at least 4.5 to 1 on `bg-0` and `bg-1` and on its own tint; all but `text-3` in dark (4.46) also on `bg-2`. **So `text-3` is never drawn on `bg-2`:** a line under the focus band shows its dots and marks in `text-2`. `border` is at least 3 to 1 on all three surfaces.
- `divider` is a quiet line by design (hairlines beside open content); it never carries meaning alone: the fold mark `⌄` and the indent say the same.
- Waiting and problem are two reds of a family in this theme. They are told apart by glyph (`◷` against `✗`) and word everywhere, and by hue: persimmon orange against a pinker, lighter red in dark (`#f08a5d` / `#ff7b72`), brown-orange against crimson in light (`#a8431a` / `#b3221c`). The coder checks them side by side on the jobs screen (section 11).
- Layout-derived colours: none are needed. The layout draws with the variables as they are; the disabled primary is `bg-2` with `text-2`. No colour literal outside `theme.ts`.
- Other themes: the layout is flat on `bg-0`, so every one of the twelve works without a special case, including the near-black Terminal themes. In themes where `text-3` equals `text-2` nothing changes.

## 11. What the coding agent must check by eye

1. Squint at Overview at 1300 px: one column, mostly empty window, and the only colour is on the needs-you lines, the current place and (elsewhere) the primary. If a done or note state is green or blue, it is wrong.
2. No box anywhere: no card, no tile, no fill behind a section, no rule between rows. Only the three hairlines and the bordered controls of section 6.
3. The column is centred and holds 72 characters at 1300 px, 76 at 1600, 80 at 1920; no sentence is wider. The margins are empty except the page index on machine, repositories and ux.
4. Break-outs (boards, the tree, the chart, wide lists) sit on the same centre axis as the column and take the widths of section 2; the text before and after them is back in the column. A break-out has no frame.
5. Quiet and open: on each screen the sections start as this sheet says. With the demo pool, Overview opens Needs you, the board, Machines and Best next change, and nothing else. Press See all: everything opens; press again: back.
6. The attention filter: Overview and Pool lists show only rows that need attention, then `+ n ✓ See all`. Setup lists (machines, repositories) show every row.
7. With an empty pool state (nothing waits): Overview's lead is the one sentence `Nothing needs you.` and the page is quiet lines. Check it by forcing the data once; do not ship the override.
8. Setup screens show no job, queue or load now. Nothing appears twice on one screen; the machines list is one list; a board's status line and view switch appear once.
9. The wizard in first run, running, done and failed (and paused, stopped, done after reload when the shell has them): it reads top to bottom as a transcript; later lines cannot be pressed; Stop is there exactly while work can stop; the primary is disabled and says the busy word while work runs; Done shows the result.
10. 768 and 1024 px: the page looks like a sheet with margins, the top line fits on one line with all seven areas at 44 px targets. Phone, 360 px: line pairs wrap two per line; every tap target is at least 40 px high; the join command wraps; nothing is fixed at the bottom; no sideways scroll.
11. Waiting against problem in Zen (Default), dark and light, on the jobs screen: the two are told apart at a glance by glyph and word, and the hues do not read as the same colour.
12. Three themes at least (Zen default; one dark, such as Catppuccin; one light, such as Gruvbox light) at 390, 768, 1300 and 1920 px: text on `bg-0` reads, the focus band is visible, the swatch chips on Settings > UX show each theme's own colours and are not recoloured by the current theme.
13. Settings > UX: choosing a layout line or a swatch chip changes the app at once and the page stays; the marks move; Phosphor the theme and Phosphor the layout cannot be mixed up.
14. Motion: a section opens in about a fifth of a second and nothing else on the page jumps; the live dot is slow enough to ignore; under reduced motion nothing moves and the caret is steady. The page never closes a section by itself.
15. Keyboard: `j` / `k` walk the section lines, `→` and `←` open and close, the focus band and bar are visible on every line, `/` turns the prompt line into the command line and `Esc` gives the path back.
16. The human check no test can make: the page feels calm and not empty-handed; the words read as a person would say them; the next action is the obvious one.
