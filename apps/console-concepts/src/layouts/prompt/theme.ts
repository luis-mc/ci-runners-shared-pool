// The default theme of the prompt layout: the colours it had in round two (c02), as the shared --t-* variables
// (see ThemeVars in src/themes.ts). Ink-blue night in dark, cool paper in light. The layout reads only these
// variables; it writes no other colour literal. Mapping from the round-two names: bg, surface, surface2 are bg-0,
// bg-1, bg-2; line is divider; edge is border; dim is text-2 and text-3; ok keeps its green (the accent too);
// info is the cyan that became note; warn is waiting; time (violet) is info. The in-between background (bg2),
// the pink segment and the state tints are derived in the CSS with color-mix, so the -bg values here are their
// solid equivalents on the surface, used only where a theme asks for a solid fill.
import type { ThemeSet } from '../../themes.ts';

export const theme: ThemeSet = {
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
