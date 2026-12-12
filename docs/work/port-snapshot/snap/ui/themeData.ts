/**
 * The 12 console themes as data: six colour themes and six Terminal palettes (design system tokens.md, Colour
 * themes; CRSP465). The one source the token CSS is built from (`scripts/design/gen-themes.ts` writes it into
 * packages/ui/src/tokens.css; `themes.test.ts` fails when the two drift). A theme holds colours only; shape
 * (radius, shadow, glow, scanline, look) belongs to the layout (CRSP466).
 * Owner decisions LOOK D1 and D2 (2026-11-15). Keys: sel = selection, onprimary = on-primary.
 */
export interface Palette {
  readonly page: string;
  readonly surface: string;
  readonly text: string;
  readonly muted: string;
  /** Text of a row the console dims as inactive: grey, apart from the green or blue muted text (UX-70). */
  readonly inactive: string;
  readonly border: string;
  readonly primary: string;
  readonly onprimary: string;
  /** Text on a solid state fill (D156): `ok`/done, waiting/needs-you, problem, note. Each is 4.5:1 on its fill (UX-104). */
  readonly onok: string;
  readonly onwaiting: string;
  readonly onproblem: string;
  readonly onnote: string;
  readonly done: string;
  readonly note: string;
  /** A job or run that is running (LOOK303, D531): its own colour where the palette has distinct hues, else the accent colour. */
  readonly running: string;
  /** A single-colour look (LOOK303, D531): running keeps the accent colour and is told by an animated stripe, not a second colour. */
  readonly stripe?: boolean;
  readonly needs: string;
  readonly problem: string;
  readonly sel: string;
  /** Magenta of the concept: an ephemeral or new thing. Defaults to the note colour. */
  readonly accent?: string;
  /** Orange of the concept: a warm hint. Defaults to the needs-you colour. */
  readonly warm?: string;
  /** The extra colours of the btop, Dracula and Mocha palettes (CRSP397): pane outlines, the meter gradient and a few accents. */
  readonly look?: Look;
}

/** The look tokens of a palette, written as `--ds-look-*` (tokens.md, Terminal btop, Dracula and Mocha). */
export interface Look {
  /** The outline colour of a pane, cycling over four panes. */
  readonly box: readonly [string, string, string, string];
  /** The meter gradient: start, middle, end; `endText` is the end as text (defaults to `end`). */
  readonly grad: readonly [string, string, string];
  readonly endText?: string;
  /** The highlight: the selected row's edge, the key in a key hint, the number in a pane title. */
  readonly hi: string;
  /** Titles and headings, the brightest text. */
  readonly title: string;
  /** A zero or an empty value, lowlit (it carries nothing but "nothing"; 3:1, UX-17 exception). */
  readonly low: string;
  /** The money value. */
  readonly money: string;
}

export interface ThemeData {
  readonly id: string;
  readonly name: string;
  /** The radius of inputs and badges (--ds-radius-1); buttons and cards use radius 2, dialogs radius 3. */
  readonly radius: readonly [string, string, string];
  readonly dark: Palette;
  readonly light: Palette;
  /** A flat theme: no glow, no scanline, no shadow, a 1 px ring for focus (the terminal theme). */
  readonly flat?: boolean;
}

const sharp = ['0', '0', '0'] as const;

function terminal(p: {
  bg: string;
  panel: string;
  fg: string;
  dim: string;
  muted: string;
  g: string;
  y: string;
  r: string;
  c: string;
  m: string;
  o: string;
  sel: string;
  /** A single-colour palette: running is the accent colour with an animated stripe (LOOK303). */
  mono?: boolean;
  /** Text on the solid done, needs-you, problem and note fills. */
  on: readonly [string, string, string, string];
  look?: Look;
}): Palette {
  return {
    ...(p.look ? { look: p.look } : {}),
    page: p.bg,
    surface: p.panel,
    text: p.fg,
    muted: p.muted,
    inactive: p.muted,
    border: p.dim,
    primary: p.g,
    onprimary: p.bg,
    onok: p.on[0],
    onwaiting: p.on[1],
    onproblem: p.on[2],
    onnote: p.on[3],
    done: p.g,
    note: p.c,
    running: p.mono ? p.g : p.c,
    ...(p.mono ? { stripe: true } : {}),
    needs: p.y,
    problem: p.r,
    sel: p.sel,
    accent: p.m,
    warm: p.o,
  };
}

/** The three palettes of the concept page (tokens --bg --panel --fg --dim --g --y --r --c --m --o --sel). */
export const TERMINAL: Record<TerminalPalette, Palette> = {
  green: terminal({
    mono: true,
    bg: '#0b0e0d',
    panel: '#0f1413',
    fg: '#cfd8d3',
    dim: '#6b7a73',
    muted: '#8b9892',
    g: '#4fd18b',
    y: '#d9c04a',
    r: '#e0605a',
    c: '#4fc3d9',
    m: '#b48ae0',
    o: '#e8944a',
    sel: '#17332a',
    on: ['#0b0e0d', '#0b0e0d', '#0b0e0d', '#0b0e0d'],
  }),
  amber: terminal({
    mono: true,
    bg: '#0e0b06',
    panel: '#140f08',
    fg: '#e8d9b8',
    dim: '#8a7650',
    muted: '#9f8c67',
    g: '#e8b44a',
    y: '#f0d060',
    r: '#e0705a',
    c: '#d9a24f',
    m: '#c8907a',
    o: '#e8944a',
    sel: '#33260f',
    on: ['#0e0b06', '#0e0b06', '#0e0b06', '#0e0b06'],
  }),
  ice: terminal({
    mono: true,
    bg: '#070b10',
    panel: '#0b1219',
    fg: '#c9d6e2',
    dim: '#62778a',
    muted: '#7f92a3',
    g: '#5fd0c4',
    y: '#e0c868',
    r: '#e86a7a',
    c: '#5aa9f0',
    m: '#a98ae8',
    o: '#f0a060',
    sel: '#112a3d',
    on: ['#070b10', '#070b10', '#070b10', '#070b10'],
  }),
  // CRSP397: btop's own Default theme as abtop draws it, on a pure black page (owner, 28 Nov). Panels sit a hair above black.
  btop: terminal({
    mono: true,
    bg: '#000000',
    panel: '#0a0a0a',
    fg: '#cccccc',
    dim: '#707070',
    muted: '#b0b0b0',
    g: '#77ca9b',
    y: '#dca032',
    r: '#e0605a',
    c: '#5fb8e8',
    m: '#dcafde',
    o: '#ffb814',
    sel: '#6a2f2f',
    on: ['#000000', '#000000', '#000000', '#000000'],
    look: {
      box: ['#56c28a', '#d0c25a', '#8f86e6', '#e8707a'],
      grad: ['#77ca9b', '#cbc06c', '#dc4c4c'],
      endText: '#ee5c5c',
      hi: '#ee5c5c',
      title: '#eeeeee',
      low: '#6b6b6b',
      money: '#b5e685',
    },
  }),
  // Dracula as abtop has it, on pure black.
  dracula: terminal({
    bg: '#000000',
    panel: '#0a0a0a',
    fg: '#f8f8f2',
    dim: '#6c7cb0',
    muted: '#b4bce0',
    g: '#50fa7b',
    y: '#f1fa8c',
    r: '#ff5555',
    c: '#8be9fd',
    m: '#bd93f9',
    o: '#ffb86c',
    sel: '#44475a',
    on: ['#000000', '#000000', '#000000', '#000000'],
    look: {
      box: ['#8be9fd', '#bd93f9', '#ff79c6', '#ff5555'],
      grad: ['#50fa7b', '#f1fa8c', '#ff5555'],
      endText: '#ff6e6e',
      hi: '#ff79c6',
      title: '#f8f8f2',
      low: '#6d7db3',
      money: '#f1fa8c',
    },
  }),
  // Catppuccin Mocha as abtop has it, on pure black (shown as Terminal Mocha: a colour theme named Catppuccin exists).
  mocha: terminal({
    bg: '#000000',
    panel: '#0a0a0a',
    fg: '#cdd6f4',
    dim: '#6c7086',
    muted: '#a6adc8',
    g: '#a6e3a1',
    y: '#f9e2af',
    r: '#f38ba8',
    c: '#89b4fa',
    m: '#cba6f7',
    o: '#fab387',
    sel: '#313244',
    on: ['#000000', '#000000', '#000000', '#000000'],
    look: {
      box: ['#89b4fa', '#cba6f7', '#f5c2e7', '#f38ba8'],
      grad: ['#a6e3a1', '#f9e2af', '#f38ba8'],
      hi: '#f38ba8',
      title: '#cdd6f4',
      low: '#6c7086',
      money: '#d8e8a0',
    },
  }),
};

/**
 * The light form of each terminal palette (CRSP371): paper-like page and panel in the hue of the palette, the same
 * flat look. Every text pair meets 4.5:1 and the border 3:1 on the page and the panel (UX-17); the divider and the
 * empty segments are the panel mixed 30% toward the border, as in every theme.
 */
export const TERMINAL_LIGHT: Record<TerminalPalette, Palette> = {
  green: terminal({
    mono: true,
    bg: '#e9efe5',
    panel: '#f4f8f1',
    fg: '#14221a',
    dim: '#5a7263',
    muted: '#3d5646',
    g: '#1b6a3d',
    y: '#785a00',
    r: '#a52f2a',
    c: '#0d6277',
    m: '#74429f',
    o: '#9c4f10',
    sel: '#cde4d2',
    on: ['#e9efe5', '#e9efe5', '#e9efe5', '#e9efe5'],
  }),
  amber: terminal({
    mono: true,
    bg: '#f2eadb',
    panel: '#faf5e8',
    fg: '#2b200c',
    dim: '#7d6535',
    muted: '#5a4620',
    g: '#865400',
    y: '#6a5400',
    r: '#a5352a',
    c: '#7a5516',
    m: '#8a4a3a',
    o: '#9c4f10',
    sel: '#ebd8a6',
    on: ['#f2eadb', '#f2eadb', '#f2eadb', '#f2eadb'],
  }),
  ice: terminal({
    mono: true,
    bg: '#e7edf3',
    panel: '#f2f6fa',
    fg: '#0e1e2c',
    dim: '#587086',
    muted: '#394f63',
    g: '#08666f',
    y: '#675700',
    r: '#a3253d',
    c: '#1b5ca6',
    m: '#5a3aaa',
    o: '#9a4710',
    sel: '#c9dcec',
    on: ['#e7edf3', '#e7edf3', '#e7edf3', '#e7edf3'],
  }),
  // CRSP397: a real light form of each new palette, a tinted page and a lighter panel (owner, 28 Nov).
  btop: terminal({
    mono: true,
    bg: '#e6eae7',
    panel: '#f4f6f4',
    fg: '#1a1a1a',
    dim: '#666666',
    muted: '#444444',
    g: '#1d6b44',
    y: '#7a5400',
    r: '#a8302a',
    c: '#14618f',
    m: '#7d3f85',
    o: '#8f5200',
    sel: '#cdd8d1',
    on: ['#e6eae7', '#e6eae7', '#e6eae7', '#e6eae7'],
    look: {
      box: ['#2f7d57', '#857516', '#5b53b8', '#b5424a'],
      grad: ['#1d6b44', '#7a5400', '#a8302a'],
      hi: '#a8302a',
      title: '#000000',
      low: '#6e6e6e',
      money: '#4d6b00',
    },
  }),
  dracula: terminal({
    bg: '#ebe8f5',
    panel: '#f6f4fc',
    fg: '#1c1930',
    dim: '#625b9c',
    muted: '#423c6a',
    g: '#17702f',
    y: '#6b5a00',
    r: '#b01e3c',
    c: '#0a6a85',
    m: '#6b3fb0',
    o: '#a24a10',
    sel: '#d6cff0',
    on: ['#ebe8f5', '#ebe8f5', '#ebe8f5', '#ebe8f5'],
    look: {
      box: ['#0a6a85', '#6b3fb0', '#b0307f', '#b01e3c'],
      grad: ['#17702f', '#6b5a00', '#b01e3c'],
      hi: '#b0307f',
      title: '#100d24',
      low: '#7770a8',
      money: '#5f5a00',
    },
  }),
  mocha: terminal({
    bg: '#e4e8f0',
    panel: '#f3f5f9',
    fg: '#2f3249',
    dim: '#70748a',
    muted: '#4f5270',
    g: '#276b1a',
    y: '#8a5a00',
    r: '#c0203f',
    c: '#1a52c4',
    m: '#6f2fc4',
    o: '#a8450a',
    sel: '#c9cfdd',
    on: ['#e4e8f0', '#e4e8f0', '#e4e8f0', '#e4e8f0'],
    look: {
      box: ['#1a52c4', '#6f2fc4', '#b4488e', '#c0203f'],
      grad: ['#276b1a', '#8a5a00', '#c0203f'],
      hi: '#c0203f',
      title: '#1c1e33',
      low: '#80849a',
      money: '#566f00',
    },
  }),
};

export const THEME_DATA: readonly ThemeData[] = [
  {
    id: 'phosphor',
    name: 'Phosphor',
    radius: sharp,
    dark: {
      page: '#040a05',
      surface: '#08130a',
      text: '#b9f7b4',
      muted: '#78b874',
      inactive: '#8a948a',
      border: '#4a8a47',
      primary: '#4dff88',
      onprimary: '#021207',
      onok: '#021207',
      onwaiting: '#021207',
      onproblem: '#021207',
      onnote: '#021207',
      done: '#6dff8f',
      note: '#7fe7ff',
      running: '#4dff88',
      stripe: true,
      needs: '#ffc94d',
      problem: '#ff7466',
      sel: '#123d1a',
    },
    light: {
      page: '#eef5ea',
      surface: '#f9fcf7',
      text: '#0e2a12',
      muted: '#3f5e41',
      inactive: '#5c635c',
      border: '#5f7d61',
      primary: '#0f6b2c',
      onprimary: '#ffffff',
      onok: '#ffffff',
      onwaiting: '#ffffff',
      onproblem: '#ffffff',
      onnote: '#ffffff',
      done: '#0f6b2c',
      note: '#005f73',
      running: '#0f6b2c',
      stripe: true,
      needs: '#8a5200',
      problem: '#b3261e',
      sel: '#d4ead2',
    },
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    radius: sharp,
    dark: {
      page: '#16161e',
      surface: '#1a1b26',
      text: '#c0caf5',
      muted: '#9aa5ce',
      inactive: '#8a948a',
      border: '#6b74a3',
      primary: '#7aa2f7',
      onprimary: '#11121a',
      onok: '#11121a',
      onwaiting: '#11121a',
      onproblem: '#11121a',
      onnote: '#11121a',
      done: '#9ece6a',
      note: '#7dcfff',
      running: '#7dcfff',
      needs: '#e0af68',
      problem: '#ff8aa0',
      sel: '#292e48',
    },
    light: {
      page: '#e1e2e7',
      surface: '#f4f5f8',
      text: '#343b58',
      muted: '#4f5574',
      inactive: '#5c635c',
      border: '#6b7194',
      primary: '#2350b5',
      onprimary: '#ffffff',
      onok: '#ffffff',
      onwaiting: '#ffffff',
      onproblem: '#ffffff',
      onnote: '#ffffff',
      done: '#3a6a17',
      note: '#0f6587',
      running: '#0f6587',
      needs: '#865500',
      problem: '#b4214a',
      sel: '#d5d9ea',
    },
  },
  {
    id: 'catppuccin',
    name: 'Catppuccin',
    radius: ['8px', '8px', '8px'],
    dark: {
      page: '#181825',
      surface: '#1e1e2e',
      text: '#cdd6f4',
      muted: '#a6adc8',
      inactive: '#8a948a',
      border: '#7f849c',
      primary: '#cba6f7',
      onprimary: '#1e1e2e',
      onok: '#1e1e2e',
      onwaiting: '#1e1e2e',
      onproblem: '#1e1e2e',
      onnote: '#1e1e2e',
      done: '#a6e3a1',
      note: '#89dceb',
      running: '#89b4fa',
      needs: '#f9e2af',
      problem: '#f38ba8',
      sel: '#313244',
    },
    light: {
      page: '#e6e9ef',
      surface: '#eff1f5',
      text: '#4c4f69',
      muted: '#5c5f77',
      inactive: '#5c635c',
      border: '#7c7f93',
      primary: '#7a2ee0',
      onprimary: '#ffffff',
      onok: '#ffffff',
      onwaiting: '#ffffff',
      onproblem: '#ffffff',
      onnote: '#ffffff',
      done: '#2f6d1a',
      note: '#0b6680',
      running: '#1a55d6',
      needs: '#835300',
      problem: '#b5163a',
      sel: '#dce0e8',
    },
  },
  {
    id: 'gruvbox',
    name: 'Gruvbox',
    radius: sharp,
    dark: {
      page: '#1d2021',
      surface: '#282828',
      text: '#ebdbb2',
      muted: '#bdae93',
      inactive: '#8a948a',
      border: '#7c6f64',
      primary: '#fabd2f',
      onprimary: '#1d2021',
      onok: '#1d2021',
      onwaiting: '#1d2021',
      onproblem: '#1d2021',
      onnote: '#1d2021',
      done: '#b8bb26',
      note: '#8ec0a8',
      running: '#7ab0e0',
      needs: '#fe8019',
      problem: '#ff6b5a',
      sel: '#32302f',
    },
    light: {
      page: '#f2e5bc',
      surface: '#fbf1c7',
      text: '#3c3836',
      muted: '#5a514a',
      inactive: '#5c635c',
      border: '#7c6f64',
      primary: '#076678',
      onprimary: '#ffffff',
      onok: '#ffffff',
      onwaiting: '#ffffff',
      onproblem: '#ffffff',
      onnote: '#ffffff',
      done: '#5d5a0a',
      note: '#076678',
      running: '#076678',
      needs: '#8f3e02',
      problem: '#9d0006',
      sel: '#ebdbb2',
    },
  },
  {
    id: 'solarized',
    name: 'Solarized',
    radius: sharp,
    dark: {
      page: '#002b36',
      surface: '#073642',
      text: '#d2dbd9',
      muted: '#a5b4b5',
      inactive: '#9aa29a',
      border: '#7a9497',
      primary: '#6cbcf5',
      onprimary: '#002b36',
      onok: '#002b36',
      onwaiting: '#002b36',
      onproblem: '#002b36',
      onnote: '#002b36',
      done: '#a5c23a',
      note: '#4fcfc4',
      running: '#6cbcf5',
      needs: '#e0b13a',
      problem: '#ff9a95',
      sel: '#0a3f4c',
    },
    light: {
      page: '#fdf6e3',
      surface: '#fffbf0',
      text: '#073642',
      muted: '#4c6168',
      inactive: '#5c635c',
      border: '#6d7f83',
      primary: '#1a5f96',
      onprimary: '#ffffff',
      onok: '#ffffff',
      onwaiting: '#ffffff',
      onproblem: '#ffffff',
      onnote: '#ffffff',
      done: '#4f6000',
      note: '#1d6e68',
      running: '#1a5f96',
      needs: '#7d5300',
      problem: '#b0201d',
      sel: '#eee8d5',
    },
  },
  {
    id: 'nord',
    name: 'Nord',
    radius: ['6px', '6px', '6px'],
    dark: {
      page: '#20242c',
      surface: '#2e3440',
      text: '#eceff4',
      muted: '#b4bccb',
      inactive: '#9aa29a',
      border: '#76829b',
      primary: '#88c0d0',
      onprimary: '#1b2029',
      onok: '#1b2029',
      onwaiting: '#1b2029',
      onproblem: '#1b2029',
      onnote: '#1b2029',
      done: '#a3be8c',
      note: '#93b4d6',
      running: '#88c0d0',
      needs: '#ebcb8b',
      problem: '#ef9aa1',
      sel: '#363c4a',
    },
    light: {
      page: '#e5e9f0',
      surface: '#f6f8fb',
      text: '#2e3440',
      muted: '#4c566a',
      inactive: '#5c635c',
      border: '#6b768c',
      primary: '#2f6585',
      onprimary: '#ffffff',
      onok: '#ffffff',
      onwaiting: '#ffffff',
      onproblem: '#ffffff',
      onnote: '#ffffff',
      done: '#466a2c',
      note: '#3a5d88',
      running: '#2f6585',
      needs: '#805600',
      problem: '#a3343f',
      sel: '#dde3ec',
    },
  },
  {
    // The btop-style terminal theme (CRSP300; owner-approved concept 2026-11-25). It has a dark and, since CRSP371,
    // a light form, and the Mode setting applies to it. --dim of the concept is the border; the muted text is
    // --dim lightened to 4.5:1 on every surface (UX-17).
    id: 'terminal',
    name: 'Terminal',
    radius: sharp,
    flat: true,
    dark: TERMINAL.green,
    light: TERMINAL_LIGHT.green,
  },
];

/** The palettes of the terminal theme, picked with `data-pal` (green is the default and has no attribute). */
export const TERMINAL_PALETTES = [
  'green',
  'amber',
  'ice',
  'btop',
  'dracula',
  'mocha',
] as const;
export type TerminalPalette = (typeof TERMINAL_PALETTES)[number];

export const DEFAULT_THEME = 'phosphor';

/** A theme as data: its id and name, and the 20 keys of its dark and light form plus the text-on-state keys. */
export type ThemeSet = ThemeData;
