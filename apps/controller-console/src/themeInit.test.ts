// CRSP430, CRSP469: the first-paint script. A browser with nothing saved opens in Terminal Dracula, dark; the mirrored
// look (`crsp.look`) wins; the old keys are read when no mirror exists yet.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const SCRIPT = readFileSync(resolve(__dirname, '../public/theme-init.js'), 'utf8');
const root = document.documentElement;

function boot(saved: Record<string, string> = {}): void {
  window.localStorage.clear();
  for (const a of [
    'data-theme-name',
    'data-pal',
    'data-theme',
    'data-theme-id',
    'data-layout',
    'data-mode',
    'data-text-size',
    'data-graphs',
  ])
    root.removeAttribute(a);
  for (const [k, v] of Object.entries(saved)) window.localStorage.setItem(k, v);
  const el = document.createElement('script');
  el.textContent = SCRIPT;
  document.head.append(el);
  el.remove();
}

describe('theme-init.js', () => {
  beforeEach(() => window.localStorage.clear());

  it('opens in the Bulletin layout, with nothing saved (CRSP558)', () => {
    boot();
    expect(root.getAttribute('data-layout')).toBe('bulletin');
  });

  it('keeps a saved Terminal layout (CRSP558)', () => {
    boot({ 'crsp.look': JSON.stringify({ layout: 'current' }) });
    expect(root.getAttribute('data-layout')).toBe('current');
  });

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

  describe('the mirrored look (CRSP469)', () => {
    const mirror = (rec: Record<string, unknown>) => ({
      'crsp.look': JSON.stringify(rec),
    });

    it('paints the whole mirrored look before the page loads', () => {
      boot(
        mirror({
          layout: 'neon',
          theme: 'terminal-amber',
          mode: 'light',
          textSize: 120,
          graphs: 'dots',
        }),
      );
      expect(root.getAttribute('data-layout')).toBe('neon');
      expect(root.getAttribute('data-theme-id')).toBe('terminal-amber');
      expect(root.getAttribute('data-theme-name')).toBe('terminal');
      expect(root.getAttribute('data-pal')).toBe('amber');
      expect(root.getAttribute('data-theme')).toBe('light');
      expect(root.getAttribute('data-mode')).toBe('light');
      expect(root.getAttribute('data-text-size')).toBe('120');
      expect(root.getAttribute('data-graphs')).toBe('dotted');
    });

    it('paints a colour theme, system mode and the base size and graphs with no extra attribute', () => {
      boot(
        mirror({
          layout: 'current',
          theme: 'nord',
          mode: 'system',
          textSize: 100,
          graphs: 'blocks',
        }),
      );
      expect(root.getAttribute('data-theme-id')).toBe('nord');
      expect(root.getAttribute('data-theme-name')).toBe('nord');
      expect(root.hasAttribute('data-pal')).toBe(false);
      expect(root.hasAttribute('data-theme')).toBe(false);
      expect(root.getAttribute('data-mode')).toBe('system');
      expect(root.hasAttribute('data-text-size')).toBe(false);
      expect(root.hasAttribute('data-graphs')).toBe(false);
    });

    it('falls back to the defaults for an unknown value, one field at a time', () => {
      boot(
        mirror({
          layout: 'nope',
          theme: 'nope',
          mode: 'purple',
          textSize: 95,
          graphs: 'lines',
        }),
      );
      expect(root.getAttribute('data-layout')).toBe('bulletin');
      expect(root.getAttribute('data-theme-id')).toBe('terminal-dracula');
      expect(root.getAttribute('data-theme')).toBe('dark');
      expect(root.hasAttribute('data-text-size')).toBe(false);
      expect(root.hasAttribute('data-graphs')).toBe(false);
    });

    it('falls back to the defaults when the mirror is not readable', () => {
      boot({ 'crsp.look': '{not json' });
      expect(root.getAttribute('data-layout')).toBe('bulletin');
      expect(root.getAttribute('data-theme-id')).toBe('terminal-dracula');
      expect(root.getAttribute('data-theme')).toBe('dark');
    });

    it('sets no inline style: the first paint is attributes only', () => {
      boot(mirror({ theme: 'nord', textSize: 130 }));
      expect(root.getAttribute('style')).toBeNull();
    });
  });

  it('paints from the old keys when no mirror exists yet', () => {
    boot({
      'crsp.theme-name': 'terminal',
      'crsp.theme-palette': 'ice',
      'crsp.theme-mode': 'light',
      'crsp.theme-graphs': 'dotted',
      'crsp.text-size': '110',
    });
    expect(root.getAttribute('data-theme-id')).toBe('terminal-ice');
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(root.getAttribute('data-graphs')).toBe('dotted');
    expect(root.getAttribute('data-text-size')).toBe('110');
  });

  it('the mirror wins over the old keys', () => {
    boot({
      'crsp.look': JSON.stringify({ theme: 'nord', mode: 'dark' }),
      'crsp.theme-name': 'gruvbox',
    });
    expect(root.getAttribute('data-theme-id')).toBe('nord');
  });
});
