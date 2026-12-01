// The default theme of the Classic layout, "Classic (Default)" (id `classic-default`): the shipped console's colours
// (the Dracula family on a black page), `info` is the pink of the current-place underline, `problem` is lightened to
// pass on its tint. Colours only; shape belongs to the layout (tokens.md, Theme keys and layouts). The four
// text-on-state keys are 4.5:1 on their solid fill (D156, UX-104); `classic.test.tsx` checks them.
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

export const CLASSIC_THEME_ID = 'classic-default';

export const classicTheme: ThemeSet = {
  dark: {
    'bg-0': '#000000',
    'bg-1': '#0a0a0a',
    'bg-2': '#2b2e40',
    text: '#f8f8f2',
    'text-2': '#b4bce0',
    'text-3': '#9099c2',
    border: '#6c7cb0',
    divider: '#272c3c',
    accent: '#50fa7b',
    'on-accent': '#000000',
    'on-ok': '#000000',
    'on-waiting': '#000000',
    'on-problem': '#000000',
    'on-note': '#000000',
    ok: '#50fa7b',
    'ok-bg': '#142c1a',
    waiting: '#f1fa8c',
    'waiting-bg': '#2a2c1c',
    problem: '#ff6e6e',
    'problem-bg': '#2c1515',
    note: '#8be9fd',
    'note-bg': '#1c292c',
    info: '#ff79c6',
    focus: '#8be9fd',
  },
  light: {
    'bg-0': '#ebe8f5',
    'bg-1': '#f6f4fc',
    'bg-2': '#d6cff0',
    text: '#1c1930',
    'text-2': '#423c6a',
    'text-3': '#544e7c',
    border: '#625b9c',
    divider: '#cac6df',
    accent: '#14652a',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#14652a',
    'ok-bg': '#dbe4e3',
    waiting: '#6b5a00',
    'waiting-bg': '#e5e2de',
    problem: '#b01e3c',
    'problem-bg': '#eedae5',
    note: '#0a6a85',
    'note-bg': '#dae3ee',
    info: '#a3146f',
    focus: '#0a6a85',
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
