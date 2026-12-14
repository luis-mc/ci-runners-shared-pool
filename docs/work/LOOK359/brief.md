# LOOK359: the 80s Terminal and the CRT axis in the console

Owner, 14 Dec 07:55: the Terminal look in the console is not the prototype's; the 3 machine colour schemes are missing; Terminal does not default to Micro (C64); the CRT setting and its default per layout are missing.

## Source

The prototype snapshot (review build, commit 8f15638fd) is in `docs/work/LOOK359/proto/` on branch `CRSP590-work-notes`:

| File | Prototype path | What it holds |
| --- | --- | --- |
| `PORT-LEDGER.md` | `themes-css/PORT-LEDGER.md` | Read sections LOOK278, LOOK280, LOOK283 (CRT row) and LOOK284: change, main target, test to add |
| `themeRoot.ts` | `themes-css/themeRoot.ts` | `MACHINE_SCHEMES`, `DEFAULT_SCHEME`, `CRT_STRENGTHS`, `DEFAULT_CRT`, how a layout pick applies its scheme and CRT |
| `eighties.css` | `themes-css/themes/eighties.css` | The 80s Terminal shape (D518, scoped to `[data-layout='current']`) and the CRT layer (`:root[data-crt=subtle|full]`) |
| `eighties.tokens.css` | `snap/ui/layouts/current/eighties.tokens.css` | The colours of `vt100-green`, `ibm-amber`, `micro-c64` |
| `fonts/VT323.ttf` | `themes/fonts/VT323.ttf` | The bitmap face (SIL OFL 1.1; ship the licence text next to it) |
| `phosphor.css`, `layout-phosphor.css` | `themes/phosphor.css`, `snap/ui/layouts/phosphor/phosphor.css` | Phosphor without its own scanlines and glow (LOOK284: one CRT source) |
| `snap-themes.ts`, `snap-LookSettings.tsx` | `snap/ui/themes.ts`, `snap/ui/components/LookSettings.tsx` | The prototype's scheme list and Look settings, for comparison |

Main targets: `packages/ui/src/themes.ts`, `packages/ui/src/themes/` (`crt.css` and the 80s shape as the ledger names them), `packages/ui/src/layouts/current/` and `packages/ui/src/layouts/phosphor/`, the console's look preferences, and `packages/ui/src/components/ViewFrame.tsx`, which already has the `__crt` span.

## What to build

1. **Three machine colour schemes:** VT100 green, IBM amber and Micro (C64), with ids `vt100-green`, `ibm-amber` and `micro-c64`.
   - They join the one scheme list, after the six palettes.
   - Their swatches show their own colours.
   - All text is 4.5:1 or more.
2. **The 80s Terminal shape (D518) on the Terminal layout only:**
   - the VT323 face, with IBM Plex Mono as fallback;
   - upper-case headings, pane titles, tabs, column heads and buttons;
   - box-drawing frames;
   - reverse video for the chosen tab, row, chip and primary hover;
   - the block cursor after the page title.

   Positions and gap tokens stay as they are.
3. **CRT, the third axis of a Theme:**
   - Values: `off`, `subtle`, `full`. It is written as `data-crt` on the page root and saved like the other look preferences (the same store as Graphs and Text size).
   - **Layout defaults:** Terminal opens as Micro (C64) with CRT Full. Phosphor opens with CRT Full. Every other layout opens with CRT Off.
   - **Picking a layout** applies that layout's default scheme and CRT. A scheme or CRT picked afterwards is kept.
   - **A look saved before this change** keeps its layout and scheme, and gets its layout's default CRT.
   - **Off** draws no overlay.
   - **Subtle and Full** draw the layer from `eighties.css`: lit scanlines, glass, bloom, and in Full the rolling band, flicker and cursor blink.
   - **Reduced motion** stills the flicker and the band.
   - **In API full screen** the layer is drawn inside the frame.
4. **No CRT control in Settings in this task.** LOOK361 adds it in a compact Look section; its prototype, LOOK360, is in owner review. Leave a clean hook for it (the preference, its setter and the words in `content`).

## Tests

Write each test the ledger's "Test to add" column names for these rows. At least:
- the scheme list holds the three machines;
- a fresh Terminal is Micro (C64) with CRT Full;
- a fresh Phosphor is CRT Full;
- Radar is CRT Off;
- picking a scheme after a layout keeps it;
- an old saved look keeps its scheme;
- Off draws no overlay, and Subtle and Full differ;
- reduced motion stills the animation;
- Phosphor with CRT Off has no text-shadow.

Run the enforcement kit for what you touched:
- the no-app-CSS scan;
- DOM layout at 360, 393 and 1300 px;
- the parts-live-css test.

## Docs

- Design system: the new tokens, the scheme names and the face go into `next-version` first, with a `CHANGES` entry. Any new word goes into `content`.
- Update the console-look feature spec, and add a change note with `docs_fold.py note --task LOOK359`.

## Report

Put screenshots in the PR body, at 1300 and 393 px:
- Terminal + Micro (C64) + CRT Full;
- Terminal + VT100 green + CRT Subtle;
- Phosphor with its defaults;
- Radar with its defaults.

The orchestrator diffs them against the prototype locally.
