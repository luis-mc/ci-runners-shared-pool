// The default theme of the Pixel layout, "Pixel (Default)" (id `pixel-default`): a warm cream ink on a deep moss night
// with one coral accent; light is the same family as ink on cream paper. Colours only; shape belongs to the layout
// (tokens.md, Theme keys and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104);
// `pixel.test.tsx` checks them. The values live in this file (the name the design system's raw-colour guard allows
// beside the token files); `pixel.tokens.css` carries the same colours and the test fails when they drift.
export interface ThemeKeys {
  readonly 'bg-0': string;
  readonly 'bg-1': string;
  readonly 'bg-2': string;
  readonly text: string;
  readonly 'text-2': string;
  readonly 'text-3': string;
  readonly border: string;
  readonly divider: string;
  readonly accent: string;
  readonly 'on-accent': string;
  readonly 'on-ok': string;
  readonly 'on-waiting': string;
  readonly 'on-problem': string;
  readonly 'on-note': string;
  readonly ok: string;
  readonly 'ok-bg': string;
  readonly waiting: string;
  readonly 'waiting-bg': string;
  readonly problem: string;
  readonly 'problem-bg': string;
  readonly note: string;
  readonly 'note-bg': string;
  readonly info: string;
  readonly focus: string;
}

export interface ThemeSet {
  readonly dark: ThemeKeys;
  readonly light: ThemeKeys;
}

export const PIXEL_THEME_ID = 'pixel-default';

export const pixelTheme: ThemeSet = {
  dark: {
    'bg-0': '#0f1a17',
    'bg-1': '#16251f',
    'bg-2': '#22392f',
    text: '#f2ead3',
    'text-2': '#b9c4ae',
    'text-3': '#98a594',
    border: '#6f8a78',
    divider: '#2a4237',
    accent: '#ff9966',
    'on-accent': '#1a0f08',
    'on-ok': '#0f1a17',
    'on-waiting': '#0f1a17',
    'on-problem': '#0f1a17',
    'on-note': '#0f1a17',
    ok: '#6fdc8c',
    'ok-bg': '#173524',
    waiting: '#ffd166',
    'waiting-bg': '#3a3115',
    problem: '#ff7b8e',
    'problem-bg': '#3d1c24',
    note: '#7cc6ff',
    'note-bg': '#152f42',
    info: '#c9a2ff',
    focus: '#ffd166',
  },
  light: {
    'bg-0': '#f4ecd8',
    'bg-1': '#fbf6e8',
    'bg-2': '#e6d9b8',
    text: '#23201c',
    'text-2': '#4d463b',
    'text-3': '#5f574a',
    border: '#6e6450',
    divider: '#d3c7a6',
    accent: '#a83a18',
    'on-accent': '#fff7e8',
    'on-ok': '#fff7e8',
    'on-waiting': '#fff7e8',
    'on-problem': '#fff7e8',
    'on-note': '#fff7e8',
    ok: '#1f6a35',
    'ok-bg': '#d9e6c6',
    waiting: '#7a5200',
    'waiting-bg': '#f0deab',
    problem: '#a81f36',
    'problem-bg': '#f2d5cc',
    note: '#1a5a8a',
    'note-bg': '#d5e3e0',
    info: '#63389f',
    focus: '#1a5a8a',
  },
};

/** The `--ds-color-*` declarations of one mode: the bridge of tokens.md, Theme keys. */
export function themeDeclarations(k: ThemeKeys): Record<string, string> {
  return {
    page: k['bg-0'],
    surface: k['bg-1'],
    selection: k['bg-2'],
    text: k.text,
    'text-muted': k['text-2'],
    'text-inactive': k['text-3'],
    border: k.border,
    divider: k.divider,
    primary: k.accent,
    'on-primary': k['on-accent'],
    focus: k.focus,
    accent: k.info,
    warm: k.waiting,
    done: k.ok,
    'done-bg': k['ok-bg'],
    'on-done': k['on-ok'],
    'done-tint': k['ok-bg'],
    'on-done-tint': k.ok,
    note: k.note,
    'note-bg': k['note-bg'],
    'on-note': k['on-note'],
    'note-tint': k['note-bg'],
    'on-note-tint': k.note,
    'needs-you': k.waiting,
    'needs-you-bg': k['waiting-bg'],
    'on-needs-you': k['on-waiting'],
    'needs-you-tint': k['waiting-bg'],
    'on-needs-you-tint': k.waiting,
    problem: k.problem,
    'problem-bg': k['problem-bg'],
    'on-problem': k['on-problem'],
    'problem-tint': k['problem-bg'],
    'on-problem-tint': k.problem,
  };
}
