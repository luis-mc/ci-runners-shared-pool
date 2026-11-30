// The default theme of the Sheet layout, "Sheet (Default)" (id `sheet-default`): a slate night with an amber cursor
// (dark), ruled paper with a blue ink cursor (light). Colours only; shape belongs to the layout (tokens.md, Theme keys
// and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104); `sheet.test.tsx` checks them.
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

export const SHEET_THEME_ID = 'sheet-default';

export const sheetTheme: ThemeSet = {
  dark: {
    'bg-0': '#0f151c',
    'bg-1': '#151d27',
    'bg-2': '#223246',
    text: '#dbe4ec',
    'text-2': '#a3b3c2',
    'text-3': '#8e9eae',
    border: '#6f8497',
    divider: '#263444',
    accent: '#f2c14e',
    'on-accent': '#1a1404',
    'on-ok': '#0f151c',
    'on-waiting': '#0f151c',
    'on-problem': '#0f151c',
    'on-note': '#0f151c',
    ok: '#69d39a',
    'ok-bg': '#15301f',
    waiting: '#f2c14e',
    'waiting-bg': '#352b10',
    problem: '#ff8478',
    'problem-bg': '#3a1d1b',
    note: '#6cc4e8',
    'note-bg': '#142d3b',
    info: '#b7a1f5',
    focus: '#f2c14e',
  },
  light: {
    'bg-0': '#f3f2ea',
    'bg-1': '#fcfbf5',
    'bg-2': '#dfe6ee',
    text: '#1b2430',
    'text-2': '#445263',
    'text-3': '#586575',
    border: '#66758a',
    divider: '#cdd3d6',
    accent: '#1c4fa0',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#1c6b3c',
    'ok-bg': '#dbe9d9',
    waiting: '#7c5400',
    'waiting-bg': '#f0e4bf',
    problem: '#b0271f',
    'problem-bg': '#f4dcd5',
    note: '#0f6079',
    'note-bg': '#d7e7ea',
    info: '#5b3aa8',
    focus: '#1c4fa0',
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
