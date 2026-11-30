// The default theme of the Greenhouse layout, "Greenhouse (Default)" (id `greenhouse-default`): moss-black at night,
// cream in the morning, terracotta as the one accent; `info` is the bloom colour. Colours only; shape belongs to the
// layout (tokens.md, Theme keys and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104);
// `greenhouse.test.tsx` checks them.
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

export const GREENHOUSE_THEME_ID = 'greenhouse-default';

export const greenhouseTheme: ThemeSet = {
  dark: {
    'bg-0': '#11140f',
    'bg-1': '#1a1f17',
    'bg-2': '#283022',
    text: '#eef1e4',
    'text-2': '#bcc4ab',
    'text-3': '#a0a88f',
    border: '#7d8a6c',
    divider: '#2f3729',
    accent: '#f29a72',
    'on-accent': '#2a1206',
    'on-ok': '#11140f',
    'on-waiting': '#11140f',
    'on-problem': '#11140f',
    'on-note': '#11140f',
    ok: '#86d98f',
    'ok-bg': '#17291a',
    waiting: '#f2cc60',
    'waiting-bg': '#2d2814',
    problem: '#ff8c82',
    'problem-bg': '#331b19',
    note: '#7cc9ea',
    'note-bg': '#15262f',
    info: '#d6a8f5',
    focus: '#f29a72',
  },
  light: {
    'bg-0': '#f3eee0',
    'bg-1': '#fffdf5',
    'bg-2': '#e7e0cb',
    text: '#20261a',
    'text-2': '#48503d',
    'text-3': '#565d49',
    border: '#6b7359',
    divider: '#d9d2bc',
    accent: '#9a3a18',
    'on-accent': '#fffdf5',
    'on-ok': '#fffdf5',
    'on-waiting': '#fffdf5',
    'on-problem': '#fffdf5',
    'on-note': '#fffdf5',
    ok: '#1a6028',
    'ok-bg': '#dff0d9',
    waiting: '#6e4b00',
    'waiting-bg': '#f6e9c1',
    problem: '#a3251e',
    'problem-bg': '#f7ded9',
    note: '#0c5673',
    'note-bg': '#dcecf2',
    info: '#652f8e',
    focus: '#9a3a18',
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
