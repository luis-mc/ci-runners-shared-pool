# Tokens

> **Starter.** Every item in this file is a starter item. Keep, change or delete each one before v1 is approved.

Use tokens and nothing else: no raw colour, size or font in a screen. The values are given here and nowhere else.

**Prefix:** `--ds-`

## How themes work

- The dark values are the default. The console looks like a terminal. Six named colour themes change the colour values (see Colour themes).
- The light values apply under `@media (prefers-color-scheme: light)` and under `[data-theme=light]`. The attribute wins over the system setting.
- The tables list the light value first and the dark value second.
- A token has the same name in every theme. Only its value changes.
- Text and its background meet WCAG 2.2 AA contrast in every theme (UX-17): at least 4.5:1 for text, 3:1 for large text and for borders of controls. WCAG 2.2 AA stays the rule. A project may choose 7:1 for body text in the dark theme.

```css
:root {
  --ds-color-page: #0a0e0d;
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme='dark']) {
    --ds-color-page: #f3f6f4;
  }
}
[data-theme='light'] {
  --ds-color-page: #f3f6f4;
}
```

## Colour

| Token                      | Light             | Dark              | Use                                                                                       |
| -------------------------- | ----------------- | ----------------- | ----------------------------------------------------------------------------------------- |
| `--ds-color-page`          | `#f3f6f4`         | `#0a0e0d`         | page background                                                                           |
| `--ds-color-surface`       | `#ffffff`         | `#111816`         | cards, dialogs, inputs                                                                    |
| `--ds-color-text`          | `#0d1a14`         | `#d7e2dc`         | body text                                                                                 |
| `--ds-color-text-muted`    | `#45574e`         | `#93a79e`         | secondary text, hints                                                                     |
| `--ds-color-text-inactive` | `#5c635c`         | `#8a948a`         | a row shown as inactive (UX-70)                                                           |
| `--ds-color-border`        | `#6b7b73`         | `#62766d`         | borders of controls                                                                       |
| `--ds-color-divider`       | `#d2dcd7`         | `#22302b`         | lines between sections                                                                    |
| `--ds-color-primary`       | `#006a77`         | `#5ee6f0`         | the primary action, links in text                                                         |
| `--ds-color-on-primary`    | `#ffffff`         | `#04181b`         | text on the primary action                                                                |
| `--ds-color-done`          | `#0a6b33`         | `#46e08f`         | the Done tone                                                                             |
| `--ds-color-done-bg`       | `#e3f5ea`         | `#0e2a1b`         | background of Done                                                                        |
| `--ds-color-note`          | `#006779`         | `#5ed3e8`         | the Note tone                                                                             |
| `--ds-color-note-bg`       | `#def3f7`         | `#0a2a30`         | background of Note                                                                        |
| `--ds-color-running`       | see State colours | see State colours | the Running state (a running job, run or step)                                            |
| `--ds-color-running-bg`    | see State colours | see State colours | background of Running                                                                     |
| `--ds-color-running-alt`   | single-colour looks only | single-colour looks only | the second colour of the Running stripe; unset (invalid) in a look with distinct hues |
| `--ds-color-problem-alt`   | single-colour looks where failed is near done or waiting | same | the second colour of the Failed cross-hatch; set in Phosphor, Terminal Amber, Terminal btop, IBM amber and Phosphor CRT (failed within 40 degrees of hue of done or waiting: LOOK309), `initial` (invalid, not drawn) elsewhere. Phosphor dark #5b4b29-style: the surface mixed 30% toward failed |
| `--ds-color-neutral`       | see State colours | see State colours | the Cancelled, skipped and stopped state: a pure grey, 4.65:1 on the page and the surface |
| `--ds-color-needs-you`     | `#8a5200`         | `#ffb84d`         | the Needs you tone                                                                        |
| `--ds-color-needs-you-bg`  | `#fff1d6`         | `#2e2208`         | background of Needs you                                                                   |
| `--ds-color-problem`       | `#b3261e`         | `#ff7a7a`         | the Problem tone                                                                          |
| `--ds-color-problem-bg`    | `#fde8e6`         | `#351416`         | background of Problem                                                                     |
| `--ds-color-focus`         | `#006a77`         | `#5ee6f0`         | the focus ring                                                                            |
| `--ds-color-selection`     | see Colour themes | see Colour themes | the row under the cursor (a selected row is reverse video: primary fill, on-primary text) |

A tone is never shown by colour alone (UX-26). It always has a word and a glyph too (UX-58).

Terminal mapping: Done is green (healthy), Needs you is amber (waiting), Problem is red (failed), Note is cyan (info).

### State colours (LOOK303, owner decision D531 "Keep mono looks mono")

Five states each have their own token, and no component paints a state with `--ds-color-primary` (the accent: links, focus, the current row, buttons): passed or done is `--ds-color-done`, running is `--ds-color-running`, failed or timed out is `--ds-color-problem`, waiting or queued is `--ds-color-needs-you`, cancelled, skipped or stopped is `--ds-color-neutral`. `-bg`, `-tint`, `on-` and `on-...-tint` exist for running as for the other tones (`on-running` is `on-note`).

- **A look with distinct hues** (Tokyo Night, Catppuccin, Gruvbox, Solarized, Nord, Terminal Dracula and Mocha, Micro (C64), and the palettes of Radar, Bulletin, Neon, Gate Board, Prompt, Mission Control, Pixel and Worksheet): the five colours are pairwise at least 20 apart (CIE Lab distance), running and done differ in hue by at least 40 degrees, and each is at least 4.5:1 on the page and the surface in dark and light. Running is blue or cyan taken from the palette; Gruvbox running is blue, so it no longer sits next to its orange waiting.
- **A single-colour look** (Phosphor, Terminal Green, Amber, Ice, btop, VT100 green, IBM amber, Phosphor CRT): running keeps the accent colour (`--ds-color-running` equals `--ds-color-primary`) and is always told by an animated stripe wherever it is drawn as a bar, a row edge or a status word; done is a solid fill. The stripe colours are `--ds-color-running` and `--ds-color-running-alt` (the surface mixed 30% toward running); `--ds-color-running-alt` is set in these looks only, so the stripe image is invalid, and not drawn, elsewhere. Under `prefers-reduced-motion` the stripe stays and only its motion stops. The CRT setting never hides it. Failed keeps its own colour; where that colour is within 40 degrees of hue of done or waiting (Phosphor, Terminal Amber, Terminal btop, IBM amber, Phosphor CRT, where failed is the same amber) it is also told by a static cross-hatch on every bar, a thicker row edge and the status word's underline, drawn with `--ds-color-problem-alt` (LOOK309, D539); Terminal Green, Ice and VT100 green keep a plain red. Waiting keeps its colour and a diagonal hatch.
- **Neutral** is the dimmest pure grey that is 4.65:1 on the page and on the surface.
- Terminal Dracula and Mocha are treated as distinct-hue looks: their palettes have green, cyan or blue, red, yellow and purple, and the layout's own chrome is not one colour.

The values the CSS holds (the key without the prefix `--ds-color-`; a scheme with no light form is listed dark only):

| Scheme | Mode | done | running | failed | waiting | neutral | Single-colour |
| --- | --- | --- | --- | --- | --- | --- | --- |
| phosphor | dark | #6dff8f | #4dff88 | #ff7466 | #ffc94d | #7e7e7e | yes |
| phosphor | light | #0f6b2c | #0f6b2c | #b3261e | #8a5200 | #6d6d6d | yes |
| tokyo-night | dark | #9ece6a | #7dcfff | #ff8aa0 | #e0af68 | #868686 | no |
| tokyo-night | light | #3a6a17 | #0f6587 | #b4214a | #865500 | #626262 | no |
| catppuccin | dark | #a6e3a1 | #89b4fa | #f38ba8 | #f9e2af | #898989 | no |
| catppuccin | light | #2f6d1a | #1a55d6 | #b5163a | #835300 | #676767 | no |
| gruvbox | dark | #b8bb26 | #7ab0e0 | #ff6b5a | #fe8019 | #919191 | no |
| gruvbox | light | #5d5a0a | #076678 | #9d0006 | #8f3e02 | #646464 | no |
| solarized | dark | #a5c23a | #6cbcf5 | #ff9a95 | #e0b13a | #9b9b9b | no |
| solarized | light | #4f6000 | #1a5f96 | #b0201d | #7d5300 | #6f6f6f | no |
| nord | dark | #a3be8c | #88c0d0 | #ef9aa1 | #ebcb8b | #9e9e9e | no |
| nord | light | #466a2c | #2f6585 | #a3343f | #805600 | #666666 | no |
| terminal-green | dark | #4fd18b | #4fd18b | #e0605a | #d9c04a | #808080 | yes |
| terminal-green | light | #1b6a3d | #1b6a3d | #a52f2a | #785a00 | #696969 | yes |
| terminal-amber | dark | #e8b44a | #e8b44a | #e0705a | #f0d060 | #7e7e7e | yes |
| terminal-amber | light | #865400 | #865400 | #a5352a | #6a5400 | #686868 | yes |
| terminal-ice | dark | #5fd0c4 | #5fd0c4 | #e86a7a | #e0c868 | #7f7f7f | yes |
| terminal-ice | light | #08666f | #08666f | #a3253d | #675700 | #696969 | yes |
| terminal-btop | dark | #77ca9b | #77ca9b | #e0605a | #dca032 | #7b7b7b | yes |
| terminal-btop | light | #1d6b44 | #1d6b44 | #a8302a | #7a5400 | #676767 | yes |
| terminal-dracula | dark | #50fa7b | #8be9fd | #ff5555 | #f1fa8c | #7b7b7b | no |
| terminal-dracula | light | #17702f | #0a6a85 | #b01e3c | #6b5a00 | #676767 | no |
| terminal-mocha | dark | #a6e3a1 | #89b4fa | #f38ba8 | #f9e2af | #7b7b7b | no |
| terminal-mocha | light | #276b1a | #1a52c4 | #c0203f | #8a5a00 | #666666 | no |
| vt100-green | dark | #33ff66 | #33ff66 | #ff7a5c | #d8ff5c | #7f7f7f | yes |
| ibm-amber | dark | #ffb000 | #ffb000 | #ff7352 | #fff0a3 | #7c7c7c | yes |
| micro-c64 | dark | #8ee8a0 | #9fd9ff | #ff9a9a | #f4ee9a | #a1a1a1 | no |
| radar-default | dark | #50fa7b | #8be9fd | #ff5555 | #f1fa8c | #7b7b7b | no |
| radar-default | light | #17702f | #0a6a85 | #b01e3c | #6b5a00 | #676767 | no |
| bulletin-default | dark | #55ff55 | #55ffff | #ff6b6b | #ffff55 | #7f7f7f | no |
| bulletin-default | light | #006200 | #00606a | #a40000 | #6a4600 | #606060 | no |
| phosphor-default | dark | #ffb000 | #ffd98a | #ffd98a | #ffd98a | #7d7d7d | yes |
| phosphor-default | light | #0f4a24 | #03210e | #03210e | #03210e | #636363 | yes |
| neon-default | dark | #5dffa3 | #4fe3ff | #ff7a8a | #ffd866 | #818181 | no |
| neon-default | light | #0a6f3e | #00657f | #b3102c | #8a5300 | #6e6e6e | no |
| gates-default | dark | #5fd38a | #7fd4e8 | #ff7b72 | #f0c24a | #838383 | no |
| gates-default | light | #17693a | #0b6577 | #b3261e | #7a5200 | #6c6c6c | no |
| prompt-default | dark | #62e8a6 | #72d6ff | #ff8294 | #ffc765 | #848484 | no |
| prompt-default | light | #0a6e41 | #0a5f8a | #b0213a | #7d4c00 | #6d6d6d | no |
| mission-default | dark | #50fa7b | #8be9fd | #ff5555 | #f1fa8c | #7b7b7b | no |
| mission-default | light | #17702f | #0a6a85 | #b01e3c | #6b5a00 | #676767 | no |
| pixel-default | dark | #6fdc8c | #7cc6ff | #ff7b8e | #ffd166 | #8b8b8b | no |
| pixel-default | light | #1f6a35 | #1a5a8a | #a81f36 | #7a5200 | #696969 | no |
| sheet-default | dark | #69d39a | #6cc4e8 | #ff8478 | #f2c14e | #868686 | no |
| sheet-default | light | #1c6b3c | #0f6079 | #b0271f | #7c5400 | #6c6c6c | no |

### Text on a fill

Text on a fill comes in pairs. Every fill role has its own `on-` text token. A fill and its text are always set together, and never mixed with another pair. The kit's contrast guard reads these pairs.

- A solid fill is `--ds-color-X` with its text `--ds-color-on-X`.
- A tint fill is `--ds-color-X-tint` with its text `--ds-color-on-X-tint`.
- The `-bg` tokens above have the value of the tint. Keep them until every screen uses the tint pair.

| Token                          | Light     | Dark      | Use                            |
| ------------------------------ | --------- | --------- | ------------------------------ |
| `--ds-color-on-done`           | `#ffffff` | `#06110c` | text on a solid Done fill      |
| `--ds-color-done-tint`         | `#e3f5ea` | `#0e2a1b` | a quiet Done fill              |
| `--ds-color-on-done-tint`      | `#0a6b33` | `#46e08f` | text on the Done tint          |
| `--ds-color-on-note`           | `#ffffff` | `#06110c` | text on a solid Note fill      |
| `--ds-color-note-tint`         | `#def3f7` | `#0a2a30` | a quiet Note fill              |
| `--ds-color-on-note-tint`      | `#006779` | `#5ed3e8` | text on the Note tint          |
| `--ds-color-on-needs-you`      | `#ffffff` | `#06110c` | text on a solid Needs you fill |
| `--ds-color-needs-you-tint`    | `#fff1d6` | `#2e2208` | a quiet Needs you fill         |
| `--ds-color-on-needs-you-tint` | `#8a5200` | `#ffb84d` | text on the Needs you tint     |
| `--ds-color-on-problem`        | `#ffffff` | `#06110c` | text on a solid Problem fill   |
| `--ds-color-problem-tint`      | `#fde8e6` | `#351416` | a quiet Problem fill           |
| `--ds-color-on-problem-tint`   | `#b3261e` | `#ff7a7a` | text on the Problem tint       |

## Colour themes

Owner decisions LOOK D1 and D2 (2026-11-15): the console looks like TUI panes, and all six palettes are themes the user picks in Settings (UX-60). A theme is a set of token values and nothing else (UX-55).

- **Six themes:** `phosphor`, `tokyo-night`, `catppuccin`, `gruvbox`, `solarized`, `nord`; the seventh, `terminal`, is chosen as the Look (see Terminal below). Each has a dark and a light value set.
- **Default for a new install:** the Terminal theme with the Dracula palette (`data-theme-name=terminal`, `data-pal=dracula`), in dark mode (owner decision 29 Nov 2026, CRSP430; it was Phosphor, LOOK D11). The console sets both attributes before the first paint when nothing is saved; a saved choice, a saved Terminal Green included, always wins. The stylesheet itself still holds the Phosphor values as its base, so a page that sets no theme attribute (the public website, the update window) keeps drawing in Phosphor; the tables of the first colour section above describe the starter values and are replaced by the Phosphor values below. The light themes keep exactly the look page values (D12).
- **A sample of a theme:** an element that carries both `data-theme-name` and `data-theme` (the theme preview) keeps its own mode inside a page in any theme or mode.
- **How a theme is applied:** the attribute `data-theme-name=<id>` on the page root picks the theme. The mode stays as written under "How themes work": `[data-theme=light|dark]` or the system setting. The two attributes are independent. The attribute may also sit on one element (the swatch row in Settings); the tokens then apply to that element and what is inside it.
- **New token:** `--ds-color-selection`, the fill of the row under the cursor. A selected row is drawn in reverse video: `--ds-color-primary` fill with `--ds-color-on-primary` text.
- **Radius:** `--ds-radius-1`, `--ds-radius-2` and `--ds-radius-3` come from the theme: `0` for Phosphor, Tokyo Night, Gruvbox and Solarized, `8px` for Catppuccin, `6px` for Nord. `--ds-radius-round` does not change.
- **Focus effects:** `--ds-glow-focus` and `--ds-scanline-focus` follow each theme's primary colour (dark: ring plus glow, scanline at 6%; light: ring only, no scanline).
- **Derived values** (the same rule for every theme, so nothing is hand-picked): `--ds-color-divider` is the border mixed 30% into the surface. Each tone's tint (`--ds-color-X-tint`, and `-bg` with the same value) is the tone mixed 14% (dark) or 12% (light) into the surface, thinner when the tone would not read 4.5:1 on it. `--ds-color-on-X` (text on a solid tone) is on-primary, else white, else black, the first that reads 4.5:1. `--ds-color-on-X-tint` is the tone itself. `--ds-color-focus` is the primary.
- **Contrast:** in every theme and mode, text pairs are at least 4.5:1 (text, muted text, inactive text and every tone on the page, the surface and the selection fill; on-primary on primary; every `on-` pair) and borders at least 3:1 on the page and the surface (UX-17). `scripts/design/themes.test.ts` proves it, and proves that every theme defines every token. The values live in `scripts/design/themes.data.ts`; `scripts/design/gen-themes.ts` writes `packages/ui/src/tokens.css` from them.

The tables list the values the CSS holds. The keys are the tokens without the prefix `--ds-color-`.

### Phosphor (`phosphor`)

Radius: `--ds-radius-1` 0, `--ds-radius-2` 0, `--ds-radius-3` 0.

| Token                      | Dark      | Light     |
| -------------------------- | --------- | --------- |
| `--ds-color-page`          | `#040a05` | `#eef5ea` |
| `--ds-color-surface`       | `#08130a` | `#f9fcf7` |
| `--ds-color-text`          | `#b9f7b4` | `#0e2a12` |
| `--ds-color-text-muted`    | `#78b874` | `#3f5e41` |
| `--ds-color-text-inactive` | `#8a948a` | `#5c635c` |
| `--ds-color-border`        | `#4a8a47` | `#5f7d61` |
| `--ds-color-primary`       | `#4dff88` | `#0f6b2c` |
| `--ds-color-on-primary`    | `#021207` | `#ffffff` |
| `--ds-color-done`          | `#6dff8f` | `#0f6b2c` |
| `--ds-color-note`          | `#7fe7ff` | `#005f73` |
| `--ds-color-needs-you`     | `#ffc94d` | `#8a5200` |
| `--ds-color-problem`       | `#ff7466` | `#b3261e` |
| `--ds-color-selection`     | `#123d1a` | `#d4ead2` |

### Tokyo Night (`tokyo-night`)

Radius: `--ds-radius-1` 0, `--ds-radius-2` 0, `--ds-radius-3` 0.

| Token                      | Dark      | Light     |
| -------------------------- | --------- | --------- |
| `--ds-color-page`          | `#16161e` | `#e1e2e7` |
| `--ds-color-surface`       | `#1a1b26` | `#f4f5f8` |
| `--ds-color-text`          | `#c0caf5` | `#343b58` |
| `--ds-color-text-muted`    | `#9aa5ce` | `#4f5574` |
| `--ds-color-text-inactive` | `#8a948a` | `#5c635c` |
| `--ds-color-border`        | `#6b74a3` | `#6b7194` |
| `--ds-color-primary`       | `#7aa2f7` | `#2350b5` |
| `--ds-color-on-primary`    | `#11121a` | `#ffffff` |
| `--ds-color-done`          | `#9ece6a` | `#3a6a17` |
| `--ds-color-note`          | `#7dcfff` | `#0f6587` |
| `--ds-color-needs-you`     | `#e0af68` | `#865500` |
| `--ds-color-problem`       | `#ff8aa0` | `#b4214a` |
| `--ds-color-selection`     | `#292e48` | `#d5d9ea` |

### Catppuccin (`catppuccin`)

Radius: `--ds-radius-1` 8px, `--ds-radius-2` 8px, `--ds-radius-3` 8px.

| Token                      | Dark      | Light     |
| -------------------------- | --------- | --------- |
| `--ds-color-page`          | `#181825` | `#e6e9ef` |
| `--ds-color-surface`       | `#1e1e2e` | `#eff1f5` |
| `--ds-color-text`          | `#cdd6f4` | `#4c4f69` |
| `--ds-color-text-muted`    | `#a6adc8` | `#5c5f77` |
| `--ds-color-text-inactive` | `#8a948a` | `#5c635c` |
| `--ds-color-border`        | `#7f849c` | `#7c7f93` |
| `--ds-color-primary`       | `#cba6f7` | `#7a2ee0` |
| `--ds-color-on-primary`    | `#1e1e2e` | `#ffffff` |
| `--ds-color-done`          | `#a6e3a1` | `#2f6d1a` |
| `--ds-color-note`          | `#89dceb` | `#0b6680` |
| `--ds-color-needs-you`     | `#f9e2af` | `#835300` |
| `--ds-color-problem`       | `#f38ba8` | `#b5163a` |
| `--ds-color-selection`     | `#313244` | `#dce0e8` |

### Gruvbox (`gruvbox`)

Radius: `--ds-radius-1` 0, `--ds-radius-2` 0, `--ds-radius-3` 0.

| Token                      | Dark      | Light     |
| -------------------------- | --------- | --------- |
| `--ds-color-page`          | `#1d2021` | `#f2e5bc` |
| `--ds-color-surface`       | `#282828` | `#fbf1c7` |
| `--ds-color-text`          | `#ebdbb2` | `#3c3836` |
| `--ds-color-text-muted`    | `#bdae93` | `#5a514a` |
| `--ds-color-text-inactive` | `#8a948a` | `#5c635c` |
| `--ds-color-border`        | `#7c6f64` | `#7c6f64` |
| `--ds-color-primary`       | `#fabd2f` | `#076678` |
| `--ds-color-on-primary`    | `#1d2021` | `#ffffff` |
| `--ds-color-done`          | `#b8bb26` | `#5d5a0a` |
| `--ds-color-note`          | `#8ec0a8` | `#076678` |
| `--ds-color-needs-you`     | `#fe8019` | `#8f3e02` |
| `--ds-color-problem`       | `#ff6b5a` | `#9d0006` |
| `--ds-color-selection`     | `#32302f` | `#ebdbb2` |

### Solarized (`solarized`)

Radius: `--ds-radius-1` 0, `--ds-radius-2` 0, `--ds-radius-3` 0.

| Token                      | Dark      | Light     |
| -------------------------- | --------- | --------- |
| `--ds-color-page`          | `#002b36` | `#fdf6e3` |
| `--ds-color-surface`       | `#073642` | `#fffbf0` |
| `--ds-color-text`          | `#d2dbd9` | `#073642` |
| `--ds-color-text-muted`    | `#a5b4b5` | `#4c6168` |
| `--ds-color-text-inactive` | `#9aa29a` | `#5c635c` |
| `--ds-color-border`        | `#7a9497` | `#6d7f83` |
| `--ds-color-primary`       | `#6cbcf5` | `#1a5f96` |
| `--ds-color-on-primary`    | `#002b36` | `#ffffff` |
| `--ds-color-done`          | `#a5c23a` | `#4f6000` |
| `--ds-color-note`          | `#4fcfc4` | `#1d6e68` |
| `--ds-color-needs-you`     | `#e0b13a` | `#7d5300` |
| `--ds-color-problem`       | `#ff9a95` | `#b0201d` |
| `--ds-color-selection`     | `#0a3f4c` | `#eee8d5` |

### Nord (`nord`)

Radius: `--ds-radius-1` 6px, `--ds-radius-2` 6px, `--ds-radius-3` 6px.

| Token                      | Dark      | Light     |
| -------------------------- | --------- | --------- |
| `--ds-color-page`          | `#20242c` | `#e5e9f0` |
| `--ds-color-surface`       | `#2e3440` | `#f6f8fb` |
| `--ds-color-text`          | `#eceff4` | `#2e3440` |
| `--ds-color-text-muted`    | `#b4bccb` | `#4c566a` |
| `--ds-color-text-inactive` | `#9aa29a` | `#5c635c` |
| `--ds-color-border`        | `#76829b` | `#6b768c` |
| `--ds-color-primary`       | `#88c0d0` | `#2f6585` |
| `--ds-color-on-primary`    | `#1b2029` | `#ffffff` |
| `--ds-color-done`          | `#a3be8c` | `#466a2c` |
| `--ds-color-note`          | `#93b4d6` | `#3a5d88` |
| `--ds-color-needs-you`     | `#ebcb8b` | `#805600` |
| `--ds-color-problem`       | `#ef9aa1` | `#a3343f` |
| `--ds-color-selection`     | `#363c4a` | `#dde3ec` |

## Type families

System monospace stacks only. Nothing is bundled and nothing is loaded from the network. All text is monospace, like a terminal.

| Token            | Value                                                                                     | Use        |
| ---------------- | ----------------------------------------------------------------------------------------- | ---------- |
| `--ds-font-body` | `ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace` | all text   |
| `--ds-font-mono` | `ui-monospace, "Cascadia Mono", "SF Mono", Menlo, Consolas, "Liberation Mono", monospace` | code, logs |

## Type scale

One root factor, `--ds-type-scale` (`0.85`, owner decision 28 Nov 2026: "the fonts seem too big, reduce to between 80-90%"), multiplies every size and the icon size, so the whole console moves together and the ratios between the levels stay. A size never falls below its floor: 11 px for a badge and secondary text, 12 px for body text. Touch targets, control heights, rows and spacing are not scaled (UX-16 keeps 44 px). The Text size choice of Settings, Appearance (CRSP399) sets `data-text-size` on the page root, which moves this one factor: 80 % = `0.68`, 90 % = `0.765`, 100 % = `0.85` (the base), 110 % = `0.935`, 120 % = `1.02`, 130 % = `1.105`. The floors still hold at 80 %.

| Token                    | Value                                          | Size at 0.85 | Use                  |
| ------------------------ | ---------------------------------------------- | ------------ | -------------------- |
| `--ds-type-scale`        | `0.85`                                         | -            | factor of every size |
| `--ds-size-1`            | `max(0.6875rem, calc(0.75rem * scale))`        | 11 px (floor) | badge               |
| `--ds-size-2`            | `max(0.6875rem, calc(0.875rem * scale))`       | 11.9 px      | hint, secondary text |
| `--ds-size-3`            | `max(0.75rem, calc(1rem * scale))`             | 13.6 px      | body, label, button  |
| `--ds-size-4`            | `calc(1.125rem * scale)`                       | 15.3 px      | subtitle             |
| `--ds-size-5`            | `calc(1.25rem * scale)`                        | 17 px        | section title        |
| `--ds-size-6`            | `calc(1.75rem * scale)`                        | 23.8 px      | page title           |
| `--ds-size-row`          | `var(--ds-size-3)`                             | 13.6 px      | text of a list or timeline row (CRSP724) |
| `--ds-size-code`         | `var(--ds-size-1)`                             | 11 px (floor) | log lines, code (CRSP724) |
| `--ds-size-caption`      | `var(--ds-size-1)`                             | 11 px (floor) | axis, legend, caption (CRSP724) |
| `--ds-row-block`         | `calc(var(--ds-size-4) * var(--ds-line-height-tight) + 2 * var(--ds-space-1))` | - | height of one row (CRSP724) |
| `--ds-line-height`       | `1.5`      | body text            |
| `--ds-line-height-tight` | `1.25`     | titles               |

## Type roles

Each role names its weight. The ceiling is the heaviest weight the role may use. A role never goes above its ceiling, and no role uses a weight outside the weight tokens.

| Token                  | Value |
| ---------------------- | ----- |
| `--ds-weight-regular`  | `400` |
| `--ds-weight-semibold` | `600` |
| `--ds-weight-bold`     | `700` |

| Role          | Size          | Weight | Ceiling | Family           |
| ------------- | ------------- | ------ | ------- | ---------------- |
| Page title    | `--ds-size-6` | 700    | 700     | `--ds-font-body` |
| Section title | `--ds-size-5` | 600    | 600     | `--ds-font-body` |
| Subtitle      | `--ds-size-4` | 400    | 400     | `--ds-font-body` |
| Body          | `--ds-size-3` | 400    | 600     | `--ds-font-body` |
| Label         | `--ds-size-3` | 600    | 600     | `--ds-font-body` |
| Button        | `--ds-size-3` | 600    | 600     | `--ds-font-body` |
| Secondary     | `--ds-size-2` | 400    | 600     | `--ds-font-body` |
| Hint          | `--ds-size-2` | 400    | 400     | `--ds-font-body` |
| Badge         | `--ds-size-1` | 600    | 600     | `--ds-font-body` |
| Code          | `--ds-size-2` | 400    | 400     | `--ds-font-mono` |

## Spacing

| Token             | Value  | Use                                                                          |
| ----------------- | ------ | ---------------------------------------------------------------------------- |
| `--ds-space-0`    | `0`    | none                                                                         |
| `--ds-space-1`    | `4px`  | tight gaps                                                                   |
| `--ds-space-2`    | `8px`  | gap inside a control                                                         |
| `--ds-space-3`    | `12px` | gap between related items                                                    |
| `--ds-space-4`    | `16px` | default gap, page gutter on a phone                                          |
| `--ds-space-5`    | `24px` | gap between cards                                                            |
| `--ds-space-6`    | `32px` | gap between sections (`Stack gap="section"`, the sections of a Settings tab) |
| `--ds-space-7`    | `48px` | page padding on wide screens                                                 |
| `--ds-target-min` | `44px` | smallest touch target (UX-16)                                                |
| `--ds-chip-on-ink-mix` | `85%` | how much of the primary the selected compact chip's words keep; the rest is the text ink, for 4.5:1 on the chip tint (component 12, D397) |

### Layout rhythm tokens (LOOK260, UX-122)

| Token | Value | Use |
| ----- | ----- | --- |
| `--sp-gap` | per layout, `8px` at the menu and `16px` below it | the gap of the page start rhythm; set by a layout's own file, read by `spacing.css` |
| `--sp-frame` | per layout | the frame's own padding; set by a layout's own file |

These are tokens of the layout, not values an app sets (UX-122, UX-103). The rhythm is menu to section tabs 8 px, tabs to title 16, title to page tabs 16, page tabs to view tabs 12.

## Radius

| Token               | Value   | Use             |
| ------------------- | ------- | --------------- |
| `--ds-radius-1`     | `2px`   | inputs, badges  |
| `--ds-radius-2`     | `2px`   | buttons, cards  |
| `--ds-radius-3`     | `4px`   | dialogs, sheets |
| `--ds-radius-round` | `999px` | chips, switches |

## Shadows

| Token           | Light                            | Dark                           | Use                             |
| --------------- | -------------------------------- | ------------------------------ | ------------------------------- |
| `--ds-shadow-1` | `0 0 0 rgba(0, 0, 0, 0)`         | `0 0 0 rgba(0, 0, 0, 0)`       | cards: a thin border, no shadow |
| `--ds-shadow-2` | `0 2px 6px rgba(0, 0, 0, 0.12)`  | `0 0 0 1px rgba(0, 0, 0, 0.6)` | sticky bars, menus              |
| `--ds-shadow-3` | `0 8px 24px rgba(0, 0, 0, 0.18)` | `0 0 0 1px rgba(0, 0, 0, 0.8)` | dialogs, sheets                 |

## Effects

The terminal glow and scanline appear only on the focused control (UX-59). Nothing else glows. Under `prefers-reduced-motion: reduce` the scanline is off and the glow does not animate.

| Token                 | Light               | Dark                                                                                   | Use                                                                                                                                             |
| --------------------- | ------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ds-glow-focus`     | `0 0 0 1px #006a77` | `0 0 0 1px #5ee6f0, 0 0 8px rgba(94, 230, 240, 0.55)`                                  | added to the focus ring                                                                                                                         |
| `--ds-scanline-focus` | `none`              | `repeating-linear-gradient(0deg, rgba(94, 230, 240, 0.06) 0 1px, transparent 1px 3px)` | background layer of the focused control                                                                                                         |
| `--ds-cursor-blink`   | `1000ms`            | `1000ms`                                                                               | the block caret of every single-line text box (component 21, `CaretInput`), the command palette's included; `0ms` (steady) under reduced motion |

## Breakpoints

A screen works from 360 px up (UX-16). Write layouts mobile first.

| Token          | Value    | Use                             |
| -------------- | -------- | ------------------------------- |
| `--ds-bp-min`  | `360px`  | the smallest supported width    |
| `--ds-bp-sm`   | `600px`  | phone to tablet                 |
| `--ds-bp-md`   | `900px`  | tablet to desktop               |
| `--ds-bp-lg`   | `1200px` | wide screens                    |
| `--ds-bp-wide` | `1400px` | wide layouts start here (UX-84) |
| `--ds-bp-xl`   | `1600px` | very wide screens               |

CSS cannot read a custom property inside a media query. Write these values in the query itself.

## Layout

| Token                     | Value   | Use                                        |
| ------------------------- | ------- | ------------------------------------------ |
| `--ds-card-min`           | `280px` | smallest card width in a card grid (UX-10) |
| `--ds-width-field-short`  | `8rem`  | short box (UX-23)                          |
| `--ds-width-field-medium` | `20rem` | medium box (UX-23)                         |
| `--ds-width-field-full`   | `100%`  | full box (UX-23)                           |

### Per width

These tokens take a different value at each width. The gutter is the space at the side of the page. The padding is the space above and below the content. Write the changes in a media query (see Breakpoints).

| Token               | Below `--ds-bp-sm` | `--ds-bp-sm` and up | `--ds-bp-lg` and up | Use                                                                                              |
| ------------------- | ------------------ | ------------------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| `--ds-page-gutter`  | `16px`             | `24px`              | `24px`              | space at the side of the page: the one gutter of the header, menu, page and key-hint bar (UX-69) |
| `--ds-pane-inner`   | `12px`             | `16px`              | `16px`              | the one inner edge of a pane: title, fields, help text, notes and table (UX-69)                  |
| `--ds-page-padding` | `16px`             | `24px`              | `32px`              | space above and below the page content                                                           |

### Frame widths

| Token               | Value   | Use                                                                                                                  |
| ------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| `--ds-frame-narrow` | `40rem` | the sign-in and other auth pages only (`Page frame="narrow"`, UX-69); no other page uses it                          |
| `--ds-frame-wide`   | `100%` | (was `96rem`, LOOK279) the one page frame: it fills the window less the page gutter; header, menu, page and key-hint bar share its left and right edge (UX-69). Every band, bar and strip follows this one token |
| `--ds-frame-marketing` | `72rem` | the column of a public, signed-out page: menu, page and footer of the site frame (component 86); no console page uses it |
| `--ds-measure-prose`   | `72ch`  | the widest line of running text from a document (component 90) |

### Control heights

| Token                       | Value  | Use                                                                                                                                                                                                                               |
| --------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--ds-control-height`       | `44px` | a button, a field and a select. Never below `--ds-target-min`                                                                                                                                                                     |
| `--ds-control-height-large` | `52px` | the one primary action on a small screen                                                                                                                                                                                          |
| `--ds-row-action-width`     | `8rem` | the width of the row-action column of a table (UX-72); the label never wraps                                                                                                                                                      |
| `--ds-row-action-width-wide` | `12rem` | the width of the row-action column of a table whose rows have different, longer words (Runners: Register again, Delete registration); the table asks for it with `action.wide` (UX-72); `13rem` before CRSP495 |
| `--ds-cell-grow-min`        | `6rem` | the narrowest a grow column of a one-line table gets before the table drops a column into the detail; a grow column takes the width its values need from the rest and wraps; the weight (`--ds-grow`) scales this minimum (UX-72) |

## Border widths

The list is closed. A screen uses one of these and no other width.

| Token | Value | Use |
|---|---|---|
| `--ds-border-thin` | `1px` | control borders, dividers, rules between rows (`--ds-hairline`) |
| `--ds-border-medium` | `2px` | the Note edge; a chosen tile |
| `--ds-border-thick` | `3px` | the focus ring; the Done and Needs you edges |
| `--ds-border-double` | `6px` | the Problem edge, always a double line |
| `--ds-border-width` | `var(--ds-border-thin)` | the one width a layout calculation subtracts for a border (`calc(var(--ds-space-3) - var(--ds-border-width))`); never a bare `1px` in a calc (UX-81) |

## Opacity

| Token | Value | Use |
|---|---|---|
| `--ds-opacity-disabled` | `0.6` | a disabled control and a row of Remove or Update that waits for a choice; the reason is always in words beside it (UX-82, UX-17) |

## Motion

| Token                    | Value                            | Use                                              |
| ------------------------ | -------------------------------- | ------------------------------------------------ |
| `--ds-duration-fast`     | `100ms`                          | hover, press                                     |
| `--ds-duration-base`     | `200ms`                          | open and close                                   |
| `--ds-duration-slow`     | `400ms`                          | sheets, page changes                             |
| `--ds-duration-loop`     | `1200ms`                         | one turn of a looping bar or spinner             |
| `--ds-duration-reduced`  | `0ms`                            | every duration under reduced motion              |
| `--ds-duration-screen`   | `300ms`                          | a screen entering                                |
| `--ds-duration-progress` | `300ms`                          | the fill of a progress bar moving to a new value |
| `--ds-duration-toast`    | `5000ms`                         | how long a passing message stays                 |
| `--ds-duration-travel`   | `5000ms`                         | a job moving between rings on the Radar (LOOK315) |
| `--ds-duration-sweep`    | `12000ms`                        | one turn of the Radar sweep; a blip fades over one turn (LOOK315, LOOK319)            |
| `--ds-duration-trail`    | `20000ms`                        | how long the track of a job that moved stays (LOOK319) |
| `--ds-duration-blip` | 3000ms | How long a blip, or a slot a job has just reached, takes to fade after the sweep passes (a quarter turn); 0ms under reduced motion |
| `--ds-duration-done` | 180000ms | How long a finished job's mark stays in the Radar's DONE ring, fading; kept under reduced motion (the mark is steady) (LOOK320) |
| `--ds-duration-done-failed` | 600000ms | The same for a failed or timed-out job, so a failure stays longer (LOOK320) |
| `--ds-duration-pulse` | 4000ms | One wave of the Radar's pulse, from the centre out to the rim; 0ms under reduced motion (no wave) (LOOK320) |
| `--ds-dash-dotted` | `1 5` | Dash pattern of a dotted subtle line (the repository link of a highlighted job on the Radar) |
| `--ds-ease`              | `cubic-bezier(0.2, 0, 0, 1)`     | all movement                                     |
| `--ds-ease-in-out`       | `cubic-bezier(0.42, 0, 0.58, 1)` | movement that starts and ends at rest            |

Motion has a purpose: it shows where something came from or went to (UX-36).

Under `prefers-reduced-motion: reduce` every duration is `0ms` and nothing animates, except a progress bar of unknown total, which shows a static striped fill (UX-17, UX-29). The Radar's `--ds-duration-travel`, `--ds-duration-sweep`, `--ds-duration-trail`, `--ds-duration-blip` and `--ds-duration-pulse` are `0ms` there; `--ds-duration-done` and `--ds-duration-done-failed` keep their value, because a finished job's mark is steady under reduced motion and does not fade (LOOK320).

## Row heights

Starter values. Change to fit.

| Token              | Value  | Use                                    |
| ------------------ | ------ | -------------------------------------- |
| `--ds-row`         | `56px` | a list row without a picture (UX-25)   |
| `--ds-row-picture` | `88px` | a list row with a picture              |
| `--ds-hairline`    | `1px`  | a thin quiet edge or rule between rows |
| `--ds-dot-r`       | `2px`  | the radius of a dot in the dotted form of a column, an area or a heat cell (`dots.tsx` `GRID_R`) |
| `--ds-dot-gap`     | `3px`  | the gap between two such dots (`dots.tsx` `GRID_GAP`) |
| `--ds-icon-size`   | `16px` | a small icon beside text               |

## Tone shapes

A tone is also told by the shape of its edge, so it never rests on colour alone (UX-26). Starter values. Change to fit.

| Tone      | Edge         |
| --------- | ------------ |
| Done      | `3px solid`  |
| Note      | `2px solid`  |
| Needs you | `3px dashed` |
| Problem   | `6px double` |

| Token           | Value  | Use                                |
| --------------- | ------ | ---------------------------------- |
| `--ds-tone-bar` | `12px` | the bar down the left of a message |

## Focus

| Token               | Value | Use                                |
| ------------------- | ----- | ---------------------------------- |
| `--ds-focus-width`  | `3px` | width of the focus ring            |
| `--ds-focus-offset` | `2px` | gap between a control and its ring |

- Every control shows the ring on `:focus-visible`, in `--ds-color-focus` (UX-17).
- Under `forced-colors: active` the ring uses the system colour `Highlight`.

## Z-order

One scale. A screen never writes a raw `z-index` (UX-1).

| Token            | Value | Use                                    |
| ---------------- | ----- | -------------------------------------- |
| `--ds-z-base`    | `0`   | page content                           |
| `--ds-z-sticky`  | `100` | sticky bars and docked headers         |
| `--ds-z-menu`    | `200` | menus and pop-overs                    |
| `--ds-z-overlay` | `300` | the dimmed page behind a dialog        |
| `--ds-z-dialog`  | `400` | dialogs and sheets                     |
| `--ds-z-toast`   | `500` | the one app-wide banner when it floats |

## Density

A project may offer a compact density. It changes only these tokens. The touch target stays `--ds-target-min` (UX-16).

| Token          | Comfortable | Compact | Use                       |
| -------------- | ----------- | ------- | ------------------------- |
| `--ds-row`     | `56px`      | `44px`  | list row height           |
| `--ds-space-3` | `12px`      | `8px`   | gap between related items |
| `--ds-space-5` | `24px`      | `16px`  | gap between cards         |

## Use your own font

1. Add a family token, for example `--ds-font-brand`, with the font and then the system stack as fallback.
2. Point the role you want to change at it (for example, the page title) in this file.
3. Load the font file from the project's own files. Never from another site.
4. Check the contrast and the line length again.
5. Add a `CHANGES.md` entry.

### Cool Terminal (`terminal`, CRSP300, CRSP302)

Owner-approved concept of 2026-11-25 (btop look). A seventh theme that is chosen with the setting **Look** > _Cool Terminal_ or _Cool Terminal (dotted graphs)_ (Settings, Appearance), not from the six colour themes, so the colour-theme choice keeps its previews (UX-22). It has a dark and a light form (CRSP371), like the six colour themes: the Mode setting applies to it and System follows the device.

- **Look:** 1 px borders, `--ds-radius-1` to `-3` are 0, no shadow (`--ds-shadow-2` and `-3` are `none`), no glow (`--ds-glow-focus` is a 1 px ring, `--ds-scanline-focus` is `none`). The font is JetBrains Mono for the console and Inter for prose (`--ds-font-prose`); neither is downloaded, a device without them uses its own monospace or sans.
- **Panel title:** plain text in `--ds-color-text` over the border, no cut-in marks, no coloured letter. A machine name is bold and coloured (component 78).
- **Selected row:** the `--ds-color-selection` tint with a 2 px `--ds-color-primary` inset on its left edge, instead of the reverse-video fill of the other themes.
- **New tokens, in every theme:** `--ds-color-accent` (an ephemeral or new thing; the note colour in the six themes) and `--ds-color-warm` (a warm hint; the needs-you colour in the six themes).
- **Graphs (CRSP302, CRSP358, CRSP398):** the two graph styles (in every theme, not only Terminal) differ only in how graphs are drawn. `data-graphs` on the page root is absent for _Blocks_ (blocks: `■` segments, `▁▂▃▄▅▆▇█` sparks) and `dotted` for _Dots_ (round dot segments, braille sparks `⢀⣀⣄⣤⣦⣶⣷⣿`). It is a presentation choice only and changes no colour (UX-55); the dots take the theme's own chart colours. The segment gap is the token `--ds-seg-gap` (`2px`, every theme).
- **Palettes:** `data-pal=green` (default, no attribute), `amber`, `ice` on the page root, picked with the cards **Terminal Green**, **Terminal Amber** and **Terminal Ice** of the one Theme choice (CRSP358). A theme preview of a Terminal card carries `data-pal` itself, so the palette rules also match `.ds-theme-preview[data-theme-name=terminal][data-pal]`. A palette is a set of token values and nothing else (UX-55). Each palette has a dark and a light value set; light is paper-like in the hue of the palette (green, amber or ice), with the same flat look, and the segment blocks, dotted charts, divider and empty segments keep their tokens, so they stay clear.
- **Contrast:** the concept's `--dim` is the border (3:1). The muted text is `--dim` lightened to 4.5:1 on the page, the surface and the selection fill, so UX-17 holds in all three palettes.

| Token (without `--ds-color-`) | green | amber | ice |
| --- | --- | --- | --- |
| `page` | `#0b0e0d` | `#0e0b06` | `#070b10` |
| `surface` | `#0f1413` | `#140f08` | `#0b1219` |
| `text` | `#cfd8d3` | `#e8d9b8` | `#c9d6e2` |
| `text-muted`, `text-inactive` | `#8b9892` | `#9f8c67` | `#7f92a3` |
| `border` | `#6b7a73` | `#8a7650` | `#62778a` |
| `primary`, `focus`, `done` | `#4fd18b` | `#e8b44a` | `#5fd0c4` |
| `needs-you` | `#d9c04a` | `#f0d060` | `#e0c868` |
| `problem` | `#e0605a` | `#e0705a` | `#e86a7a` |
| `note` | `#4fc3d9` | `#d9a24f` | `#5aa9f0` |
| `accent` | `#b48ae0` | `#c8907a` | `#a98ae8` |
| `warm` | `#e8944a` | `#e8944a` | `#f0a060` |
| `selection` | `#17332a` | `#33260f` | `#112a3d` |

Light forms (CRSP371):

| Token (without `--ds-color-`) | green light | amber light | ice light |
| --- | --- | --- | --- |
| `page` | `#e9efe5` | `#f2eadb` | `#e7edf3` |
| `surface` | `#f4f8f1` | `#faf5e8` | `#f2f6fa` |
| `text` | `#14221a` | `#2b200c` | `#0e1e2c` |
| `text-muted`, `text-inactive` | `#3d5646` | `#5a4620` | `#394f63` |
| `border` | `#5a7263` | `#7d6535` | `#587086` |
| `primary`, `focus`, `done` | `#1b6a3d` | `#865400` | `#08666f` |
| `needs-you` | `#785a00` | `#6a5400` | `#675700` |
| `problem` | `#a52f2a` | `#a5352a` | `#a3253d` |
| `note` | `#0d6277` | `#7a5516` | `#1b5ca6` |
| `accent` | `#74429f` | `#8a4a3a` | `#5a3aaa` |
| `warm` | `#9c4f10` | `#9c4f10` | `#9a4710` |
| `selection` | `#cde4d2` | `#ebd8a6` | `#c9dcec` |

Every text pair is 4.5:1 and the border 3:1 on the page and the surface in light too (UX-17).

The values live in `scripts/design/themes.data.ts` (`TERMINAL`, `TERMINAL_LIGHT`); `scripts/design/themes.test.ts` proves the CSS and the contrast.

### Terminal btop, Dracula and Mocha (CRSP397)

Owner decision of 28 Nov 2026: three more palettes of the Cool Terminal theme, picked with the cards **Terminal btop**, **Terminal Dracula** and **Terminal Mocha** (`data-pal=btop`, `dracula`, `mocha`). The Mocha palette is Catppuccin Mocha; it is named Mocha because a colour theme called Catppuccin exists.

- **Dark:** the page is pure black `#000000` in all three. The surface is `#0a0a0a`, a hair above black, so a pane still reads as a pane next to its outline. Every pair is checked against black.
- **Light:** each palette has its own light form with a tinted page and a lighter surface (not borrowed from another palette): btop a soft grey-green, Dracula a lavender, Mocha a blue-grey. Contrast rules as above (UX-17).
- **Graphs:** Blocks is the default, as in every theme.
- **Look tokens (generated, `--ds-look-*`):** the extra colours the three palettes draw on top of the colour tokens: `--ds-look-box-1` to `-4` (the outline of a pane, cycling over four panes), `--ds-look-grad-start`, `-grad-mid`, `-grad-end` (the meter gradient, green to yellow to red), `--ds-look-grad-end-text` (the red end as text), `--ds-look-hi` (the selected row's edge, a key in a key hint, the number in a pane title), `--ds-look-title` (titles, the brightest text), `--ds-look-low` (a lowlit zero, UX-96) and `--ds-look-money`. Text colours of the look are 4.5:1 on the page and the surface; the outlines and the gradient 3:1; `low` is the one 3:1 exception for text (a zero that says only nothing).

| Token | btop | Dracula | Mocha |
| --- | --- | --- | --- |
| `page` | `#000000` | `#000000` | `#000000` |
| `surface` | `#0a0a0a` | `#0a0a0a` | `#0a0a0a` |
| `text` | `#cccccc` | `#f8f8f2` | `#cdd6f4` |
| `text-muted`, `text-inactive` | `#b0b0b0` | `#b4bce0` | `#a6adc8` |
| `border` | `#707070` | `#6c7cb0` | `#6c7086` |
| `primary`, `focus`, `done` | `#77ca9b` | `#50fa7b` | `#a6e3a1` |
| `needs-you` | `#dca032` | `#f1fa8c` | `#f9e2af` |
| `problem` | `#e0605a` | `#ff5555` | `#f38ba8` |
| `note` | `#5fb8e8` | `#8be9fd` | `#89b4fa` |
| `accent` | `#dcafde` | `#bd93f9` | `#cba6f7` |
| `warm` | `#ffb814` | `#ffb86c` | `#fab387` |
| `selection` | `#6a2f2f` | `#44475a` | `#313244` |
| `look-hi` | `#ee5c5c` | `#ff79c6` | `#f38ba8` |
| `look-title` | `#eeeeee` | `#f8f8f2` | `#cdd6f4` |
| `look-low` | `#6b6b6b` | `#6d7db3` | `#6c7086` |
| `look-money` | `#b5e685` | `#f1fa8c` | `#d8e8a0` |

Light forms:

| Token | btop light | Dracula light | Mocha light |
| --- | --- | --- | --- |
| `page` | `#e6eae7` | `#ebe8f5` | `#e4e8f0` |
| `surface` | `#f4f6f4` | `#f6f4fc` | `#f3f5f9` |
| `text` | `#1a1a1a` | `#1c1930` | `#2f3249` |
| `text-muted`, `text-inactive` | `#444444` | `#423c6a` | `#4f5270` |
| `border` | `#666666` | `#625b9c` | `#70748a` |
| `primary`, `focus`, `done` | `#1d6b44` | `#17702f` | `#276b1a` |
| `needs-you` | `#7a5400` | `#6b5a00` | `#8a5a00` |
| `problem` | `#a8302a` | `#b01e3c` | `#c0203f` |
| `note` | `#14618f` | `#0a6a85` | `#1a52c4` |
| `accent` | `#7d3f85` | `#6b3fb0` | `#6f2fc4` |
| `warm` | `#8f5200` | `#a24a10` | `#a8450a` |
| `selection` | `#cdd8d1` | `#d6cff0` | `#c9cfdd` |
| `look-hi` | `#a8302a` | `#b0307f` | `#c0203f` |
| `look-title` | `#000000` | `#100d24` | `#1c1e33` |
| `look-low` | `#6e6e6e` | `#7770a8` | `#80849a` |
| `look-money` | `#4d6b00` | `#5f5a00` | `#566f00` |

The outline and gradient look tokens of each palette (`--ds-look-box-1` to `-4`, `-grad-start`, `-grad-mid`, `-grad-end`, `-grad-end-text`) are in `scripts/design/themes.data.ts` (`look`); `scripts/design/themes.test.ts` proves the CSS and the contrast of every pair, light and dark.

## Theme keys and layouts (LOOK84, proposed)

> **Proposal (LOOK84), owner decisions D148 to D162 applied (LOOK86).** Not built. The model is in ux-rules.md "Layout, theme and mode". Review code: `LOOK76-console-concepts`, head `0b81634b`.

**A theme is data.** In the review app a theme is a `ThemeSet {dark, light}` of 20 keys (`apps/console-concepts/src/themes.ts:4-70` on `LOOK76-console-concepts`, head `0b81634b`); the twelve console themes were copied by hand from `packages/ui/src/themes.ts` and `tokens.css` (LOOK78). The console today keeps theme values as generated CSS only (`packages/ui/src/themes.ts:3-6` holds id and name; `scripts/design/gen-themes.ts` writes `tokens.css`). Proposal: the `ThemeSet` data becomes the source in `packages/ui`, the generator writes the CSS from it (so the first paint needs no script), and the swatches of Settings, Look are drawn from the same data. One source, no hand copy.

### Theme keys

The 20 keys a theme gives for dark and for light, and the console token each one fills (the review's bridge `dsCssVars`, `apps/console-concepts/src/themes.ts:694-729`):

| Theme key | Meaning | Fills |
|---|---|---|
| `bg-0` | page background | `--ds-color-page` |
| `bg-1` | surface (pane, card) | `--ds-color-surface` |
| `bg-2` | raised or selected surface | `--ds-color-selection` |
| `text` | body text | `--ds-color-text` |
| `text-2` | muted text | `--ds-color-text-muted` |
| `text-3` | inactive text | `--ds-color-text-inactive` |
| `border` | control border, strong line | `--ds-color-border` |
| `divider` | quiet line | `--ds-color-divider` |
| `accent` | primary action, link, current place | `--ds-color-primary` |
| `on-accent` | text on an accent fill | `--ds-color-on-primary` (and, until the theme gives the key below, every `--ds-color-on-<state>`) |
| `on-ok`, `on-waiting`, `on-problem`, `on-note` | text on a solid state fill (new, D156) | `--ds-color-on-done`, `-on-needs-you`, `-on-problem`, `-on-note` |
| `ok`, `ok-bg` | done, healthy; its fill | `--ds-color-done`, `-done-bg`, `-done-tint` |
| `waiting`, `waiting-bg` | waiting, needs you; its fill | `--ds-color-needs-you`, `-needs-you-bg`, `-needs-you-tint`, `--ds-color-warm` |
| `problem`, `problem-bg` | failed; its fill | `--ds-color-problem`, `-problem-bg`, `-problem-tint` |
| `note`, `note-bg` | a note; its fill | `--ds-color-note`, `-note-bg`, `-note-tint` |
| `info` | information, a second accent | `--ds-color-accent` |
| `focus` | focus ring | `--ds-color-focus` (and `--ds-glow-focus` in dark) |

**Token additions proposed:**

- **Text-on-state keys (owner decision D156).** Four new theme keys, given for dark and for light in every theme, the layout defaults included. The review maps every `--ds-color-on-<state>` to `on-accent` (`themes.ts:694-729`), so a state fill can fail 4.5:1 where the accent passes. A theme may leave a key out only when `on-accent` passes 4.5:1 on that fill; the generator then copies `on-accent`, and the contrast guard checks every pair as drawn (UX-104).

| New theme key | Fills | Text on | The states and parts that need it |
|---|---|---|---|
| `on-ok` | `--ds-color-on-done` | the solid `ok` fill | Done and Healthy badges in their filled form (17), the chosen slot of a Done step in the step board (97), a filled Slot row cell when it carries a word (103), the success toast (18) |
| `on-waiting` | `--ds-color-on-needs-you` | the solid `waiting` fill | Needs you and Waiting badges filled (17), the Needs-you strip and count chip (100), Mission's annunciator, a waiting lane head in the step board (97), the warm tone of a stat tile when filled (58) |
| `on-problem` | `--ds-color-on-problem` | the solid `problem` fill | Failed badge filled (17), the problem message bar (18), a danger button such as Stop or Remove when drawn filled (7), a failed wizard step (4) |
| `on-note` | `--ds-color-on-note` | the solid `note` fill | Note and Info badges filled (17), the note message bar (18), the live mark when a layout fills it (99) |

  The tint forms (`--ds-color-on-<state>-tint`) keep the state colour itself as text, as today. The chosen Text size button (105) and the current Layout card (94) use the primary fill with `on-accent`.
- No new `--ds-color-*` token. A layout derives what it needs (tints, glows, ANSI shades, gradient stops) inside its own CSS from these tokens (UX-103).
- **Shape belongs to the layout, not the theme.** `--ds-radius-1..3`, `--ds-shadow-*`, `--ds-glow-focus` strength, `--ds-scanline-focus` and the Terminal-only `--ds-look-*` (box colours, gradient) move from the theme blocks into the layout that uses them (the Terminal layout, slug `current`). The review themes carry none of them (`apps/console-concepts/src/themes.ts`) and every layout sets its own shapes.
- **Attributes on the page root:** `data-layout="<slug>"` (new), `data-theme-id="<theme id>"` (new; replaces the pair `data-theme-name` and `data-pal`, which stays readable for one release), `data-theme` (dark or light, resolved; today absent for system), `data-mode` (new: system, dark or light, the choice), `data-text-size` and `data-graphs` (unchanged).
- **A layout's default theme** is listed with the id `<slug>-default` and the name "{layout} (Default)" (content.md Layout words). Its values live in the layout's `theme.ts` and pass the same contrast guard. Every layout has its own: Radar, which uses Terminal Dracula in the review, gets a named default theme of its own that keeps its current look (`radar-default`; D151). Terminal's default stays Terminal Dracula, dark (CRSP430), and Terminal is the default layout (D150).
- **Stored choices (D153 to D155):** one preference record `{layout, theme, mode, graphs, textSize}` per user on the server: `GET` and `PUT /api/v1/me/preferences` (today they carry the mode only, `apps/controller/internal/api/handlers_auth.go:696-720`), stored in the `user_preferences` table (today `github_user_id, theme`, `apps/controller/internal/store/queries/auth.sql:50`), which gains the columns `layout`, `theme_id`, `text_size` and `graphs` by a new migration. The browser mirrors the record in one localStorage key for the first paint; signed out or with no record it falls back to the defaults (Terminal, its default theme, System, 100 %, Blocks). The six `crsp.theme-*` keys and `crsp.text-size` are read once, sent to the server and removed.
- **Text size steps:** `TEXT_SIZE_STEPS` becomes `[70, 80, 90, 100, 110, 120, 130]` (component 105; today 80 to 130, `packages/ui/src/themes.ts:31`); `--ds-type-scale` times 0.7 is the smallest step.
- **Fonts:** a layout may name its font family (Pixel loads JetBrains Mono and adds a bitmap face) through `--ds-font-body` and `--ds-font-mono` under its root class; the review's `--t-mono` is not a theme key.
- **The layout contract (CRSP467):** a layout is registered in `packages/ui/src/layouts/registry.ts` as `{slug, rootClass, theme, Frame, Preview}`. The 16 slugs live in that one list (the server's list is compared with it by a test). `rootClass` is the class on the page root that scopes the layout's CSS; Terminal's is `layout-terminal`. The layout's CSS lives only under `packages/ui/src/layouts/`, and no other stylesheet may name a layout root class or `data-layout` (the no-app-CSS scan checks it). The app frame mounts the chosen layout's `Frame`. A record that names an unknown or missing layout shows Terminal, the default (D150). A missing field of a record takes its default: layout `current`, the layout's default theme, mode `system`, text size 100, graphs `blocks`.

## Add a named theme

1. Choose a name, for example `high-contrast`.
2. Give every colour token a value under `[data-theme=high-contrast]`. A theme never leaves a token out.
3. Check WCAG 2.2 AA contrast for each pair (UX-17).
4. Add a way to pick the theme in the settings.
5. Add a `CHANGES.md` entry.

## 80s machine schemes and the CRT axis (LOOK359)

Owner decisions D516 to D519 and LOOK280, LOOK284 (10 Dec 2026), ported by LOOK359.

- **Three machine colour schemes**, colour only and dark only: `vt100-green` (P1 phosphor green on near-black), `ibm-amber` (P3 amber on black) and `micro-c64` (a light blue on blue, the Micro (C64) look). They are token blocks keyed on `data-theme-id` (`packages/ui/src/layouts/current/eighties.tokens.css`) and set no shape. Their selectors out-rank the light blocks, so a light mode or a light device never paints a machine light. All text is 4.5:1 or more on the page and the surface, and the text on every solid fill is 4.5:1 on that fill (tested). They join the one scheme list after the six Terminal palettes, 24 schemes in all. Terminal's own scheme, the one it paints when none is picked, is `micro-c64` (it was Terminal Dracula, D469).
- **The 80s Terminal shape (D518)**, on the Terminal layout only (`:root[data-layout='current']`, `packages/ui/src/layouts/current/eighties.css`): the bitmap face VT323 (SIL Open Font License 1.1, shipped with its licence next to it) with IBM Plex Mono as fallback, upper-case headings, pane titles, tabs, column heads and buttons, box-drawing frames (single line on a pane, double line on a section), reverse video for the chosen tab, row, chip and the primary hover, and a block cursor after the page title. Positions and gap tokens are not touched.
- **CRT, the third axis of a Theme** (Layout + Colour scheme + CRT): `data-crt` on the page root, `off`, `subtle` or `full`, saved with the look. Defaults: Terminal Full, Phosphor Full, every other layout Off. Picking a layout applies its default scheme and CRT; a scheme or CRT picked afterwards is kept. A look saved before it keeps its layout and scheme and reads its layout's default CRT. Off draws no overlay and no glow. Subtle and Full (`packages/ui/src/layouts/crt.css`, the one source of CRT effects on every layout): lit scanlines, a glass vignette, a bloom on text and bright fills, and in Full a rolling band, a flicker and a blinking cursor. The overlays take no clicks. Reduced motion stills the flicker, the band and the cursor. In the browser's full screen of a Pool view the layer is drawn inside the frame (`ds-view-frame__crt`). Phosphor has no scanlines, glass, band or glow of its own: its glow tokens are empty when CRT is Off. The strength of Full's text glow is the scheme's `--ds-crt-glow-near` (3 px, default 75%) and `--ds-crt-glow-far` (10 px, default 40%); `micro-c64` sets 25% and 8%, because a glow lifts the page colour behind light text on the mid-dark blue and every muted text must still be 4.5:1 (axe counts the glow as background). The pale text colours of the scheme are unchanged. A layout that marks the open top-menu item in reverse video sets `--ds-menu-reverse: 1` on the page root (UX-69, D656).
- The CRT colours are mixed from the scheme's own tokens and `black` or `white` with `color-mix`; no raw colour is written outside a token file. There is no CRT control in Look settings yet (LOOK361).
