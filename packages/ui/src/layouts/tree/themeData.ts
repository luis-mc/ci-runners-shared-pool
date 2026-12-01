// The default theme of the Tree layout, "Tree (Default)" (id `tree-default`): ink-green black and bone in dark, paper and ink in
// light; `accent` is the ok green, `info` the cyan of links. Colours only; shape belongs to the layout (tokens.md, Theme keys
// and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104); `tree.test.tsx` checks them.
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

export const TREE_THEME_ID = 'tree-default';

export const treeTheme: ThemeSet = {
  dark: {
    'bg-0': '#090d0c',
    'bg-1': '#0f1513',
    'bg-2': '#151d1a',
    text: '#e6eee9',
    'text-2': '#a9b9b1',
    'text-3': '#8fa198',
    border: '#66806f',
    divider: '#2a3833',
    accent: '#62d68e',
    'on-accent': '#04140a',
    'on-ok': '#04140a',
    'on-waiting': '#04140a',
    'on-problem': '#04140a',
    'on-note': '#04140a',
    ok: '#62d68e',
    'ok-bg': '#192c22',
    waiting: '#f3bb50',
    'waiting-bg': '#2a291a',
    problem: '#ff8590',
    'problem-bg': '#2e2423',
    note: '#5fd2ea',
    'note-bg': '#192c2d',
    info: '#5fd2ea',
    focus: '#5fd2ea',
  },
  light: {
    'bg-0': '#f3f1e8',
    'bg-1': '#fbfaf4',
    'bg-2': '#ebe8db',
    text: '#151d19',
    'text-2': '#404c45',
    'text-3': '#55625b',
    border: '#79735c',
    divider: '#d0cab6',
    accent: '#116638',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#116638',
    'ok-bg': '#e4ebe1',
    waiting: '#864f00',
    'waiting-bg': '#efe9dc',
    problem: '#ae1f2c',
    'problem-bg': '#f4e6e2',
    note: '#0a6277',
    'note-bg': '#e5ece9',
    info: '#0a6277',
    focus: '#0a6277',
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
