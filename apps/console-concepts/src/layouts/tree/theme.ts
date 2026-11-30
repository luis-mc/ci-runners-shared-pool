// The default theme of the tree layout: the colours it had in round two (c11), as the shared --t-* variables
// (see ThemeVars in src/themes.ts). Ink-green black and bone in dark, paper and ink in light. The layout reads only
// these variables; it writes no other colour literal. Mapping from the round-two names: bg, s1, s2 are bg-0, bg-1,
// bg-2; line is divider; edge is border; muted and dim are text-2 and text-3; ok, warn, bad and info keep their
// values (warn is waiting, bad is problem); on-ok is on-accent and accent is the ok green. The round-two tints were
// translucent: the layout derives them from the state colours with color-mix, so the -bg values are their solid
// equivalents on the surface, used only where a theme asks for a solid fill.
import type { ThemeSet } from '../../themes.ts';

export const theme: ThemeSet = {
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
