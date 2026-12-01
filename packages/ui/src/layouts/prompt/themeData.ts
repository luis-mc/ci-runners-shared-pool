// The default theme of the Prompt layout, "Prompt (Default)" (id `prompt-default`): the ink-blue night of the review
// prototype (violet, sky, amber and green path segments on a near-black blue page) and its day twin. Colours only;
// shape belongs to the layout (tokens.md, Theme keys and layouts). The four text-on-state keys are 4.5:1 on their
// solid fill (D156, UX-104); `prompt.test.tsx` checks them and that `prompt.tokens.css` says the same.
import type { ThemeKeys, ThemeSet } from '../classic/themeData';

export type { ThemeKeys, ThemeSet };
export { themeDeclarations } from '../classic/themeData';

export const PROMPT_THEME_ID = 'prompt-default';

export const promptTheme: ThemeSet = {
  dark: {
    'bg-0': '#0b0d14',
    'bg-1': '#151926',
    'bg-2': '#1c2132',
    text: '#e8ebf5',
    'text-2': '#a1abc4',
    'text-3': '#a1abc4',
    border: '#7783a3',
    divider: '#2a3147',
    accent: '#62e8a6',
    'on-accent': '#07120d',
    'on-ok': '#07120d',
    'on-waiting': '#07120d',
    'on-problem': '#07120d',
    'on-note': '#07120d',
    ok: '#62e8a6',
    'ok-bg': '#1b2d2d',
    waiting: '#ffc765',
    'waiting-bg': '#2c2a2e',
    problem: '#ff8294',
    'problem-bg': '#2d2130',
    note: '#72d6ff',
    'note-bg': '#1b2a3b',
    info: '#c3a8ff',
    focus: '#72d6ff',
  },
  light: {
    'bg-0': '#f2f3f8',
    'bg-1': '#ffffff',
    'bg-2': '#eef0f7',
    text: '#151826',
    'text-2': '#475070',
    'text-3': '#475070',
    border: '#6c7696',
    divider: '#d3d7e5',
    accent: '#0a6e41',
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
    ok: '#0a6e41',
    'ok-bg': '#e1efee',
    waiting: '#7d4c00',
    'waiting-bg': '#f1ebe9',
    problem: '#b0213a',
    'problem-bg': '#f4e5ea',
    note: '#0a5f8a',
    'note-bg': '#e1ecf3',
    info: '#5a3cc9',
    focus: '#0a5f8a',
  },
};
