// The default theme of the Gate Board layout, "Gate Board (Default)" (id `gates-default`): steel surfaces and one
// signal blue, the palette of the review design sheet. Colours only; shape belongs to the layout (tokens.md, Theme
// keys and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104); `gates.test.tsx`
// checks them and that `gates.tokens.css` says what this file says.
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

export const GATES_THEME_ID = 'gates-default';

export const gatesTheme: ThemeSet = {
  dark: {
    'bg-0': '#0a0f14',
    'bg-1': '#111920',
    'bg-2': '#1c2935',
    text: '#e8eef2',
    'text-2': '#a9b8c4',
    'text-3': '#8c9dab',
    border: '#5f7689',
    divider: '#24313d',
    accent: '#6cb6ff',
    'on-accent': '#06121e',
    'on-ok': '#06121e',
    'on-waiting': '#06121e',
    'on-problem': '#06121e',
    'on-note': '#06121e',
    ok: '#5fd38a',
    'ok-bg': '#13291e',
    waiting: '#f0c24a',
    'waiting-bg': '#2c2613',
    problem: '#ff7b72',
    'problem-bg': '#301a19',
    note: '#7fd4e8',
    'note-bg': '#13272e',
    info: '#c4a5ff',
    focus: '#6cb6ff',
  },
  light: {
    'bg-0': '#eef2f5',
    'bg-1': '#ffffff',
    'bg-2': '#d9e3ec',
    text: '#101a23',
    'text-2': '#44576a',
    'text-3': '#4f6272',
    border: '#5f7385',
    divider: '#cbd5de',
    accent: '#0b5cad',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#17693a',
    'ok-bg': '#dcebe1',
    waiting: '#7a5200',
    'waiting-bg': '#f0e8d6',
    problem: '#b3261e',
    'problem-bg': '#f5dfdc',
    note: '#0b6577',
    'note-bg': '#d9eaee',
    info: '#5b3cc4',
    focus: '#0b5cad',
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
