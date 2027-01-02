// The default theme of the Phosphor layout, "Phosphor (Default)" (id `phosphor-default`): a single-colour CRT, amber in
// dark and deep green ink in light, five brightness steps and one bright accent. State is told by brightness, glyph and
// word, so the state colours repeat the phosphor steps. Colours only; shape belongs to the layout (tokens.md, Theme
// keys and layouts). The four text-on-state keys are 4.5:1 on their solid fill (D156, UX-104); `phosphor.test.tsx`
// checks them. `text-3` is a step off the prototype (#9a6a00, #4a8760) so quiet text passes 4.5:1.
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

export const PHOSPHOR_THEME_ID = 'phosphor-default';

export const phosphorTheme: ThemeSet = {
  dark: {
    'bg-0': '#0c0800',
    'bg-1': '#150e00',
    'bg-2': '#2a1c00',
    text: '#ffb000',
    'text-2': '#c9921f',
    'text-3': '#a87400',
    border: '#9a6a00',
    divider: '#9a6a00',
    accent: '#ffd98a',
    'on-accent': '#0c0800',
    'on-ok': '#0c0800',
    'on-waiting': '#0c0800',
    'on-problem': '#0c0800',
    'on-note': '#0c0800',
    ok: '#ffb000',
    'ok-bg': '#150e00',
    waiting: '#ffd98a',
    'waiting-bg': '#150e00',
    problem: '#ffd98a',
    'problem-bg': '#150e00',
    note: '#c9921f',
    'note-bg': '#150e00',
    info: '#c9921f',
    focus: '#ffd98a',
  },
  light: {
    'bg-0': '#e8f0e0',
    'bg-1': '#dbe7d2',
    'bg-2': '#cfdcc4',
    text: '#0f4a24',
    'text-2': '#2d6a40',
    'text-3': '#34704a',
    border: '#4a8760',
    divider: '#4a8760',
    accent: '#03210e',
    'on-accent': '#e8f0e0',
    'on-ok': '#e8f0e0',
    'on-waiting': '#e8f0e0',
    'on-problem': '#e8f0e0',
    'on-note': '#e8f0e0',
    ok: '#0f4a24',
    'ok-bg': '#dbe7d2',
    waiting: '#03210e',
    'waiting-bg': '#dbe7d2',
    problem: '#03210e',
    'problem-bg': '#dbe7d2',
    note: '#2d6a40',
    'note-bg': '#dbe7d2',
    info: '#2d6a40',
    focus: '#03210e',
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
