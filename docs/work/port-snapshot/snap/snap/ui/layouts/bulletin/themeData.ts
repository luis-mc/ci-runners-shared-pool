// The default theme of the Bulletin layout, "Bulletin (Default)" (id `bulletin-default`): the board's own colours from
// the prototype (bright ANSI ink on a blue-black page; dark ANSI ink on a pale page in light mode). Colours only;
// shape belongs to the layout (tokens.md, Theme keys and layouts). The text-on-state keys are 4.5:1 on their fill
// (D156, UX-104); `bulletin.test.tsx` checks them. The values are written into `bulletin.tokens.css` too.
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

export const BULLETIN_THEME_ID = 'bulletin-default';

/* on-ok, on-waiting, on-problem, on-note: dark ink on the bright fill (dark) and white on the dark fill (light) */
export const bulletinTheme: ThemeSet = {
  dark: {
    'bg-0': '#07071f',
    'bg-1': '#0d0d33',
    'bg-2': '#2a2a8a',
    text: '#f2f2f8',
    'text-2': '#b3b3d0',
    'text-3': '#b0b0b8',
    border: '#7a7aff',
    divider: '#3a3a8a',
    accent: '#0000aa',
    'on-accent': '#ffffff',
    'on-ok': '#07071f',
    'on-waiting': '#07071f',
    'on-problem': '#07071f',
    'on-note': '#07071f',
    ok: '#55ff55',
    'ok-bg': '#183138',
    waiting: '#ffff55',
    'waiting-bg': '#313138',
    problem: '#ff6b6b',
    'problem-bg': '#311b3b',
    note: '#55ffff',
    'note-bg': '#183152',
    info: '#ff77ff',
    focus: '#50fa7b',
  },
  light: {
    'bg-0': '#dedeea',
    'bg-1': '#f1f1f8',
    'bg-2': '#c4c4ea',
    text: '#0a0a2a',
    'text-2': '#44446a',
    'text-3': '#50506a',
    border: '#0000aa',
    divider: '#9a9ac4',
    accent: '#0000aa',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#006200',
    'ok-bg': '#d4e0da',
    waiting: '#6a4600',
    'waiting-bg': '#e1dcda',
    problem: '#a40000',
    'problem-bg': '#e8d4da',
    note: '#00606a',
    'note-bg': '#d4e0e7',
    info: '#8a008a',
    focus: '#17702f',
  },
};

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
