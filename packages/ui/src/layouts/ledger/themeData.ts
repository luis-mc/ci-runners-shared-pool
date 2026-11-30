// The default theme of the Ledger layout, "Ledger (Default)" (id `ledger-default`): the till at night (dark) and by
// day (light). The counter is `bg-0`, the paper `bg-1`. Colours only; shape belongs to the layout (tokens.md, Theme
// keys and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104); `ledger.test.tsx`
// checks them and that `ledger.tokens.css` says what this file says.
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

export const LEDGER_THEME_ID = 'ledger-default';
export const LEDGER_THEME_NAME = 'Ledger (Default)';

export const ledgerTheme: ThemeSet = {
  dark: {
    'bg-0': '#12100e',
    'bg-1': '#211e1a',
    'bg-2': '#302b25',
    text: '#efe7d6',
    'text-2': '#c2b8a3',
    'text-3': '#a39a85',
    border: '#8a806c',
    divider: '#3d372f',
    accent: '#b3b0ff',
    'on-accent': '#14122e',
    'on-ok': '#12100e',
    'on-waiting': '#12100e',
    'on-problem': '#12100e',
    'on-note': '#12100e',
    ok: '#7fd69a',
    'ok-bg': '#1b2a20',
    waiting: '#f0c35a',
    'waiting-bg': '#2e2716',
    problem: '#ff8a7a',
    'problem-bg': '#331c18',
    note: '#7fcbe0',
    'note-bg': '#172a30',
    info: '#d9a6f0',
    focus: '#b3b0ff',
  },
  light: {
    'bg-0': '#cfc7b6',
    'bg-1': '#fbf7ec',
    'bg-2': '#efe8d6',
    text: '#1c1a17',
    'text-2': '#3f3a32',
    'text-3': '#4d483e',
    border: '#6f6858',
    divider: '#d8d0bd',
    accent: '#34298f',
    'on-accent': '#fbf7ec',
    'on-ok': '#fbf7ec',
    'on-waiting': '#fbf7ec',
    'on-problem': '#fbf7ec',
    'on-note': '#fbf7ec',
    ok: '#135230',
    'ok-bg': '#e0edd9',
    waiting: '#664400',
    'waiting-bg': '#f5e7c4',
    problem: '#8f1f15',
    'problem-bg': '#f6ddd6',
    note: '#0a4c61',
    'note-bg': '#dcebee',
    info: '#5a2580',
    focus: '#34298f',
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
