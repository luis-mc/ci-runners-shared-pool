# Neon (round three b, LOOK80): design sheet

Credits: as the table in `V3-BRIEF.md` ("Who designs and who codes"). This sheet replaces the LOOK78 sheet for Neon. The coding agent rebuilds `src/layouts/neon/` to it; the LOOK78 code is the start for structure, the round-two code (`src/concepts/c06/` at commit `e9a660a7~1`) is the start for the look. Where the sheet is silent, pick the plainest option. Every word on screen comes from `src/data.ts` and `src/pages.ts`; this sheet names the field and invents no word.

## 0. Why this sheet exists

The owner, 30 Nov, after seeing round three: "update neon design to be closer to the original" (the round-two Neon, slot c06) and, earlier, "bring back a bit more neon lights and movement".

Round three read the owner's first note ("a little less gradients in buttons and titles") as "almost none, and glow on four things only". The result is calm, flat and correct, and it no longer looks like a neon sign. Screenshots of both, same data, are in `design/neon/`:

| File                                                      | Shows                                                               |
| --------------------------------------------------------- | ------------------------------------------------------------------- |
| `original-overview-1300.png`, `original-overview-390.png` | the original Overview: gradient hero, glowing cards, lit keys       |
| `original-overview-1300-machines.png`                     | the original machine blocks: segmented glowing meters, colour heads |
| `original-pool-1300.png`, `original-pool-390.png`         | the original Pool > Overview: lit tiles, the queue plan rows        |
| `original-machines-1300.png`, `original-machines-390.png` | the original Setup > Machines                                       |
| `original-jobs-1300.png`, `original-jobs-390.png`         | the original Pool > Jobs: lit chips, key-shaped filters             |
| `original-add-machine-1300.png`                           | the original wizard: step cards, the current one lit                |
| `original-overview-1300-light.png`                        | the original in light mode: the glow at a third                     |
| `round-three-overview-1300.png`                           | round three (LOOK78), for the comparison below                      |

### What made the original read as neon

| Trait           | The original (c06)                                                                                                                                                | Round three (LOOK78)                                     | Round three b                  |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------ |
| Tube-light text | Logo, page title and hero sentence are a pink to violet to cyan tube; the hero sentence is up to 76 px with a pink halo behind it                                 | Flat white, 40 px, no halo                               | **Back** (section 7, G1 G2)    |
| Glowing edges   | Every lit thing has a coloured edge and a soft halo in the same colour: tiles, need cards, machine blocks, chips, the current menu key, the wizard's current step | 1 px grey-violet edges; glow on four things only         | **Back**, in three strengths   |
| Lit keys        | Menu items and filters are keycaps: 1.5 px edge, 4 px bottom edge; the pressed one glows pink inside and out                                                      | Flat pills                                               | **Back**                       |
| Lit state chips | A chip is a small lit key: tone edge, 3 px bottom, 12% tone fill, halo                                                                                            | Flat tint pills                                          | **Back**                       |
| Colour per card | Each card has a 5 px left bar and a title in its own colour (pink, cyan, green, violet, amber)                                                                    | Every card the same, a small pink `◆`                    | **Back**                       |
| Big numerals    | 36 to 56 px, a gradient from the tone colour to white                                                                                                             | 28 px flat                                               | **Back**                       |
| Segment meters  | 14 px bars cut into segments, glowing in their level colour                                                                                                       | A thin smooth track, no glow                             | **Back**                       |
| Dark field      | Violet-black page with two corner halos, pink at the top left and cyan at the top right                                                                           | One faint violet halo at the top centre                  | **Back**                       |
| Primary button  | A pink to cyan tube with a pink halo                                                                                                                              | Flat pink                                                | **Back, one per page**         |
| Motion          | A blinking caret, a pulsing active chip, a spinner, halos that come up on hover                                                                                   | A slow breath on running dots                            | **Back, and more** (section 8) |
| Density         | Roomy: 44 px controls, 16 to 24 px card padding, 24 px hero corners                                                                                               | Tighter                                                  | The original's                 |
| Arrangement     | Hero with six need cards, then tiles, then three coloured cards, then machine blocks                                                                              | Hero with two need rows; tiles; Step board; folded cards | **Round three's** (see below)  |

### What stays from round three

The original had faults the owner and the join already had fixed; they stay fixed.

1. **Colours only from `--t-*`.** The original wrote its own colour literals. Every recipe below is a theme variable or a `color-mix` of one, so the neon follows the theme. Literals live only in `theme.ts`.
2. **The round-three screens and rules:** all eleven screens, Setup shows no live jobs, Pool configures nothing, nothing twice on a screen, the shared parts (Step board, Pool tree), Settings > UX, `run` and `runner`.
3. **Needs you is two short rows** from `data.needsYou`, not six cards (the original repeated the Doctor findings and the header status).
4. **No overlap.** Nothing floats over content: the key hints are in flow at the end of the page (LOOK79), the save bar and the selection bar are sticky inside the flow with the page padded for them, the review bar never covers a control.
5. **Chips wrap.** Every chip row, key row and menu row wraps; no row scrolls sideways except the machine page's section bar on a phone. A chip's text wraps inside the chip when it is longer than the line.
6. **Contrast 4.5 to 1, tap targets 40 px on a phone** (LOOK78 fix), headings at their sheet sizes, one live chip.
7. **A gradient on fewer things than the original** (the owner's first note still counts): the tube gradient is on the logo, the page title, the hero sentence, the big numerals and **one** primary button per page. The original also put it on every `Open` button inside the hero; those are now outlined keys.

## 1. Name, slug, one line

- **Name:** Neon. **Slug:** `neon`. Default theme name: `Neon (Default)`.
- **One line:** a night street of signs: violet-black, and every live thing is a lit tube with its own colour and halo.
- **What the person feels:** the pool is switched on. The sentence at the top is a sign you can read from across the room; each card hums in its own colour; what runs right now breathes.
- **Unmistakable at a glance by:** the pink to violet to cyan tube sentence; keycap menu with one key glowing pink; tiles with a lit top edge and a huge numeral; segmented glowing meters; chips like small lit keys.
- **Range:** fun, modern-cool; the loudest layout of the fourteen. Not a copy of any product or known terminal theme.

## 2. The frame

Top to bottom, all in flow (nothing fixed except where said):

1. **Header**, wraps. Left: the logo, `◆` and `nav.header.product` (17 px weight 700): the glyph is a pink tube (G1), the name is tube text (G2 without the halo). Then lit chips (G3): the pool status (`nav.header.status`, tone `ok` with `✓` when all machines are online, `waiting` with `◷` when not) and the live chip (`●` and `nav.header.live`, tone `note`; its dot breathes). Right: the Commands button (`ui.shell.commands`, `ui.shell.paletteHint` as a keycap) and the user button (`◍`, `nav.header.login`), both outlined pills (section 6).
2. **Horizon line:** 2 px, full width of the measure, `var(--nn-tube)` drawn left to right, with a glow under it (G13) and one slow light running along it (motion M2).
3. **Area menu:** the seven areas as **keys** (section 6), 44 px high, 8 px apart, wrapping. Current: the lit key (G4). Inert (`href: null`): dashed edge, `text-2`, no thick bottom, `aria-disabled="true"`. Each key has its number (1 to 7) as a small tag on its top right corner; Alt and the number opens it.
4. **Title block:** the trail when the page has one (13 px, `›` between), then the page title as tube text (`clamp(28px, 4.5vw, 44px)`, weight 800), then the lead (`text-2`, at most 60 characters wide) on its own line. The page's command, when it has one, is a dashed command chip beside the title. The page's one primary button sits at the right of the title line at 1024 px and up.
5. **Sub-page row:** pills 44 px high, wrapping. Current: `note` edge and text, 12% `note` fill, halo (G5). Others `text-2`, no edge; hover: `divider` edge, `text`. Inert: `text-3` with a line through.
6. **Page area:** a column of blocks, 20 px apart.
7. **Key hints (the foot):** in flow at the end of the page, a rounded bar (radius 16, `bg-1`, 1.5 px `divider` edge): the hints of `nav.keys` as keycap and label pairs, wrapping; when the page has a command (`data.pages[screen].cli`), `❯` in `accent`, the command in `ok` and a `Copy` button (`ui.actions.copy`). 32 px above it, 32 px under it (plus the review bar's height). It never floats.
8. **Primary button on a phone:** a full-width bar in flow directly above the key hints.

The command palette (Commands or Ctrl+K): a centred card 560 px wide, radius 18, `bg-1`, 1.5 px `accent` edge with the halo G8 in `accent`; the search input on top with the blinking caret (M1); rows of `nav.commands` with the hint as a keycap; the chosen row is a lit key; an inert row is dashed and shows `ui.shell.notBuilt`; empty: `ui.shell.commandsEmpty`.

### Desktop, 1300 px

```
  ◆ CI Runners Shared Pool  [◷ 4 of 5 machines online] [● live updates]      ( Commands [Ctrl+K] ) ( ◍ demo-admin )
  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ pink ━━━━━━ violet ━━━━━━ cyan ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  ← a light runs along it
  ╔Overview¹╗ ┌Setup²┐ ┌Pool³┐ ┌╌Doctor⁴╌┐ ┌Analytics⁵┐ ┌Settings⁶┐ ┌╌Help⁷╌┐      keys; ╔ ╗ = the lit key
  Pool › Jobs
  P o o l   ⟦❯ crsp job list⟧                                                    [ primary, when the page has one ]
  What runs, what waits and why. Nothing to configure here.
  (Overview) (Live) (Queue Analysis) ((Jobs)) (Machines)                         (( )) = the lit pill, cyan
  ┃ blocks, 20 px apart, side margin 40
  ┃ ...
  ╭ [/] search   [Enter] open   [?] keys   [j / k] Move                      ❯ crsp job list  ( Copy ) ╮  in flow
  ╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

### Phone, 360 and 393 px

```
┌────────────────────────────────────┐
│ ◆ CI Runners Shared Pool           │ wraps
│ [◷ 4 of 5 machines online]         │ chips wrap
│ [● live updates]                   │
│ ( Commands ) ( ◍ demo-admin )      │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ │
│ ┌ ☰ Menu: Jobs ──────────────────┐ │ one key, 44 px, opens the seven keys in flow
│ Pool › Jobs                        │
│ P o o l                            │ tube title, 28 px
│ What runs, what waits and why. ... │
│ (Overview) (Live) ((Jobs)) ...     │ wraps to two lines, never scrolls
│ blocks, one column, margin 12      │
│ [ primary button, full width     ] │ in flow
│ ╭ [/] search  [?] keys           ╮ │ in flow, last thing on the page
│ ╰ ❯ crsp job list  ( Copy )      ╯ │
└────────────────────────────────────┘
```

- The Menu key (`ui.shell.menuHere`, a colon, `ui.screens[screen]`) opens the seven area keys under it as a full-width column, in flow (it pushes the page down; it is not a sheet over the content). `aria-expanded`; close with the same key (`ui.shell.menuClose`).
- The lead stays on a phone (the original had it), at most three lines.

### How the frame changes

| Width    | Header                       | Area menu                      | Title                      | Blocks                                    | Key hints                    |
| -------- | ---------------------------- | ------------------------------ | -------------------------- | ----------------------------------------- | ---------------------------- |
| 360, 393 | wraps to three or four lines | one Menu key, opens in flow    | 28 px, primary at the foot | one column, margin 12, card padding 16    | two hints, command wraps     |
| 768      | two lines at most            | keys wrap to two lines at most | 34 px                      | tiles 3 across, cards 2 across, margin 24 | all hints, command on line 2 |
| 1024     | one line                     | one line                       | 40 px, primary at right    | tiles 4 to 6 across, margin 32            | one line                     |
| 1300     | one line                     | one line                       | 44 px                      | as 1024, margin 40, card padding 24       | one line                     |
| 1600     | one line                     | one line                       | 44 px                      | margin 56                                 | one line                     |
| 1920     | one line                     | one line                       | 44 px                      | measure 1720 px, centred                  | one line                     |

## 3. Every screen

### The building blocks

All recipes named G1 to G14 are in section 7; motion M1 to M8 in section 8.

- **Card:** `bg-1`, 1.5 px `divider` edge, a **5 px left bar in the card's colour** `--a`, radius 18, padding 24 (16 on a phone). The head: the title (20 px weight 700) **in the card's colour**, the count as a tag (`--a` at 22% as fill, `--a` as text, radius 8), and at the right the card's command chip or its controls. The hint is the line under the head in `text-2`. A card does not glow at rest; on hover or focus inside, its edge goes to `--a` at 55% and it takes the faint halo G6 (M7).
- **Card colours** (`--a`), fixed by what the card is about, so a person learns them: `accent` (pink) for things to act on and lists of machines; `note` (cyan) for live things (jobs, the board, the map); `ok` (green) for labels and savings; `info` (violet) for time and history; `waiting` (amber) for the queue and "needs you"; `problem` only for a failed state card.
- **Hero:** radius 24, 1.5 px `divider` edge, the two-corner fill and the wide halo (G7).
- **Tile** (a lit sign): radius 14, `bg-1`, edge 1.5 px in the tone mixed with `divider`, **4 px top edge in the tone**, the halo G6. Label 13 px `text-2` with the tone glyph in the tone colour; the numeral `clamp(36px, 4.5vw, 56px)` weight 800 as the tone gradient (G2b); unit 14 px `text-2`; the spark line (when the tile has one) in the tone with G1; the link as an outlined pill. A tile whose tone is `off` has no halo.
- **Lit chip** (a state chip, G3): radius 8, 1.5 px tone edge with a 3 px bottom edge, 12% tone fill, tone text weight 600, a glyph and a word, the small halo. Tone `off`: no halo. Text wraps inside the chip.
- **Key** (a toggle, a filter, a menu item): radius 10 (12 in the area menu), `bg-2` fill, 1.5 px `border` edge with a **4 px bottom edge**, 44 px high; pressed or current: the lit key G4. A count inside a key is a small round tag.
- **Row** (in place of a ruled table row): a real `table` with `border-collapse: separate; border-spacing: 0 6px`; each row a rounded bar (radius 10), fill `--nn-row` (section 10), a 3 px left edge in the row's state colour when it has a state. Column heads 12 px upper case `text-2`. A row that needs you: the left edge `waiting` and the fill mixed with 10% `waiting`. On a phone each row is a block (radius 12, 1.5 px `divider` edge; a `waiting` or `problem` edge when flagged) with its cells as label and value pairs.
- **Command chip:** dashed 1 px `border` edge, radius 8, `bg-0` fill, `❯` and the command in `ok`; copies on click.
- **Meter** (segment meter, G9): label, a 14 px bar cut into 7 px segments with 3 px gaps, text at the right in the level colour, weight 700.
- **Folded block:** a `details` whose summary is 44 px, `note` text weight 600, `▸` or `▾`; used for a section that is empty or already shown by a shared part on the same screen.

Under 1024 px every block is full width in the order written, unless said.

### 3.1 overview

What leads: the tube sentence. On this screen only, the pool status chip is not drawn in the header: the hero says it, once.

1. **Hero** (G7), two parts, 7 | 5 at 1024 px and up, stacked under it:
   - Left: the kicker (`◆` and `ui.sections.pool`, 13 px upper case, letter spacing 0.12em, `accent`); **the sentence** `nav.header.status` as the tube (G2), `clamp(32px, 6.5vw, 76px)`, weight 800, line height 1.02, letter spacing -0.03em; under it one line: the live chip, `ui.asOfLabel` with `data.asOf` in `text-2`, and the caret `▍` (M1). On load the sentence strikes once like a tube (M4).
   - Right: **Needs you**: the count in a filled amber tag (`waiting` fill, `on-accent` text, weight 800, halo G8 in `waiting`), the title `ui.sections.needsYou` in `waiting` 18 px; then one **need row** per item of `data.needsYou`: `bg-0` fill, 1.5 px `waiting` edge, radius 14, halo G8; inside: `◷`, the sentence (three lines at most), and the `action` as an outlined pill (hover: G11). Empty: `✓` and `ui.empty.needsYou` in `text-2`, no edge, no halo.
2. **Lit strip:** the four count tiles and the two savings tiles, six across at 1300 px and up, three by two from 768, two by three on a phone. Tones: Running `ok`, Starting `note`, Queued `waiting`, No runner fits `problem`, minutes `info`, money `ok`. The Running tile's halo breathes (M3). On load the tiles light one after another (M5).
3. **Where the jobs are | side** (8 | 4):
   - Left: a card (`--a: note`) holding `<StepBoard scope="overview" bare>`; the part's title, view switch and Pause are in the card head; the switch is a row of keys.
   - Right, stacked: `Best next change` (`--a: accent`; the line 20 px weight 600; the saving in `ok`; the link as an outlined pill with `→`), `Next to start` (`--a: note`; three rows on `--nn-row`: job, lit chip, when; the link), `Routing labels` (`--a: ok`; each label a tag: 1 px `ok` edge, 10% `ok` fill, `ok` text).
4. **Machines** (card, `--a: accent`, command chip): one **machine block** per machine in `auto-fit` columns of at least 300 px. A block: `--nn-row` fill, radius 14, edge 1.5 px in its colour `--m` mixed with `divider`, the halo G9 (`--m`: `ok` when fine, `problem` when over its budget, `waiting` when offline or not taking jobs); the name 17 px weight 700 with the pool size; the status as a lit chip when `status` is set; the CPU and memory segment meters. Running job names are **not** shown (the board shows them; the original showed them). On load the meters fill (M6).
5. **Jobs over time** (card, `--a: info`): the legend as small lit chips; the axis with the now label in `accent`; per machine a violet heading and one 30 px track per slot; spans as rounded bars (radius 7, 1.5 px edge in the state colour, 22% fill); a **running** span has the halo G14 and breathes (M3); a forecast is dashed with no fill; the now line is a 2 px `accent` line with G13. The track's hour marks are 1 px `divider` lines. Scroll buttons and `Show as table` from the data as outlined pills. On a phone the span text is hidden (glyph only) and the label column is 52 px; the chart never scrolls the page.

Desktop:

```
╭══════════════════════════════════════════════════════════╤═══════════════════════════════════════════╮ halo
║ ◆ THE POOL                                               │ [2] Needs you                             ║
║                                                          │ ╭ amber edge, halo ─────────────────────╮ ║
║ 4 of 5 machines online          ← tube, 76 px, pink      │ │ ◷ build-linux-03 is offline since     │ ║
║                                   to violet to cyan,     │ │   2026-11-28 22:14. ...      ( Open ) │ ║
║ [● live updates]  Data as of 2026-11-29 14:32 ▍          │ ╰───────────────────────────────────────╯ ║
║                                                          │ ╭───────────────────────────────────────╮ ║
║                                                          │ │ ◷ octo/infra waits for a ... ( Open ) │ ║
╰══════════════════════════════════════════════════════════╧═══════════════════════════════════════════╯
┏━━ green ━━━━━━┓┏━━ cyan ━━━━━━━┓┏━━ amber ━━━━━━┓┏━━ red ━━━━━━━━┓┏━━ violet ━━━━━┓┏━━ green ━━━━━━┓
│ ✓ Running     ││ ● Starting    ││ ◷ Queued      ││ ✕ No runner   ││ ◔ Minutes     ││ $ Money saved │
│ 8   (breathes)││ 1             ││ 11            ││   fits  5     ││ 1 384 min     ││ $11.07        │
│ ▁▂▃▅ (Open →) ││ (Open →)      ││ (Open)        ││ (Open)        ││ (Open)        ││ estimate      │
╰───────────────╯╰───────────────╯╰───────────────╯╰───────────────╯╰───────────────╯╰───────────────╯
▌╭ Where the jobs are   ┌Board┐┌Tree┐┌Table┐ ( ‖ Pause ) ─────────╮ ▌╭ Best next change [5] ──────────╮
▌│ crsp: 9 running, 13 waiting, 28 finished                       │ ▌│ Jobs wait a median of 4 min ... │
▌│ QUEUED 0 │ FINDING 6 │ WAITING FOR ROOM 7 │ START 1 │ RUN 8 │ 28│ ▌│ Saves about 190 min a week      │
▌│ octo/app 15 jobs                                               │ ▌│ ( Open it in Analytics → )      │
▌│          │           │ [◷ lint] [◷ e2e..] │[◔ type.]│[● unit]│✓ 8│ ▌╭ Next to start [11] ────────────╮
▌│ octo/api 11 jobs                                               │ ▌│ e2e (chromium) [◷ Waiting for   │
▌│          │           │ [◷ deploy check]   │         │[● unit]│✓ 6│ ▌│ room]  starts about 14:36       │
▌╰────────────────────────────────────────────────────────────────╯ ▌╭ Routing labels ────────────────╮
                                                                    ▌│ [gpu] [linux] [macos] ...       │
▌╭ Machines [5] ───────────────────────────────────────────────────────────── ⟦❯ crsp machine list⟧ ───╮
▌│ ╭ green halo ───────────────╮ ╭ red halo ─────────────────╮ ╭ green halo ───────────────╮           │
▌│ │ build-linux-01 8 CPU/24GiB│ │ build-linux-02 6 CPU/20GiB│ │ win-build-01 6 CPU/16 GiB │           │
▌│ │ CPU    ▮▮▮▮▮▮▮▯▯▯ 5 of 8  │ │ [✕ over its load budget]  │ │ CPU    ▮▮▮▯▯▯▯▯▯ 2.1 of 6 │           │
▌│ │ Memory ▮▮▮▮▮▮▯▯▯▯ 14.9..  │ │ CPU    ▮▮▮▮▮▮▮▮▮▯ 5.5 of 6│ │ Memory ▮▮▮▯▯▯▯▯▯ 5.6 ..   │           │
▌│ ╰───────────────────────────╯ ╰───────────────────────────╯ ╰───────────────────────────╯           │
▌╭ Jobs over time ──────────────────────────────────────────────────────────────────────────────────────╮
▌│ [● running] [◷ waiting] [✓ done] [╌ forecast]                 13:00   13:30   14:00  ┃14:32          │
▌│ build-linux-01                                                                       ┃               │
▌│ slot 1  ╭──── unit ────╮      ╭── lint ──╮          ╭═══ typecheck ═══╗ ╌╌ e2e ╌╌╌   ┃ ← now, pink   │
```

Phone:

```
╭══════════════════════════════╮
║ ◆ THE POOL                   ║
║ 4 of 5 machines              ║ tube, 32 px, breaks between words
║ online                       ║
║ [● live updates]             ║
║ Data as of 2026-11-29 14:32 ▍║
║ [2] Needs you                ║
║ ╭ amber ───────────────────╮ ║
║ │ ◷ build-linux-03 is ...  │ ║
║ │ ( Open                 ) │ ║
║ ╰──────────────────────────╯ ║
╰══════════════════════════════╯
┏━ green ━━━━━┓┏━ cyan ━━━━━━┓
│ ✓ Running  8││ ● Starting 1│   two by three
▌╭ Where the jobs are ─────────╮   the part's phone form
▌╭ Best next change [5] ───────╮
▌╭ Next to start [11] ─────────╮
▌╭ Routing labels ─────────────╮
▌╭ Machines [5] ───────────────╮   one block per line
▌╭ Jobs over time ─────────────╮   glyph-only spans
```

### 3.2 machines (Setup > Machines)

A Setup screen: no job, no queue, no load of the moment, **and so nothing breathes here** except the header's live dot. The lights are on, steady.

1. Tool line (wraps): the search pill (`/` in `accent` weight 700, placeholder `machinesList.search`; focused: `note` edge and G5), the state filters as keys with counts, the count text in `text-2`. The primary button `machinesList.primary.label` (the tube button, G10) is at the right of the title line.
2. **Machines** card (`--a: accent`, count tag, command chip): the list as rows, the six columns of `machinesList.columns`.
   - Machine: the name weight 700, a link (`note`) to the machine screen.
   - System: `text-2`.
   - Pool: two segment meters, 10 px tall, 120 px wide, each with its short label before and its text after. The fill is `info` with G9 at half strength: a setting, so no state colour. `percent: null`: no meter, a lit chip in `waiting` with `◷`.
   - Load budget: text.
   - State: a lit chip (section 9).
   - Action: an outlined pill with `row.action.label`.
   - The row's left edge takes the state colour.
3. Empty: the card holds `machinesList.empty` and the primary button under it.

Desktop:

```
Setup › Machines
M a c h i n e s   ⟦❯ crsp machine list⟧                                              [ Add a machine ] tube
Machines, runners and sizes. Change things here.
(Summary) ((Machines)) (Runners) (Images and caches) (Size and backends) (Pool setup)
( / Search machines        )  ╔Online 3╗ ┌Finishing jobs 0┐ ┌Not taking jobs 1┐              5 machines
▌╭ Machines [5] ──────────────────────────────────────────────────────── ⟦❯ crsp machine list⟧ ────────╮
▌│ MACHINE          SYSTEM        POOL                          LOAD BUDGET   STATE             ACTION   │
▌│▌build-linux-01   linux amd64   CPU    ▮▮▮▮▯▯▯▯ 8 of 16 CPU   80% memory,   [▶ Busy]   ( Change the  │
▌│▌                               Memory ▮▮▮▯▯▯▯▯ 24 of 64 GiB  80% CPU                    pool size ) │
▌│▌mac-mini-01      macos arm64   [◷ not set]                   70% memory,   [◷ Not taking jobs] (..) │
▌│▌build-linux-03   linux amd64   CPU    ▮▮▮▮▯▯▯▯ 4 of 8 CPU    80% memory,   [○ Offline]      ( .. )  │
▌╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone: each machine is a row block; the state chip sits at the top right of the block and wraps under the name when the two do not fit; the action is a full-width pill; the primary button is in flow above the key hints.

```
( / Search machines            )
╔Online 3╗ ┌Finishing jobs 0┐
┌Not taking jobs 1┐  5 machines
▌╭ Machines [5] ───────────────╮
▌│╭────────────────────────────╮
▌│▌build-linux-01    [▶ Busy]  │
▌│▌System   linux amd64        │
▌│▌CPU      ▮▮▮▮▯▯▯▯ 8 of 16   │
▌│▌Memory   ▮▮▮▯▯▯▯▯ 24 of 64  │
▌│▌Load budget 80% memory, ..  │
▌│▌( Change the pool size    ) │
▌│╰────────────────────────────╯
[ Add a machine                ]
```

### 3.3 machine (Setup > Machines > one machine)

A Setup screen: no Step board, no jobs, nothing breathes.

- The title line: the trail, the machine name as the tube title, and at its right the outlined pill `machinePage.stop`; the hint under it in `text-2`.
- **Split** at 1024 px and up: a **section index** of 240 px at the left (sticky, 16 px under the window top) and the stack of cards at the right. The index (the original's) is a column of nine links, each 44 px, radius 10, `bg-1`, 1.5 px `divider` edge, with its number in `note` weight 700; hover: `note` edge and G5 at half; the section in view: the lit key in `note` (`aria-current="true"`). Under 1024 px the index is a wrapping grid of the same links above the stack (not sticky); on a phone it is one row that scrolls sideways inside itself with no scroll bar drawn (the one such row in the layout), the current link kept in view.
- **Sections** as cards in the real order 1 to 9, one column, each with its own colour: Facts `note`, Uptime `info`, Service `accent`, When it works `accent`, Backends `note`, Budget and slots `waiting`, Disk `info`, Pool size `ok`, Remove crsp `problem`.
- Facts: a grid of fact boxes (`--nn-row` fill, radius 10; label 12 px `text-2`, value weight 600).
- Uptime: three tiles (tone `ok`), the note, the table as rows with its first 5 rows and `ui.actions.seeAll`.
- When it works: options as option rows (`--nn-row`, radius 10, 44 px): the radio or the checkbox is a 24 px box, `bg-0`, 1.5 px `border`; checked: `accent` edge, 25% `accent` fill, `●` or `✓` in `accent`, and the small halo G3 in `accent`. The switch: a 44 px track with a knob that slides (150 ms) and turns `accent`.
- Remove crsp: a danger pill (1.5 px `problem` edge, `problem` text, no fill; hover: G11 in `problem`).
- **Save bar:** when a field has changed, a rounded bar (radius 999; 18 on a phone), `bg-1`, 1.5 px `waiting` edge, halo G8 in `waiting`: `◷` and `saveBar.unsaved`, `saveBar.cancel` (outlined), `saveBar.save` (tube). It is `position: sticky; bottom: 16px` at the end of the stack, so it stays in reach and rests in flow above the key hints; it never covers the last card (the stack has bottom padding equal to its height).

Desktop:

```
Setup › Machines › build-linux-02
b u i l d - l i n u x - 0 2                                                         ( Stop new jobs )
Running jobs finish first. Resume takes jobs again.
┌ 1 Facts ───────────┐  ▌╭ Facts ───────────────────────────────────────────────────────────────────╮
╔ 2 Uptime ══════════╗  ▌│ ┌State──────┐ ┌Last seen───────────┐ ┌Load budget────────┐ ┌CPU──────────┐ │
┌ 3 Service ─────────┐  ▌│ │[▶ Busy]   │ │2026-11-29 14:31:58 │ │memory 75%, CPU 75%│ │Xeon, 8 cores│ │
┌ 4 When it works ───┐  ▌╰──────────────────────────────────────────────────────────────────────────╯
┌ 5 Backends ────────┐  ▌╭ Uptime ──────────────────────────────────────────────────────────────────╮
┌ 6 Budget and slots ┐  ▌│ ┏━ LAST 24 HOURS ┓ ┏━ LAST 7 DAYS ━━┓ ┏━ LAST 30 DAYS ━┓                   │
┌ 7 Disk ────────────┐  ▌│ │ 99.6 % online  │ │ 99.9 % online  │ │ 99.7 % online  │                   │
┌ 8 Pool size ───────┐  ▌│ FROM              LASTED    STATE                 WHY                      │
┌ 9 Remove crsp ─────┐  ▌│▌2026-11-29 13:58  Now       Online, took no jobs  Busy: the load was over  │
   sticky                ▌╰──────────────────────────────────────────────────────────────────────────╯
                         ▌╭ Service ───╮ ▌╭ When it works ─╮ ... to Remove crsp
                         ╭ ◷ Unsaved changes      ( Cancel )  [ Save ] ╮   sticky at the foot of the stack
```

Phone:

```
Setup › Machines › build-linux-02
b u i l d - l i n u x - 0 2
( Stop new jobs                )
┌1 Facts┐╔2 Uptime╗┌3 Service┐ →   scrolls inside itself
▌╭ Facts ──────────────────────╮
▌│ State        [▶ Busy]       │
▌│ Last seen    2026-11-29 ..  │
▌╭ Uptime ─────────────────────╮
... to Remove crsp
╭ ◷ Unsaved changes            ╮
│ ( Cancel )        [ Save ]   │
```

### 3.4 pool (Pool > Overview)

A Pool screen: live, nothing to configure. What leads: the lit strip, then the map.

1. **Lit strip:** the four count tiles, full size (as on Overview, without the savings), four across; two by two on a phone. Running breathes.
2. **The pool** card (`--a: note`): in the card head a two-key switch (`ui.graph.title` | `ui.steps.title`), remembered; the default is the Pool tree (`<PoolTree>`); the other is `<StepBoard scope="overview" bare>`. Both in one `<PartsLive>`. The part keeps its own view switch, Pause and side pane. The part runs edge to edge inside the rounded card (`overflow: hidden`). Neon restyles only the part's frame: its heads become 12 px upper case with a 3 px bottom edge in the step's or the tree's colour.
3. **Queue plan** (card, `--a: waiting`, count tag, command chip, hint, the link as an outlined pill): rows with the five columns. A row that needs you: `waiting` left edge, the 10% `waiting` fill, and the lit chip `◷` `row.needsYou`. The job cell: name weight 700; repository and run in `text-2`.
4. **Machines** (folded block; summary: `name state` pairs split by middle dots): the tree already shows them.
5. **Running** (folded block; summary: the count).
6. **Routing labels in use** (card, `--a: ok`): rows; a label no runner carries shows `runners` as a lit chip in `waiting` with `◷`.

Desktop:

```
┏━ green ━━━━━━━━━━━━━┓┏━ cyan ━━━━━━━━━━━━━━┓┏━ amber ━━━━━━━━━━━━━┓┏━ red ━━━━━━━━━━━━━━━┓
│ ✓ Running           ││ ● Starting          ││ ◷ Queued            ││ ✕ No runner fits    │
│ 8                   ││ 1                   ││ 11                  ││ 5                   │
│ (Open the running →)││ (Open the jobs ..→) ││ (Open the queue ..) ││ (Open the jobs ..)  │
╰─────────────────────╯╰─────────────────────╯╰─────────────────────╯╰─────────────────────╯
▌╭ The pool as a map  ╔The pool as a map╗┌Where the jobs are┐    ┌Map┐┌Tree┐┌Table┐ ( ‖ Pause ) ──────╮
▌│ DEMAND TREE                         GATES                   SUPPLY TREE               │ Details     │
▌│ ━━━━━━━━━━━ cyan                    ━━━━━ amber             ━━━━━━━━━━━ green         │             │
▌│ ▾ ✓ octo/app crsp                                           ▾ ◆ crsp pool-main        │ Pick a node │
▌│ ├ ◷ e2e (chromium)                  6 waits for a slot      ├ ▾ Linux amd64 3 machines│             │
▌╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯
▌╭ Queue plan [11] ─────────────────────────────────────────── ⟦❯ crsp job list --state queued⟧ ───────╮
▌│ In the order crsp will start them.                                    ( Open Queue Analysis )        │
▌│ #  JOB                              WHY IT WAITS                 START              MACHINE AND RUNNER│
▌│ 1  e2e (chromium) octo/app #28400   waits for a free slot        Starts about 14:36 build-linux-01 · │
▌│▌2  terraform plan octo/infra #28407 No runner has the label ...  Does not start     none yet         │
▌│▌                                    [◷ Needs you]                by itself                           │
▌╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯
▸ Machines (5)   build-linux-01 Busy · build-linux-02 Busy · win-build-01 Taking jobs · ...
▸ Running (9)
▌╭ Routing labels in use [5] ───────────────────────────────────────────────────────────────────────────╮
```

Phone: tiles two by two; the card's two-key switch wraps under the title; the part's phone form (two trees stacked, the route as a line of chips that wraps); queue rows as blocks; the folded blocks; the labels card.

### 3.5 jobs (Pool > Jobs)

What leads: the rows, waiting first.

1. **Jobs** card (`--a: note`, count tag, hint, command chip). Inside, in order:
   - The state filters (`jobsList.stateChips`) as keys with round count tags; then the Jobs or Runs switch as two keys and the search pill on the same wrapping line.
   - The filter line: a folded block whose summary is `jobsList.filters.toggle` and the summary text in `note` weight 600. Open: the six selects in `auto-fit` columns of at least 192 px (44 px high, radius 10, `bg-0`, 1.5 px `border`). **Closed by default** (the original showed it open and pushed the list down 250 px).
   - `countText` in `text-2`.
   - The rows: the four columns and a `Why` column.
     - Job: name weight 700 (a link to the run screen with `?run=`), repository and run in `text-2`.
     - Status: a lit chip. The chip of a **running** job breathes (M3); no other chip moves.
     - `Why` (only when the row has `why`): a text button in `note`; it opens the sentence inside the row under a `divider` line (M8); `aria-expanded`.
     - Left edge of the row in the state colour.
2. Under the card: the footer in `text-2` 12 px and `jobsList.export` as an outlined pill.

Desktop:

```
Pool › Jobs
P o o l   ⟦❯ crsp job list⟧
What runs, what waits and why. Nothing to configure here.
(Overview) (Live) (Queue Analysis) ((Jobs)) (Machines)
▌╭ Jobs [48] ─────────────────────────────────────────────────────────────── ⟦❯ crsp job list⟧ ─────────╮
▌│ Waiting jobs first, then running, then the latest finished.                                          │
▌│ ╔All (48)╗ ┌Queue (11)┐ ┌Running (9)┐ ┌Done (28)┐                                                    │
▌│ ╔Jobs╗ ┌Runs┐  ( / Search, or repo: state: runner: branch: job:              )                       │
▌│ ▸ Filters: State: All · Last 90 days · Group: none                                  One row per job  │
▌│ JOB                                    STATUS          MACHINE           START                  WHY   │
▌│▌e2e (chromium) octo/app #28400         [◷ waiting]     —                 Starts about 14:36     Why   │
▌│▌terraform plan octo/infra #28407       [◷ waiting]     —                 Does not start by ..   Why   │
▌│▌  ──────────────────────────────────────────────────────────────────────────────────────────────    │
▌│▌  No runner has the label pool-infra. Check the repository's runs-on variable.                       │
▌│▌typecheck octo/app #28477              [◔ starting]    build-linux-01    not known                    │
▌│▌unit (node 24) octo/app #28484         [● running]~    build-linux-01    since 14:29                  │
▌│▌unit (node 24) octo/app #28540         [✓ success]     build-linux-01    finished 14:15               │
▌│▌integration octo/api #28673            [✕ failure]     build-linux-02    finished 12:24               │
▌╰─────────────────────────────────────────────────────────────────────────────────────────────────────╯
Showing 28 of 28 finished jobs in the last 90 days. ...                                  ( Export CSV )
                                                                                    ~ breathes
```

Phone:

```
▌╭ Jobs [48] ──────────────────╮
▌│ ╔All (48)╗ ┌Queue (11)┐     │  keys wrap
▌│ ┌Running (9)┐ ┌Done (28)┐   │
▌│ ╔Jobs╗ ┌Runs┐               │
▌│ ( / Search, or repo: ...  ) │
▌│ ▸ Filters: State: All · ..  │
▌│╭────────────────────────────╮
▌│▌e2e (chromium)              │
▌│▌octo/app #28400             │
▌│▌Status   [◷ waiting]        │
▌│▌Start    Starts about 14:36 │
▌│▌Why                         │
▌│╰────────────────────────────╯
```

### 3.6 repositories (Setup > Pool setup)

A Setup screen; nothing breathes. What leads: what needs you.

1. **Tiles:** the four tiles of `repoSetup.tiles`, four across (two by two on a phone); here the value is words, so it is 20 px weight 700 in the tone colour, flat (a gradient on a sentence is hard to read).
2. **Note:** one rounded bar (radius 14), 1.5 px `note` edge, 12% `note` fill, G8 in `note` at half: `●`, the sentence, the text button `note.action`.
3. **Needs you** (card, `--a: waiting`; a folded block with `ui.empty.needsYou` when empty): tick rows.
4. **Using the pool | Not using the pool** (two cards side by side at 1024 px and up, `--a: ok` and `--a: info`): tick rows; the header button (`group.action.label`, outlined pill) at the right of the card head, disabled with its `locked` sentence as the description until a row is ticked.
5. **GitHub App | Switch to crsp runners** (two cards, `--a: note` and `--a: accent`): fact boxes; text and an outlined pill.
6. **Selection bar:** the same bar as the save bar of 3.3 (sticky at the foot, in flow at the end), edge `accent`: `actionBar.selected` in `text-2`, `actionBar.add` (outlined), `actionBar.primary` (tube; disabled with `actionBar.locked` until a row is ticked). This page's primary lives here because it acts on the ticked rows.

A tick row: an option row (3.3) with the name; `aside` at the right as a lit chip in `waiting` with `◷`, wrapping under the name when it does not fit. A locked row: disabled box, the sentence under the name in `text-2`.

Desktop:

```
┏━ amber ━━━━━━━━━┓┏━ green ━━━━━━━━━┓┏━ amber ━━━━━━━━━┓┏━ amber ━━━━━━━━━━┓
│ ◷ Machines      ││ ✓ Runners       ││ ◷ GitHub App    ││ ◷ Repositories   │
│ 4 online        ││ 13 ready        ││ Installed       ││ 5 of 7 use the   │
│ 1 offline       ││ 4 idle, 9 busy  ││ 1 repository .. ││ pool  2 needs you│
╰─────────────────╯╰─────────────────╯╰─────────────────╯╰──────────────────╯
╭ ● 1 public repository is not listed: the pool serves private repositories only.   Open the setting ╮ cyan
▌╭ Needs you [2] ───────────────────────────────────────────────────────────────────────────────────────╮
▌│ ☐ octo/infra                                                                  [◷ missing variable]  │
▌│ ☐ octo/data                                                                   [◷ wrong variable]    │
▌╭ Using the pool [3] ───────── ( Turn off ) ──╮ ▌╭ Not using the pool [2] ─────────── ( Turn on ) ──╮
▌│ ☐ octo/app                                  │ ▌│ ☐ octo/docs                                      │
▌│ ☐ octo/api                                  │ ▌│ ☒ octo/site        [◷ left the installation]     │
▌╭ GitHub App ─────────────────────────────────╮ ▌╭ Switch to crsp runners ─────────────────────────╮
                        ╭ 0 selected      ( Add a repository )  [ Repair ] ╮   sticky at the foot
```

Phone: tiles two by two; every card full width; the header button full width under the card title; the selection bar with its two buttons side by side under the count.

### 3.7 suggestions (Analytics > Suggestions)

What leads: the best suggestion, as a sign.

1. Tool line (wraps): the project filters as keys; the views switch (`suggestions.views`) as three keys at the right. The primary button `suggestions.primary` (tube) at the right of the title line.
2. **First suggestion:** a hero block (G7, radius 24): the rank `1` as a 56 px numeral in the `accent` tone gradient (G2b); the title 20 px weight 700; `fixLabel` and the fix; at the right, stacked: the `Sure?` word as a lit chip, the saving at 28 px weight 800 in `ok` with G1, who decides in `text-2`.
3. **Suggestions, best first** (card, `--a: info`, count tag, hint): the remaining rows with the same five columns. `Sure?` chip: `✓` sure (`ok`), `≈` likely (`note`), `?` a guess (tone `off`, no halo). `Saves a week`: the words and a 10 px segment meter in `ok` scaled to the largest `minutes`.

Empty: one folded block with `✓` and `suggestions.empty`.

Desktop:

```
A n a l y t i c s                                                              [ Review the first change ]
Changes that would make the pool faster. Ranked by the time they save.
╔All╗ ┌octo/app┐ ┌octo/api┐ ┌octo/data┐                                 ╔Do next╗ ┌Tests┐ ┌Guardrails┐
╭══════════════════════════════════════════════════════════════════════════════════════════════════════╮ halo
║ 1   Jobs wait a median of 4 min for a slot on the linux pool (octo/app)            [✓ sure]          ║
║     Fix: Add 1 job slot to build-linux-01. The p95 wait would fall from            about 190 min     ║
║     about 9 min to about 3 min.                                                    your yes          ║
╰══════════════════════════════════════════════════════════════════════════════════════════════════════╯
▌╭ Suggestions, best first [5] ─────────────────────────────────────────────────────────────────────────╮
▌│ #  CHANGE                                               SURE?        SAVES A WEEK       WHO DECIDES  │
▌│ 2  Jobs in ci.yml have no timeout (octo/api)            [✓ sure]     about 45 min       your yes     │
▌│    Fix: Give each job a timeout-minutes so a stuck ..                ▮▮▯▯▯▯▯▯                        │
▌│ 3  octo/app waited for its parallel limit while ...     [≈ likely]   about 30 min       you, in the  │
```

Phone: keys wrap; the hero stacks (rank and title, fix, then the three facts in a wrapping line); rows as blocks; the primary in flow at the foot.

### 3.8 add-machine (Setup > Machines > Add a machine)

A wizard on its own page; the trail above the tube title; a text link `‹` and `ui.actions.back` at the right of the title line. A Setup screen: no live jobs. Everything in a measure of 880 px, centred.

1. **Step row** (the original's): the five steps of `wizard.steps` as **step cards** in a row (`auto-fit`, at least 160 px; on a phone a wrapping row of the five discs only, with the current name and `4 / 5` under it). A step card: radius 12, 1.5 px edge, padding 12 by 16; a 32 px disc with the number, the name under it.
   - Done: `ok` edge; disc `ok` fill with `✓` in `on-accent`; a link back.
   - Current: `accent` edge, the halo G8 in `accent`, disc edge and number `accent`, name `text` weight 700, `aria-current="step"`. **While work runs** the halo breathes (M3).
   - Later: `divider` edge, `text-3`, 80% opacity is **not** used (contrast); not focusable, `aria-disabled="true"`.
   - Failed: `problem` edge, the halo in `problem`, disc `problem` fill with `✕`. It does not move.
2. **Step card** (a card, `--a: accent`; `--a: problem` when failed; `--a: ok` when done): the step's line in `text-2`; the state's line at 18 px; then the body.
3. **Buttons** at the foot of the card, right aligned, wrapping: `Back` (outlined; absent on step 1; disabled while work runs), `Stop` (outlined, only when `state.stop`), the primary (tube) with `state.primary`.

States (every `WizardStateId` of the data, and done after a reload):

- **first-run:** step 1; the three systems as option cards in a row (`--nn-row`, radius 12, 1.5 px `divider`; chosen: `accent` edge, 14% `accent` fill, `◉`, the inner and outer glow of the lit key G4); `Next` disabled until one is chosen. Step 2: the three methods the same way. Step 3: the command box, the code, `ui.wizardWords.nothingChanged`.
- **running:** step 4; the progress list: rows on `--nn-row`, each with its words (`progress` of the state) and a lit chip at the right holding the glyph and the state word of section 9: done `✓` `ok`; active `●` `note`, **pulsing** (M3 on its halo); later `○` tone `off`. `Stop` shows. The primary reads `state.primary`, is disabled (`bg-2` fill, `text-2`, `border` edge, no halo), `aria-busy="true"`, with the spinner `◔` before its words (M9).
- **done:** step 5; the result line 22 px weight 700 with `✓` in `ok` with G1; all progress rows done; the current step card's halo is `ok` and steady; primary `Open Machines` goes to the machines screen. **After a reload** the page shows exactly the same, with no strike and no stagger.
- **failed:** step 4 in `problem`; the line starts with `✕`; primary `Try again` goes to step 3; `Back` enabled; nothing moves.

A paused or a stopped state is not in the data (`WizardStateId` has four values); pressing `Stop` leads to what the data says. If the data gains one, it is drawn as failed is, in `waiting` with `‖`.

Command box: radius 12, `bg-0`, 1 px `divider` edge, the command 13 px in `ok` after `❯` in `accent`, wrapping anywhere; a `Copy` pill at its top right, in flow on a phone (under the command, not over it). The one-time code: as the data has it, in a box with a 1 px `accent` edge, `accent` text 18 px, letter spacing 0.1em.

Desktop, running:

```
Setup › Machines › Add a machine                                                                 ‹ Back
A d d   a   m a c h i n e
     ╭ green ─────╮ ╭ green ─────╮ ╭ green ─────╮ ╔ pink, halo ═╗ ╭────────────╮
     │ (✓)        │ │ (✓)        │ │ (✓)        │ ║ (4)   ~     ║ │ (5)        │
     │ System     │ │ How to join│ │ Review     │ ║ Joining the ║ │ Done       │
     ╰────────────╯ ╰────────────╯ ╰────────────╯ ║ machine     ║ ╰────────────╯
    ▌╭───────────────────────────────────────────────────────────────────────────╮
    ▌│ Waiting for the agent to reach the controller.                            │
    ▌│ Waiting for the agent. Run the command on the machine; this page goes on  │
    ▌│ by itself.                                                                │
    ▌│ ┌ Waiting for the agent                                             [✓] ┐ │
    ▌│ ┌ Agent connected                                               [●] ~  ┐ │
    ▌│ ┌ Machine ready                                                    [○] ┐ │
    ▌│ ╭──────────────────────────────────────────────────────────── ( Copy ) ─╮ │
    ▌│ │ ❯ curl -fsSL https://controller.example.test/join.sh | sh -s --       │ │
    ▌│ │   --code <one-time code>                                              │ │
    ▌│ ╰───────────────────────────────────────────────────────────────────────╯ │
    ▌│ The code works once and ends after 30 min.                                │
    ▌│                            ( Back )  ( Stop )  ( ◔ Joining the machine )  │  disabled, says so
    ▌╰───────────────────────────────────────────────────────────────────────────╯       ~ breathes
```

The other states, card only:

```
first-run                             done (and after reload)               failed
▌╭ pink ───────────────────────╮      ▌╭ green ──────────────────────╮      ▌╭ red ────────────────────────╮
▌│ Choose the system of the    │      ▌│ What really happened.       │      ▌│ Waiting for the agent to .. │
▌│ machine.                    │      ▌│ ✓ build-linux-04 joined the │      ▌│ ✕ No agent reached the      │
▌│ No machine has joined yet.  │      ▌│   pool with 4 slots and 4   │      ▌│   controller in 30 min. The │
▌│ ╔◉ Linux╗ ┌○ Windows┐       │      ▌│   runners.                  │      ▌│   code has ended. Make a .. │
▌│ ┌○ macOS┐                   │      ▌│ Waiting for the agent [✓]   │      ▌│ Waiting for the agent  [✕]  │
▌│                    [ Next ] │      ▌│ Agent connected       [✓]   │      ▌│ Agent connected        [○]  │
▌╰─────────────────────────────╯      ▌│ Machine ready         [✓]   │      ▌│ Machine ready          [○]  │
                                      ▌│           [ Open Machines ] │      ▌│     ( Back )  [ Try again ] │
```

Phone, running:

```
Setup › Machines › Add a machine
A d d   a   m a c h i n e    ‹ Back
(✓) (✓) (✓) ((4))~ (5)
4 / 5  Joining the machine
▌╭────────────────────────────╮
▌│ Waiting for the agent. ..  │
▌│ Waiting for the agent [✓]  │
▌│ Agent connected      [●] ~ │
▌│ Machine ready         [○]  │
▌│ ╭────────────────────────╮ │
▌│ │ ❯ curl -fsSL https://.. │ │
▌│ ╰────────────────────────╯ │
▌│ ( Copy )                   │
▌╰────────────────────────────╯
( Stop                         )
( ◔ Joining the machine        )  disabled
```

### 3.9 run (Pool > Jobs > a run)

A Pool screen. What leads: the run's status line as a sign.

1. **Status hero** (G7, padding 24): the board's status line (`statusLine` in `src/steps.ts`) as tube text (G2), `clamp(20px, 2.6vw, 32px)` weight 800. Pass `bare` to the board so the line is not drawn twice. When a number in it changes, the line swaps (M8).
2. **Board** card (`--a: note`): `<StepBoard scope="run" subject={run from the address} bare>`; the part's view switch (keys) and Pause in the card head. The part's cards keep their two lines; Neon restyles only the frame: column heads 12 px upper case with a 3 px bottom edge in the step's colour and the totals as tags; the Running column head has G1. A **running** card's glyph breathes; the part moves cards itself.
3. The part's side pane opens at the right inside the card at 1100 px and up; under that, its sheet.

Desktop:

```
Pool › Jobs › Run
R u n
Every job of one run, each in its step. Nothing to configure here.
╭══════════════════════════════════════════════════════════════════════════════════════════════════════╮ halo
║ Run 4120 on octo/app: 1 of 6 jobs finished, 3 running, 2 waiting               ← tube text           ║
╰══════════════════════════════════════════════════════════════════════════════════════════════════════╯
▌╭ Where the jobs are                         ╔Board╗┌Tree┐┌Table┐ ( ‖ Pause ) [● live updates] ─────────╮
▌│ QUEUED [0]  FINDING A   WAITING FOR ROOM [2]  STARTING [1]    RUNNING [2]         FINISHED [1]         │
▌│ ━━━━━━━━━━  RUNNER [0]  ━━━━━━━ amber ━━━━━━  ━━━ cyan ━━━━   ━━━ cyan, glow ━━   ━━━ green ━━━        │
▌│                         ╭─────────────────╮   ╭────────────╮  ╭──────────────╮    ╭─────────────╮      │
▌│                         │ ◷ e2e (chromium)│   │ ◔ typecheck│  │ ●~ unit (node│    │ ○ build     │      │
▌│                         │ waits for a slot│   │ starting on│  │    24)       │    │ cancelled   │      │
▌│                         ╰─────────────────╯   ╰────────────╯  ╰──────────────╯    ╰─────────────╯      │
▌╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
```

Phone: the hero line at 20 px wrapping to three lines; the card with the switch keys wrapping under the title; the part's phone form (steps as stacked sections; an empty step is one thin line).

### 3.10 runner (Pool > Machines > a machine > a runner)

A Pool screen; the machine scope of the Step board lives here (the `machine` screen is a Setup screen). In one `<PartsLive>`:

1. **Status hero:** the runner's status line (the `lane` words of `ui.steps.status`), as on the run screen.
2. **Runner board** card (`--a: note`): `<StepBoard scope="runner" subject={runner from the address} bare id="neon-runner">`.
3. **Machine board** card (`--a: accent`): `<StepBoard scope="machine" subject={the runner's machine} id="neon-machine">` with its own title and status line (not bare): one lane per runner. The lane of the runner above is a lit key row: `accent` at 14% as fill, a 3 px `accent` left edge, the inset glow of G4 only (no outer halo, so the lanes do not smear). A lane heading links to that runner. An empty lane is one thin `divider` line.

Desktop:

```
Pool › Machines › Runner
R u n n e r
╭══════════════════════════════════════════════════════════════════════════════════════════════════════╮
║ build-linux-01-2: 1 running, 0 waiting, 3 finished                                                   ║
╰══════════════════════════════════════════════════════════════════════════════════════════════════════╯
▌╭ Where the jobs are                                              ╔Board╗┌Tree┐┌Table┐ ( ‖ Pause ) ─────╮
▌│ QUEUED [0]  FINDING [0]  WAITING FOR ROOM [0]  STARTING [0]  RUNNING [1]          FINISHED [3]          │
▌│                                                              ╭─────────────────╮  ╭───────────╮        │
▌│                                                              │ ●~ unit (node 24)│  │ ✓ lint    │        │
▌╰──────────────────────────────────────────────────────────────────────────────────────────────────────╯
▌╭ Where the jobs are ───────────────────────────────────────────────────────────────────────────────────╮
▌│ build-linux-01: 4 running, 3 waiting, 12 finished                                                     │
▌│  build-linux-01-1                              [◔ typecheck]                       ✓ 3                │
▌│ ╔build-linux-01-2                                             [● unit (node 24)]~  ✓ 3 ╗  lit lane    │
▌│  build-linux-01-3                                             [● build]~           ✓ 2                │
▌│  build-linux-01-5 ─────────────────────────────────────────────────────────────────────               │
▌│  Not on a runner yet    [◷ e2e] [◷ lint] [◷ deploy check]                                             │
```

Phone: the hero; the runner board in the part's phone form; the machine board as lanes that fold (`▸`, the lane name, a count chip), the runner's own lane open and lit.

### 3.11 ux (Settings > UX)

See section 4.

## 4. Settings > UX in this layout

No primary button: each choice applies and is saved at once. The mark of the choice in force is the lit chip `●` with `ux.current` in `accent`, never colour alone. A Setup-like screen: nothing breathes; the lit things are steady.

1. **Layout** card (`--a: accent`, title `ux.layout.title`, help under the head): a gallery of layout tiles in `auto-fit` columns of at least 260 px. A tile is a button (`aria-pressed`), radius 14, `--nn-row` fill, 1.5 px `divider` edge:
   - A **preview** on top, ratio 16 to 9, radius 10, clipped, `bg-0`, drawn with plain boxes in the current theme's variables and no text. Neon's own: the tube line, four small keys (one `accent` with a halo), a wide block with the two-corner fill, three small tiles with coloured top edges. The others: plain marks from their descriptions, using only `bg-1`, `bg-2`, `divider`, `accent`, `info`, `note`.
   - The name (17 px weight 700) and, on the current one, the `● Current` chip.
   - The description, 13 px `text-2`, two lines at most.
   - The current tile is a **lit key**: `accent` edge, 14% `accent` fill, G4. Hover on another: `info` edge and G11.
   - Choosing a tile switches the layout and stays on this page.
2. **Theme** card (`--a: info`, title `ux.theme.title`, help): theme tiles in `auto-fit` columns of at least 240 px; first `Neon (Default)` (the layout name and `ui.review.themeDefaultSuffix`), then the twelve of `THEMES` in order. A tile: the theme name; under it the **swatch pair**, two buttons side by side, each a rounded rectangle (radius 10, 48 px tall) filled with that side's `bg-0`, edged in that side's `border`, holding in that side's own colours `Aa` in `text` and three dots (`accent`, `ok`, `problem`), each dot with a 6 px halo of its own colour (a small sign of how the theme will glow); under each, its side word (`ux.sides.dark`, `ux.sides.light`). The side in force: a 2 px `focus` ring with 2 px offset and the `● Current` chip beside the side word. Choosing a side sets theme and mode at once.
3. **Graphs | Text size | Mode** (three cards side by side at 1024 px and up; `--a`: `ok`, `note`, `waiting`):
   - Graphs: two keys from `ux.graphs.choices`; a sample segment meter beside them in the chosen style (segments for blocks, a row of glowing dots for dots).
   - Text size: `−`, the percent, `+` as three joined keys (steps of 10, 80 to 150), and the product name as a sample at that size in tube text.
   - Mode: three keys from `ux.mode.choices`, each with a glyph: `◐` System, `☾` Dark, `☀` Light.

Desktop:

```
S e t t i n g s
▌╭ Layout ───────────────────────────────────────────────────────────────────────────────────────────────╮
▌│ How the console is arranged. The choice is saved at once.                                             │
▌│ ╭──────────────────────╮ ╭──────────────────────╮ ╭──────────────────────╮ ╔══════════════════════╗   │
▌│ │ ┌─ ─┐ ┌─ ──┐         │ │ ░░ ░░ ░░ ░░          │ │ ████████████         │ ║ ━━━━ tube ━━━━━━━━   ║   │
▌│ │ └───┘ └────┘         │ │ ▒▒▒▒▒▒▒▒▒            │ │ ▢ ▢ ▢ ▢              │ ║ ╔▪╗┌▫┐┌▫┐┌▫┐         ║   │
▌│ │ Classic              │ │ Bulletin             │ │ Mission Control      │ ║ Neon     [● Current] ║   │
▌│ │ The current layout ..│ │ A dial-up board: ... │ │ One status sentence..│ ║ A night street of .. ║   │
▌│ ╰──────────────────────╯ ╰──────────────────────╯ ╰──────────────────────╯ ╚══════════════════════╝   │
▌│ (ten more)                                                                         lit key, pink halo │
▌╭ Theme ────────────────────────────────────────────────────────────────────────────────────────────────╮
▌│ ╭ Neon (Default) ─────╮ ╭ Phosphor ───────────╮ ╭ Tokyo Night ────────╮ ╭ Catppuccin ─────────╮        │
▌│ │ ⟦Aa ●●●⟧ [Aa ●●●]   │ │ [Aa ●●●] [Aa ●●●]   │ │ [Aa ●●●] [Aa ●●●]   │ │ [Aa ●●●] [Aa ●●●]   │        │
▌│ │ Dark [● Current]  Light │ Dark     Light    │ │ Dark     Light      │ │ Dark     Light      │        │
▌╭ Graphs ───────────────────────╮ ▌╭ Text size ──────────────────╮ ▌╭ Mode ─────────────────────────────╮
▌│ ╔Blocks╗┌Dots┐  ▮▮▮▮▮▯▯▯      │ ▌│ ┌−┐┌100%┐┌+┐  CI Runners .. │ ▌│ ╔◐ System╗┌☾ Dark┐┌☀ Light┐      │
```

Phone: every card full width; layout tiles one per line; theme tiles one per line with the swatch pair side by side; keys wrap.

The theme named Phosphor and the layout named Phosphor are different tiles in different cards; the layout card never shows a theme name and the theme card never shows a layout name except in its first tile.

## 5. Type

One family: monospace for everything, as the original.

- **Stack:** `"JetBrains Mono Variable", ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace`. `font-variant-ligatures: none`.
- **Scale** (px at text size 100%, set in `rem`):

| Step    | Size                       | Weight | Line height | Used for                                                             |
| ------- | -------------------------- | ------ | ----------- | -------------------------------------------------------------------- |
| kicker  | 12                         | 600    | 16          | column heads, the hero kicker (13), fact labels (upper case, by CSS) |
| small   | 13                         | 400    | 18          | chips (600), notes, command chips, key hints, tile labels            |
| body    | 14                         | 400    | 22          | text, rows, buttons (600), keys (600), menus                         |
| lead    | 17                         | 700    | 24          | the logo, machine names, layout tile names                           |
| card    | 20                         | 700    | 26          | card titles, `Best next change` line (600), first suggestion title   |
| result  | 22                         | 700    | 28          | the wizard's result line                                             |
| status  | `clamp(20px, 2.6vw, 32px)` | 800    | 1.15        | the run and runner status line                                       |
| title   | `clamp(28px, 4.5vw, 44px)` | 800    | 1.1         | the page title                                                       |
| numeral | `clamp(36px, 4.5vw, 56px)` | 800    | 1           | tile numerals, the rank of the first suggestion                      |
| sign    | `clamp(32px, 6.5vw, 76px)` | 800    | 1.02        | the Overview sentence                                                |

- **Weights:** 400, 600, 700, 800.
- **Case and spacing:** kickers and column heads upper case by CSS with letter spacing 0.08em (the hero kicker 0.12em); title and numerals -0.02em to -0.03em; nothing else has letter spacing.
- **Tube text** (the gradient) only on: the logo name, the page title, the Overview sentence, the run and runner status line, tile numerals (tone gradient), the rank numeral, the text size sample. Never on body text, a chip, a table cell or a sentence longer than one line at 1300 px other than the two signs. `overflow-wrap: anywhere` is **not** set on the sign (it cut words in the original on a phone); it breaks between words, and the clamp keeps the longest word inside 360 px.
- **Links:** `note`; underline on hover and focus. A link that is an action is an outlined pill.
- Prose is at most 60 characters wide.

## 6. Space and shape

- **Spacing scale:** 4, 8, 12, 16, 20, 24, 32, 40 px. Card padding 24 (16 on a phone); between blocks 20; between rows 6; inside a row 11 by 14; between keys 8.
- **Measure:** 1720 px, centred; side margin `clamp(12px, 3vw, 40px)`, 56 at 1600.
- **Corners:** hero 24; cards and the palette 18; the key hint bar 16; tiles, need rows, machine blocks, layout tiles 14; area keys, step cards, command box, row blocks on a phone 12; keys, rows, option rows, selects, fact boxes 10; chips, tags, command chips 8; pills, buttons, the search, sub-page pills 999.
- **Edges:** 1.5 px everywhere a thing is a control or a lit thing; a key has a 4 px bottom edge, a chip 3 px, a tile a 4 px top edge, a card a 5 px left bar; a row a 3 px left edge. Dashed for inert keys and command chips. 1 px only for hour marks and the divider inside a row.
- **Surfaces:** page `bg-0` with the two corner halos (section 10, `--nn-halo`). Cards `bg-1`. Rows, option rows, fact boxes, machine blocks `--nn-row`. Keys `bg-2`. Need rows, the command box, inputs `bg-0`.
- **Buttons:** 44 px high, 16 px side padding, radius 999, weight 600.
  - **Outlined pill** (the plain button): no fill, 1.5 px `border` edge, `text` (a link: `note`). Hover: `bg-2` fill and G11.
  - **Tube button** (the one primary of a page): G10. Disabled: `bg-2` fill, `text-2`, 1.5 px `border` edge, no halo, with its reason as the description (`aria-describedby`); never dimmed by opacity.
  - **Danger pill:** 1.5 px `problem` edge, `problem` text.
  - Text button: `note`, 44 px tap height.
- **Inputs:** 44 px high; the search is a pill (999); selects and number fields radius 10; `bg-0`, 1.5 px `border`; focus inside: `note` edge and G5.
- **Keycap** (`kbd`): radius 6, 1 px `border` edge with a 2 px bottom edge, `bg-2`, 12 px.
- **Box-drawing characters:** only inside the shared parts. The wireframes above use them to draw; the layout is CSS.
- **Density:** roomy, the original's. At 1300 by 900 Overview shows the frame, the hero and the top of the lit strip.

## 7. Decoration: the neon recipes

Everything is a `--t-*` variable or a `color-mix` of one. The layout root sets these helpers (the selector is the layout's root class, as today):

```css
.c06 {
  --nn-glow: 0.55; /* how strong every halo is; one dial for the whole layout */
  --nn-tube: linear-gradient(
    100deg,
    var(--t-accent) 0%,
    var(--t-info) 45%,
    var(--t-note) 100%
  );
  --nn-halo:
    radial-gradient(
      60rem 28rem at 12% -6%,
      color-mix(in srgb, var(--t-accent) 16%, transparent),
      transparent 60%
    ),
    radial-gradient(
      50rem 26rem at 95% 0%,
      color-mix(in srgb, var(--t-note) 12%, transparent),
      transparent 60%
    );
  --nn-row: color-mix(in srgb, var(--t-bg-0) 50%, var(--t-bg-1));
  background:
    var(--nn-halo) no-repeat,
    var(--t-bg-0);
}
:root[data-theme='light'] .c06 {
  --nn-glow: 0.18; /* a glow on white is a smudge: a third, as the original */
  --nn-halo:
    radial-gradient(
      60rem 28rem at 12% -6%,
      color-mix(in srgb, var(--t-accent) 8%, transparent),
      transparent 60%
    ),
    radial-gradient(
      50rem 26rem at 95% 0%,
      color-mix(in srgb, var(--t-note) 8%, transparent),
      transparent 60%
    );
}
```

A halo colour is always written `color-mix(in srgb, <colour> calc(var(--nn-glow) * <k>%), transparent)`; below it is shortened to `glow(<colour>, <k>)`. `--t` is the tone of the thing (its state colour), `--a` the card's colour, `--m` the machine block's colour.

| ID  | Name          | On                                                                                        | Recipe                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | Tube glyph    | the logo `◆`, the caret, spark lines, the Running column head, `✓` of a result            | `text-shadow: 0 0 14px glow(currentColor, 100)`                                                                                                                                                                                                                                                                                                                                                 |
| G2  | Tube text     | the Overview sentence, the status line; the page title and logo name without the `filter` | `background: var(--nn-tube); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 0 22px glow(var(--t-accent), 60))`                                                                                                                                                                                                                                 |
| G2b | Tone numeral  | tile numerals, the rank numeral                                                           | `background: linear-gradient(120deg, var(--t), var(--t-text)); background-clip: text; color: transparent` (no shadow)                                                                                                                                                                                                                                                                           |
| G3  | Lit chip      | state chips, the header chips, checked boxes                                              | `border: 1.5px solid var(--t); border-bottom-width: 3px; background: color-mix(in srgb, var(--t) 12%, transparent); color: var(--t); box-shadow: 0 0 12px glow(var(--t), 55)`                                                                                                                                                                                                                   |
| G4  | Lit key       | the current area key, a pressed key, the chosen option card, the current layout tile      | `border-color: var(--t-accent); color: var(--t-accent); background: color-mix(in srgb, var(--t-accent) 14%, var(--t-bg-1)); box-shadow: 0 0 24px glow(var(--t-accent), 80), inset 0 0 14px glow(var(--t-accent), 30)` (a small key inside a card: 18 px, 70)                                                                                                                                    |
| G5  | Lit pill      | the current sub-page pill, a focused search or input, the index link in view              | `border-color: var(--t-note); color: var(--t-note); background: color-mix(in srgb, var(--t-note) 12%, transparent); box-shadow: 0 0 16px glow(var(--t-note), 60)`                                                                                                                                                                                                                               |
| G6  | Sign halo     | tiles; a card on hover (with `--a`)                                                       | `border: 1.5px solid color-mix(in srgb, var(--t) 55%, var(--t-divider)); border-top: 4px solid var(--t); box-shadow: 0 0 24px glow(var(--t), 28)`                                                                                                                                                                                                                                               |
| G7  | Hero          | the Overview hero, the status hero, the first suggestion                                  | `background: linear-gradient(135deg, color-mix(in srgb, var(--t-accent) 12%, transparent), transparent 55%), linear-gradient(315deg, color-mix(in srgb, var(--t-note) 12%, transparent), transparent 55%), var(--t-bg-1); box-shadow: 0 0 60px glow(var(--t-info), 25)`                                                                                                                         |
| G8  | Edge halo     | need rows, the amber count tag, the current step card, the save bar, the palette          | `border: 1.5px solid var(--t); box-shadow: 0 0 22px glow(var(--t), 45)`                                                                                                                                                                                                                                                                                                                         |
| G9  | Segment meter | machine blocks and their meters                                                           | block: `border: 1.5px solid color-mix(in srgb, var(--m) 55%, var(--t-divider)); box-shadow: 0 0 26px glow(var(--m), 30)`. bar: `height: 14px; background: linear-gradient(90deg, var(--mc) calc(var(--v) * 1%), color-mix(in srgb, var(--mc) 16%, transparent) 0); mask: repeating-linear-gradient(90deg, #000 0 7px, transparent 7px 10px); filter: drop-shadow(0 0 6px glow(var(--mc), 100))` |
| G10 | Tube button   | the one primary button of a page                                                          | `background: var(--nn-tube); color: var(--t-on-accent); border-color: transparent; box-shadow: 0 0 22px glow(var(--t-accent), 80)`; hover: `filter: brightness(1.12)`                                                                                                                                                                                                                           |
| G11 | Hover halo    | outlined pills, tiles of the UX page, the danger pill (in `problem`)                      | `background: var(--t-bg-2); box-shadow: 0 0 16px glow(var(--t-info), 60)`                                                                                                                                                                                                                                                                                                                       |
| G12 | Focus         | every focusable thing                                                                     | `outline: 2px solid var(--t-focus); outline-offset: 2px; box-shadow: 0 0 0 4px glow(var(--t-focus), 50)`                                                                                                                                                                                                                                                                                        |
| G13 | Lit line      | the horizon line, the now line of Jobs over time                                          | horizon: `height: 2px; background: var(--nn-tube); box-shadow: 0 0 12px glow(var(--t-accent), 60)`. now line: `border-left: 2px solid var(--t-accent); filter: drop-shadow(0 0 6px glow(var(--t-accent), 100))`                                                                                                                                                                                 |
| G14 | Running span  | a running span of Jobs over time                                                          | `border: 1.5px solid var(--t-ok); background: color-mix(in srgb, var(--t-ok) 22%, var(--t-bg-1)); box-shadow: 0 0 14px glow(var(--t-ok), 70)`                                                                                                                                                                                                                                                   |

The `#000` in the mask of G9 is a mask value, not a colour on screen; it is the one literal in the layout's CSS and the no-literal check must allow it there only.

**Three strengths of light**, so the page has an order and is not one smear:

1. **Signs** (strongest; at most three in a viewport): the tube sentence, the lit area key, the tube button.
2. **Lit things** (medium): tiles, need rows, machine blocks, chips, the current sub-page pill, the current step.
3. **Quiet things** (no light at rest): cards, rows, outlined pills, inert keys, tone `off`. They light only under the pointer or the focus.

**What never glows:** body text, table cells, a disabled control, an inert key, an empty state, tone `off`, a folded block, the key hint bar, anything inside a shared part except the running glyph and the column heads of its frame.

**Where a glow must not go** (the round-three no-overlap rule): a halo is paint only and takes no room, so give lit neighbours at least 12 px between them and never clip a halo with `overflow: hidden` on its parent, except where a part runs edge to edge in a card (there the part's own lit things keep 12 px from the card edge). A halo never lies over text of a neighbour: check by eye at 360 px.

**Other themes:** all of the above follows the theme by itself. In a theme whose `accent`, `info` and `note` are near each other, the tube is one colour; that is right. Tube text needs each of its three stops at 4.5 to 1 on the surface under it; where a theme you screenshot fails that, the tube text falls back to flat `text` with G1 in `accent` (one rule: `.c06[data-tube='flat']`, set by a check of the three variables at start; do not write a per-theme list).

**Forced colours** (`@media (forced-colors: active)`): tube text becomes `CanvasText`, every `box-shadow`, `filter` and gradient fill is dropped, edges stay.

Terminal feeling, allowed: monospace everywhere; `❯` before every command; dashed command chips that copy; keycaps; the caret `▍`; the spark line of block characters on the Running tile; segment meters. Not allowed: scan lines, ANSI bars, ASCII art, a moving backdrop, a glow as the only sign of a state.

## 8. Motion

"A bit more neon lights and movement": the original moved in three places (caret, active chip, spinner). This sheet keeps those and adds a few slow ones, all of them the behaviour of a real sign: it strikes when switched on, it hums, a light runs along a tube.

| ID  | What                   | On                                                                                                                                                                        | Keyframes and timing                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Reduced motion                                |
| --- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| M1  | Caret blink            | the caret in the Overview hero; the palette input                                                                                                                         | `@keyframes nn-blink { 50% { opacity: 0 } }` `1100ms steps(2) infinite` (0.9 changes a second)                                                                                                                                                                                                                                                                                                                                                                                             | steady, shown                                 |
| M2  | Light on the horizon   | the horizon line: a 160 px wide soft white-ish band (`linear-gradient(90deg, transparent, color-mix(in srgb, var(--t-text) 70%, transparent), transparent)`) as `::after` | `@keyframes nn-run { 0% { transform: translateX(-160px) } 60%, 100% { transform: translateX(100vw) } }` `9000ms linear infinite`: it crosses in 5.4 s, then rests off screen for 3.6 s; the line clips it (`overflow: hidden` on the line only)                                                                                                                                                                                                                                            | band not drawn                                |
| M3  | Breath (the hum)       | what runs **now**: the live dot, a running chip, glyph and span, and the halo of the Running tile; the wizard's current step card and active chip while work runs         | the halo is a pseudo-element (`::after`, `inset: 0`, same radius, carrying the thing's `box-shadow` at full strength, `pointer-events: none`); for a glyph, the `::after` repeats the glyph (`content: attr(data-g)`, `color: transparent`, the `text-shadow` of G1) over a span that holds only the glyph; `@keyframes nn-breathe { 0%, 100% { opacity: 1 } 50% { opacity: 0.45 } }` `2400ms ease-in-out infinite`; every breathing thing uses `animation-delay: 0s` so they hum together | halo steady at full                           |
| M4  | Strike                 | the Overview sentence, once per page load (not on a live update, not after a reload of a done wizard)                                                                     | `@keyframes nn-strike { 0% { opacity: 0.35 } 18% { opacity: 1 } 26% { opacity: 0.6 } 40% { opacity: 1 } 52% { opacity: 0.8 } 64%, 100% { opacity: 1 } }` `900ms linear 1 both`: two dips, never to black                                                                                                                                                                                                                                                                                   | none; shown lit                               |
| M5  | Lights come on         | the tiles of a lit strip, once per page load                                                                                                                              | `@keyframes nn-on { from { opacity: 0.4 } to { opacity: 1 } }` on the tile's halo pseudo-element only (the tile and its text are there from the first frame), `320ms ease-out both`, `animation-delay: calc(var(--i) * 60ms)`; done within 700 ms                                                                                                                                                                                                                                          | none                                          |
| M6  | Meters fill            | segment meters, once per page load and when a value changes                                                                                                               | the bar's fill is a child scaled from the left: `transform: scaleX(var(--v-frac)); transform-origin: left; transition: transform 500ms cubic-bezier(0.2, 0.8, 0.2, 1)`; on load from 0                                                                                                                                                                                                                                                                                                     | set at once                                   |
| M7  | Halo on hover          | outlined pills, cards, tiles, index links, keys                                                                                                                           | `transition: box-shadow 150ms, background-color 150ms, border-color 150ms`                                                                                                                                                                                                                                                                                                                                                                                                                 | instant                                       |
| M8  | Swap and fold          | a live number that changes; `Why`; a folded block; the palette; the Menu key's list                                                                                       | number: `@keyframes nn-tick { from { opacity: 0.5; transform: translateY(-2px) } to { opacity: 1; transform: none } }` `180ms ease-out`. Fold: height and opacity `160ms`. Palette: opacity and 8 px rise `140ms`                                                                                                                                                                                                                                                                          | swap                                          |
| M9  | Spinner                | the busy primary button of the wizard                                                                                                                                     | the glyph `◔`: `@keyframes nn-spin { to { transform: rotate(360deg) } }` `1000ms steps(4) infinite` (the original's); 14 px, no change of brightness                                                                                                                                                                                                                                                                                                                                       | glyph still; the words and `aria-busy` say it |
| —   | A job changes step     | the shared part moves the card (under 600 ms); Neon adds nothing                                                                                                          | the part's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | the part's swap                               |
| —   | Theme or layout change | none: the page recolours at once                                                                                                                                          | 0                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | the same                                      |

### Motion budget

1. **Loops:** only M1, M2, M3 and M9 loop. In one viewport: at most one caret, one horizon light, one spinner, and breathing on what runs now. On a Setup screen and on Settings > UX nothing loops except the header's live dot and the horizon light.
2. **Breathing things are capped at 12 per viewport** (a long Jobs list): past the twelfth running row in the DOM order of a list, the chip is lit and steady. They all share one phase, so the page hums once, not twelve times.
3. **Speed:** no loop changes brightness more than once a second (M1 is the fastest at 0.9 a second; M4 dips twice in 0.9 s, once, on load). Nothing flashes over 3 times a second, anywhere, ever. No loop goes to black: the lowest opacity of a breath is 0.45 and it is the halo that dims, never the text.
4. **Cost:** a loop animates `opacity` or `transform` only. `box-shadow`, `text-shadow`, `filter`, `background-position` and colours are never animated in a loop (M7 transitions them once, on hover). No `will-change` left on after an animation ends.
5. **One-time motion** on a page load ends within 900 ms and moves no layout: no entrance slide, no parallax, no moving backdrop, nothing follows the pointer.
6. **Reduced motion** (`@media (prefers-reduced-motion: reduce)`): one block at the end of the stylesheet sets `animation: none !important; transition: none !important` on `.c06` and every descendant and pseudo-element, and hides the horizon band. Every light stays on at full strength, so the page still reads as Neon. The shared parts follow their own reduced-motion rule.
7. **Pause** (the part's Pause button): the parts stop moving; Neon's breath goes on, since the page is still live. When the data marks the pool as not live, breathing stops and the live chip takes tone `off`.

## 9. States

Each state is a glyph, a word from the data and a colour role; outside the shared parts it is a lit chip (G3). Colour is never the only sign.

| State           | Glyph | Word (field)                                                     | Tone      | Light                      |
| --------------- | ----- | ---------------------------------------------------------------- | --------- | -------------------------- |
| running         | `●`   | `ui.jobState.running`; machine `ui.machineState.busy` uses `▶`   | `note`    | halo, breathes (M3)        |
| starting        | `◔`   | `ui.jobState.starting`                                           | `info`    | halo, steady               |
| waiting         | `◷`   | `ui.jobState.queued`; reserved `◆` `ui.jobState.reserved`        | `waiting` | halo, steady               |
| needs you       | `◷`   | `ui.shell.needsYou`                                              | `waiting` | halo, steady               |
| problem         | `✕`   | `ui.jobState.failed`, `timed_out`, `lost`; `ui.severity.problem` | `problem` | halo, steady               |
| done            | `✓`   | `ui.jobState.succeeded`; machine `ui.machineState.online`        | `ok`      | halo, steady               |
| cancelled, off  | `○`   | `ui.jobState.cancelled`; `ui.poolOff`                            | `off`     | none                       |
| offline         | `○`   | `ui.machineState.offline`                                        | `off`     | none (a dead tube)         |
| not taking jobs | `◷`   | `ui.machineState.drained`                                        | `waiting` | halo, steady               |
| paused          | `‖`   | `ui.graph.live.paused` (the part draws it beside Pause)          | `waiting` | halo, steady               |
| empty           | `✓`   | the section's `empty` sentence, in a folded block                | `text-2`  | none                       |
| loading         | `◔`   | `ui.busy.loading`, one line where the content will be, with M9   | `text-2`  | none                       |
| error           | `✕`   | the state's own sentence and `ui.actions.tryAgain`               | `problem` | a card with `--a: problem` |

Tone `off` is `text-2` as edge and text on a `bg-2` fill, no halo: a tube that is switched off.

Tone to role for tiles: `ok` to `ok`, `info` to `note`, `warn` to `waiting`, `problem` to `problem`, `off` to `off`, `time` to `info`, `money` to `ok`. The Running tile keeps the data's `ok` tone (green, as the original), and it breathes because it counts what runs now; a running **job** is `note` on every screen (round three's rule, kept).

Offline on a machine block of Overview: the original drew it amber; here the block's `--m` is `waiting` (it needs you) and its chip is tone `off` with the word.

## 10. Default theme: Neon (Default)

The original palette, which round three already holds unchanged in `src/layouts/neon/theme.ts`. No value changes in this round; the look comes back through the recipes, not through new colours.

| Variable         | Dark      | Light     | The original's name    |
| ---------------- | --------- | --------- | ---------------------- |
| `--t-bg-0`       | `#0c0818` | `#f7f3ff` | bg                     |
| `--t-bg-1`       | `#181031` | `#ffffff` | card                   |
| `--t-bg-2`       | `#2a1d52` | `#e9e0ff` | card2 (a step lighter) |
| `--t-text`       | `#f3efff` | `#1c1233` | text                   |
| `--t-text-2`     | `#b3a8d9` | `#5a4c86` | dim                    |
| `--t-text-3`     | `#9f93cc` | `#65579a` | (round three)          |
| `--t-border`     | `#8a7bc2` | `#6f5fae` | edge                   |
| `--t-divider`    | `#3b2c6b` | `#d3c7f2` | line                   |
| `--t-accent`     | `#ff5fb8` | `#b8006f` | pink                   |
| `--t-on-accent`  | `#14091f` | `#ffffff` | ink                    |
| `--t-ok`         | `#5dffa3` | `#0a6f3e` | green                  |
| `--t-ok-bg`      | `#12302f` | `#e0f1e8` | (round three)          |
| `--t-waiting`    | `#ffd866` | `#8a5300` | amber                  |
| `--t-waiting-bg` | `#352a2c` | `#f6ecd8` | (round three)          |
| `--t-problem`    | `#ff7a8a` | `#b3102c` | red                    |
| `--t-problem-bg` | `#3a1630` | `#fae1e6` | (round three)          |
| `--t-note`       | `#4fe3ff` | `#00657f` | cyan                   |
| `--t-note-bg`    | `#112b45` | `#dcf0f5` | (round three)          |
| `--t-info`       | `#b79bff` | `#5a2fc9` | violet                 |
| `--t-focus`      | `#4fe3ff` | `#00657f` | cyan                   |

Derived, never literal: `--nn-tube`, `--nn-halo`, `--nn-row` (the original's `bg2`, `#120c26`, is the mix of `bg-0` and `bg-1`), every chip fill (the tone at 12%), the lit key fill (accent at 14% over `bg-1`), the hero corners, every halo. The `-bg` variables are not used by Neon's own chips (they use the 12% mix, as the original); the shared parts use them.

Contrast (WCAG 2 ratio, computed for this sheet; text needs 4.5, edges and the focus ring need 3). A halo is never counted as contrast.

| Pair                                                                 | Dark               | Light              |
| -------------------------------------------------------------------- | ------------------ | ------------------ |
| text on bg-0 / bg-1 / bg-2                                           | 17.5 / 16.1 / 13.3 | 16.2 / 17.7 / 14.0 |
| text on `--nn-row`                                                   | 16.8               | 17.0               |
| text-2 on bg-0 / bg-1 / `--nn-row`                                   | 9.0 / 8.2 / 8.6    | 6.8 / 7.5 / 7.1    |
| text-3 on bg-1 / `--nn-row`                                          | 6.5 / 6.8          | 6.2 / 5.9          |
| Tube text, pink stop (`accent`) on bg-0 / bg-1                       | 7.1 / 6.6          | 5.9 / 6.4          |
| Tube text, violet stop (`info`) on bg-0 / bg-1                       | 8.6 / 7.9          | 7.2 / 7.8          |
| Tube text, cyan stop (`note`) on bg-0 / bg-1                         | 12.9 / 11.9        | 6.1 / 6.6          |
| Tube text on the hero: `accent` on the pink corner / the cyan corner | 5.6 / 5.1          | 5.2 / 5.4          |
| Tube text on the hero: `note` on the pink corner / the cyan corner   | 10.1 / 9.3         | 5.3 / 5.5          |
| text / text-2 on the hero corners (lowest)                           | 12.6 / 6.4         | 14.3 / 6.0         |
| Tube button: on-accent on `accent` / `info` / `note`                 | 7.0 / 8.4 / 12.6   | 6.4 / 7.8 / 6.6    |
| Lit chip `ok` on its 12% fill over bg-1 / bg-0                       | 10.8 / 12.2        | 5.2 / 4.8          |
| Lit chip `waiting` over bg-1 / bg-0                                  | 10.2 / 11.4        | 5.3 / 4.9          |
| Lit chip `problem` over bg-1 / bg-0                                  | 6.1 / 6.8          | 5.6 / 5.2          |
| Lit chip `note` over bg-1 / bg-0                                     | 9.3 / 10.5         | 5.5 / 5.1          |
| Lit chip `info` over bg-1 / bg-0                                     | 6.5 / 7.3          | 6.4 / 5.9          |
| Lit chip `accent` over bg-1 / bg-0                                   | 5.6 / 6.2          | 5.2 / 4.7          |
| Tone `off` (`text-2`) on its 12% fill over bg-1                      | 6.7                | 6.2                |
| Lit key: `accent` on the 14% fill                                    | 5.4                | 5.0                |
| Lit pill: `note` on the 12% fill over bg-0                           | 10.5               | 5.1                |
| text / text-2 on a needs-you row (10% `waiting` over `--nn-row`)     | 13.8 / 7.1         | 14.7 / 6.2         |
| border on bg-0 / bg-1                                                | 5.4 / 4.9          | 4.9 / 5.4          |
| focus on bg-0 / bg-1                                                 | 12.9 / 11.9        | 6.1 / 6.6          |

Tile numerals (G2b) run from the tone to `text`; their lowest point is the tone on `bg-1` (`problem`: 7.3 dark, 6.9 light; the others higher). Tone `off` numerals run from `text-2`.

The tightest pairs are in light mode (lit chips at 4.7 to 5.3). Do not lighten a chip fill past 12% or put a lit chip on a `bg-2` surface in light mode without a new measure.

## 11. What the coding agent must check by eye

Open `design/neon/original-*.png` beside your screen for each of these.

1. **It reads as the original at arm's length.** Overview at 1300 px, dark: the tube sentence is the first thing seen, pink at the left to cyan at the right, with a pink halo behind it; the area key in force glows pink; six tiles each have their own colour on the top edge and a soft halo; machine blocks glow green, red and amber. Put it beside `original-overview-1300.png`: same family, less clutter.
2. **It is not round three.** Beside `round-three-overview-1300.png`: no flat white sentence, no grey pills, no thin smooth meters.
3. **Three strengths of light.** Squint: the signs are brightest, the lit things next, the cards dark. If everything glows the same, lower the lit things, not the signs. Count the signs in each viewport: three at most.
4. **Fewer gradients than the original.** Search the CSS for `--nn-tube`: the logo name, the page title, the two signs, the tube button, the horizon line, the text size sample. One tube button per page at most; none on Overview, Pool, Jobs, run, runner and UX. No `Open` button in the hero is a tube.
5. **Halos never cover a neighbour's text** and are never cut by a card edge: 360, 393, 768, 1300 px, with the longest machine name and the longest chip of the data.
6. **No overlap anywhere:** the key hints are the last thing in the flow; the save bar and the selection bar rest above them and never hide the last row or card; the palette and the Menu list push or centre, never cover a control you need; the review bar covers nothing you cannot scroll into view.
7. **Chips and keys wrap:** at 360 px every chip row, the state filters, the sub-page pills, the route chips and the step discs wrap; a long chip wraps its text inside itself; the page never scrolls sideways (`document.documentElement.scrollWidth` equals the window width at 360, 393, 768).
8. **The sign on a phone:** the sentence breaks between words at 360 px, never inside one; three lines at most.
9. **Motion, watched for ten seconds per screen:** the caret blinks slower than once a second; the horizon light crosses and rests; every running thing breathes together; the sentence strikes once on load and never again; the tiles come on left to right once; meters fill once. On Setup > Machines, the machine page, Pool setup and Settings > UX nothing moves but the live dot and the horizon light. Nothing flashes more than three times a second.
10. **Reduced motion** (emulate it): nothing moves at all, and every light is on at full strength; the busy button still says it is busy in words.
11. **Light mode still reads as Neon:** violet-white page, white cards with coloured left bars, the tube sentence in deep pink to violet to teal, halos at a third. If light looks washed out, raise edges to `border`, not `--nn-glow`. Compare with `original-overview-1300-light.png`.
12. **Two other themes** (one dark, one light): the tube, the halos, the corner halos, chip fills and meters all take the theme's colours; no pink is left over; tube text passes 4.5 to 1 or has fallen back to flat.
13. **No colour literal** in the layout outside `theme.ts`, except the `#000` of the meter mask.
14. **The wizard** in first-run, running, done, failed, and done after a reload: later steps cannot be pressed; Stop only while running; the busy button is disabled, has the spinner and says so; only the working step breathes; done shows the result at 22 px; failed glows red and does not move; after a reload nothing strikes or staggers.
15. **Setup shows no job and no live load**; the pool-size meters on Setup > Machines are `info`. Pool screens show no setting control. Nothing twice on a screen: no running names on the Overview machine blocks; Machines and Running on Pool > Overview are folded; the run and runner status line is drawn once; the pool status is not in the header on Overview.
16. **The shared parts** keep their structure: Neon changed only the frame (card, heads, switch keys). Their running glyph breathes; their cards move by themselves.
17. **Tap targets:** every key, pill, chip that can be pressed and option row is at least 44 px high at every width (40 is the floor of the brief; the original used 44).
18. **Focus:** tab through Overview and the wizard: the cyan ring with its soft outer ring is always visible, also on a lit key and on the tube button.
19. **Settings > UX:** every choice applies at once; `● Current` moves with it; the Phosphor theme tile and the Phosphor layout tile cannot be mistaken; the swatch dots glow in their own theme's colours.
