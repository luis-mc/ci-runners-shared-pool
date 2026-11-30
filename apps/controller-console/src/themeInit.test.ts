// CRSP430: the first-paint script. A browser with nothing saved opens in Terminal Dracula, dark; a saved choice wins.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = readFileSync(resolve(__dirname, '../public/theme-init.js'), 'utf8');
const root = document.documentElement;

function boot(saved: Record<string, string> = {}): void {
  window.localStorage.clear();
  for (const a of ['data-theme-name', 'data-pal', 'data-theme', 'data-theme-id'])
    root.removeAttribute(a);
  for (const [k, v] of Object.entries(saved)) window.localStorage.setItem(k, v);
  const el = document.createElement('script');
  el.textContent = SCRIPT;
  document.head.append(el);
  el.remove();
}

describe('theme-init.js', () => {
  beforeEach(() => window.localStorage.clear());

  it('opens in Terminal Dracula, dark, with nothing saved', () => {
    boot();
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(root.getAttribute('data-pal')).toBe('dracula');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-theme-id')).toBe('terminal-dracula');
  });

  it('sets the theme id beside the name and palette (CRSP465)', () => {
    boot({ 'crsp.theme-name': 'terminal', 'crsp.theme-palette': 'green' });
    expect(root.getAttribute('data-theme-id')).toBe('terminal-green');
    boot({ 'crsp.theme-name': 'terminal', 'crsp.theme-palette': 'amber' });
    expect(root.getAttribute('data-theme-id')).toBe('terminal-amber');
    boot({ 'crsp.theme-name': 'nord', 'crsp.theme-palette': 'amber' });
    expect(root.getAttribute('data-theme-id')).toBe('nord');
  });

  it('keeps a saved colour theme and mode', () => {
    boot({ 'crsp.theme-name': 'nord', 'crsp.theme-mode': 'light' });
    expect(root.getAttribute('data-theme-name')).toBe('nord');
    expect(root.getAttribute('data-theme')).toBe('light');
  });

  it('keeps a saved Terminal Green (no palette attribute) and a saved palette', () => {
    boot({ 'crsp.theme-name': 'terminal', 'crsp.theme-palette': 'green' });
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(root.hasAttribute('data-pal')).toBe(false);
    boot({ 'crsp.theme-name': 'terminal', 'crsp.theme-palette': 'amber' });
    expect(root.getAttribute('data-pal')).toBe('amber');
  });

  it('a saved system mode leaves the mode to the device', () => {
    boot({ 'crsp.theme-mode': 'system' });
    expect(root.hasAttribute('data-theme')).toBe(false);
  });
});
