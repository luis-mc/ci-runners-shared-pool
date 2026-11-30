// The default theme of the Mission Control layout, "Mission Control (Default)" (id `mission-default`): the colours the
// control room had in the review prototype (Terminal Dracula with a violet `info`), colours only; shape belongs to
// the layout (tokens.md, Theme keys and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156,
// UX-104); `mission.test.tsx` checks them. The token CSS in `mission.tokens.css` is written from this data.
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

export const MISSION_THEME_ID = 'mission-default';

export const missionTheme: ThemeSet = {
  dark: {
    'bg-0': '#000000',
    'bg-1': '#0a0a0a',
    'bg-2': '#44475a',
    text: '#f8f8f2',
    'text-2': '#b4bce0',
    'text-3': '#b4bce0',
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
    problem: '#ff5555',
    'problem-bg': '#2c1515',
    note: '#8be9fd',
    'note-bg': '#1c292c',
    info: '#bd93f9',
    focus: '#50fa7b',
  },
  light: {
    'bg-0': '#ebe8f5',
    'bg-1': '#f6f4fc',
    'bg-2': '#d6cff0',
    text: '#1c1930',
    'text-2': '#423c6a',
    'text-3': '#423c6a',
    border: '#625b9c',
    divider: '#cac6df',
    accent: '#17702f',
    'on-accent': '#ebe8f5',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#17702f',
    'ok-bg': '#dbe4e3',
    waiting: '#6b5a00',
    'waiting-bg': '#e5e2de',
    problem: '#b01e3c',
    'problem-bg': '#eedae5',
    note: '#0a6a85',
    'note-bg': '#dae3ee',
    info: '#6b3fb0',
    focus: '#17702f',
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
