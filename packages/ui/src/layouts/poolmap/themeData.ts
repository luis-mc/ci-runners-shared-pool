// The default theme of the Pool Map layout, "Pool Map (Default)" (id `poolmap-default`): the colours the layout had in
// the prototype (the Dracula family on a black page, tonal nodes), colours only (tokens.md, Theme keys and layouts).
// Pool Map keeps its own look as its named default theme (D151). The four text-on-state keys are 4.5:1 on their solid
// fill (D156, UX-104); `poolmap.test.tsx` checks them. `problem` is lightened a step to pass on its tint.
import type { ThemeKeys, ThemeSet } from '../classic/themeData';

export type { ThemeKeys, ThemeSet };

export const POOLMAP_THEME_ID = 'poolmap-default';

export const poolmapTheme: ThemeSet = {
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
    'on-ok': '#000000',
    'on-waiting': '#000000',
    'on-problem': '#000000',
    'on-note': '#000000',
    ok: '#50fa7b',
    'ok-bg': '#142c1a',
    waiting: '#f1fa8c',
    'waiting-bg': '#2a2c1c',
    problem: '#ff6e6e',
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
    'on-accent': '#ffffff',
    'on-ok': '#ffffff',
    'on-waiting': '#ffffff',
    'on-problem': '#ffffff',
    'on-note': '#ffffff',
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
