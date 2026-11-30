// The default theme of the current layout, "Console": the values the shipped console starts with, Terminal Dracula,
// dark and light (packages/ui/src/tokens.css, `data-theme-name='terminal'` `data-pal='dracula'`). They are the shared
// --t-* variables (ThemeVars in src/themes.ts). Two console colours have no key of their own: the pink of the pane
// borders and of the current area, and the purple of the second pane border. `info` is the purple; current.css makes
// the pink from `info` and `problem`.
import type { ThemeSet } from '../../themes.ts';

export const theme: ThemeSet = {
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
