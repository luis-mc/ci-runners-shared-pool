// The default theme of the Neon layout, "Neon (Default)" (id `neon-default`): violet-black surfaces, a pink accent, cyan
// for live things, green for done (design sheet `neon.md`, section 10: the palette of the review prototype, unchanged).
// Colours only; shape and light belong to `neon.css`. The four text-on-state keys are 4.5:1 on their solid fill (D156,
// UX-104); `neon.test.tsx` checks them. Raw colours may live in this file and `neon.tokens.css` only.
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

export const NEON_THEME_ID = 'neon-default';

export const neonTheme: ThemeSet = {
  dark: {
    'bg-0': '#0c0818',
    'bg-1': '#181031',
    'bg-2': '#2a1d52',
    text: '#f3efff',
    'text-2': '#b3a8d9',
    'text-3': '#9f93cc',
    border: '#8a7bc2',
    divider: '#3b2c6b',
    accent: '#ff5fb8',
    'on-accent': '#14091f',
    'on-ok': '#14091f',
    'on-waiting': '#14091f',
    'on-problem': '#14091f',
    'on-note': '#14091f',
    ok: '#5dffa3',
    'ok-bg': '#12302f',
    waiting: '#ffd866',
    'waiting-bg': '#352a2c',
    problem: '#ff7a8a',
    'problem-bg': '#3a1630',
    note: '#4fe3ff',
    'note-bg': '#112b45',
    info: '#b79bff',
    focus: '#4fe3ff',
  },
  light: {
    'bg-0': '#f7f3ff',
    'bg-1': '#ffffff',
    'bg-2': '#e9e0ff',
    text: '#1c1233',
    'text-2': '#5a4c86',
    'text-3': '#65579a',
    border: '#6f5fae',
    divider: '#d3c7f2',
    accent: '#b8006f',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#0a6f3e',
    'ok-bg': '#e0f1e8',
    waiting: '#8a5300',
    'waiting-bg': '#f6ecd8',
    problem: '#b3102c',
    'problem-bg': '#fae1e6',
    note: '#00657f',
    'note-bg': '#dcf0f5',
    info: '#5a2fc9',
    focus: '#00657f',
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
