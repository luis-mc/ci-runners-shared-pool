// The default theme of the phosphor layout: the colours it had in the prototypes, as the shared --t-* variables
// (see ThemeVars in src/themes.ts). The layout reads only these variables; it writes no other colour literal.
// Phosphor's own colours: amber in dark, deep green ink in light, five brightness steps (bg, panel, line, dim, fg) and a
// bright accent (hi). State is told by brightness, glyph and word, so the state colours repeat the phosphor steps.
import type { ThemeSet } from '../../themes.ts';

export const theme: ThemeSet = {
  dark: {
    'bg-0': '#0c0800',
    'bg-1': '#150e00',
    'bg-2': '#2a1c00',
    text: '#ffb000',
    'text-2': '#c9921f',
    'text-3': '#9a6a00',
    border: '#9a6a00',
    divider: '#9a6a00',
    accent: '#ffd98a',
    'on-accent': '#0c0800',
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
    'text-3': '#4a8760',
    border: '#4a8760',
    divider: '#4a8760',
    accent: '#03210e',
    'on-accent': '#e8f0e0',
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
