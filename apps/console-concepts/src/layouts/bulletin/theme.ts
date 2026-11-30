// The default theme of the bulletin layout: the colours it had in the prototypes (the ANSI board), as the shared
// --t-* variables (see ThemeVars in src/themes.ts). The layout reads only these variables; its CSS derives every
// other colour (shadow, ANSI bars, fills) from them.
//   bg-0 page, bg-1 surface, bg-2 selected row, text/text-2/text-3 ink steps, border the double-line frame,
//   divider the quiet rule, accent the blue title bar, on-accent ink on it, ok/waiting/problem/note/info the
//   bright ANSI green, yellow, red, cyan and magenta (dark ink versions in light mode).
import type { ThemeSet } from '../../themes.ts';

export const theme: ThemeSet = {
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
