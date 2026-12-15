// CRSP430, CRSP469, LOOK265: the first-paint script. A browser with nothing saved opens in Terminal with Dracula, dark
// (D461, D469); the mirrored look (`crsp.look`, `v: 2`) wins; an older mirror is ignored and an old key keeps only its mode, graphs and text size (D461, D473).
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

  it('opens in the Terminal layout, with nothing saved (D461, D469; was Radar, CRSP558)', () => {
    boot();
    expect(root.getAttribute('data-layout')).toBe('current');
  });

  it('keeps a saved layout of a version 2 mirror', () => {
    boot({ 'crsp.look': JSON.stringify({ v: 2, layout: 'bulletin' }) });
    expect(root.getAttribute('data-layout')).toBe('bulletin');
  });

  it('opens in Terminal Micro (C64), dark, CRT Full, with nothing saved (LOOK359)', () => {
    boot();
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(root.hasAttribute('data-pal')).toBe(false);
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(root.getAttribute('data-crt')).toBe('full');
  });

  it('sets the theme id beside the name and palette (CRSP465)', () => {
    const v2 = (theme: string) => ({ 'crsp.look': JSON.stringify({ v: 2, theme }) });
    boot(v2('terminal-green'));
    expect(root.getAttribute('data-theme-id')).toBe('terminal-green');
    expect(root.hasAttribute('data-pal')).toBe(false);
    boot(v2('terminal-amber'));
    expect(root.getAttribute('data-theme-id')).toBe('terminal-amber');
    expect(root.getAttribute('data-pal')).toBe('amber');
    boot(v2('nord'));
    expect(root.getAttribute('data-theme-id')).toBe('nord');
    expect(root.getAttribute('data-theme-name')).toBe('nord');
  });

  it('paints a layout palette through the theme id over the Terminal base (LOOK265)', () => {
    boot({
      'crsp.look': JSON.stringify({ v: 2, layout: 'neon', theme: 'radar-default' }),
    });
    expect(root.getAttribute('data-layout')).toBe('neon');
    expect(root.getAttribute('data-theme-id')).toBe('radar-default');
    expect(root.getAttribute('data-theme-name')).toBe('terminal');
    expect(root.hasAttribute('data-pal')).toBe(false);
  });

  it("paints the layout's own scheme for a mirror with no scheme or an unknown one, as the console does (LOOK286)", () => {
    boot({ 'crsp.look': JSON.stringify({ v: 2, layout: 'gates' }) });
    expect(root.getAttribute('data-theme-id')).toBe('gates-default');
    expect(root.hasAttribute('data-pal')).toBe(false);
    boot({ 'crsp.look': JSON.stringify({ v: 2, layout: 'sheet', theme: 'gone' }) });
    expect(root.getAttribute('data-theme-id')).toBe('sheet-default');
    boot({ 'crsp.look': JSON.stringify({ v: 2, layout: 'current' }) });
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(root.hasAttribute('data-pal')).toBe(false);
  });

  it('a saved system mode leaves the mode to the device', () => {
    boot({ 'crsp.look': JSON.stringify({ v: 2, mode: 'system' }) });
    expect(root.hasAttribute('data-theme')).toBe(false);
  });

  describe('the mirrored look (CRSP469)', () => {
    const mirror = (rec: Record<string, unknown>) => ({
      'crsp.look': JSON.stringify({ v: 2, ...rec }),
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
      expect(root.getAttribute('data-layout')).toBe('current');
      expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
      expect(root.getAttribute('data-theme')).toBe('dark');
      expect(root.hasAttribute('data-text-size')).toBe(false);
      expect(root.hasAttribute('data-graphs')).toBe(false);
    });

    it('falls back to the defaults when the mirror is not readable', () => {
      boot({ 'crsp.look': '{not json' });
      expect(root.getAttribute('data-layout')).toBe('current');
      expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
      expect(root.getAttribute('data-theme')).toBe('dark');
    });

    it('sets no inline style: the first paint is attributes only', () => {
      boot(mirror({ theme: 'nord', textSize: 130 }));
      expect(root.getAttribute('style')).toBeNull();
    });
  });

  it('resets the old layout and scheme but keeps the old mode, graphs and text size (D461, D473)', () => {
    boot({
      'crsp.theme-name': 'terminal',
      'crsp.theme-palette': 'ice',
      'crsp.theme-mode': 'light',
      'crsp.theme-graphs': 'dotted',
      'crsp.text-size': '110',
    });
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(root.getAttribute('data-graphs')).toBe('dotted');
    expect(root.getAttribute('data-text-size')).toBe('110');
  });

  it('ignores a mirror without v: 2 (D461)', () => {
    boot({
      'crsp.look': JSON.stringify({
        layout: 'bulletin',
        theme: 'nord',
        mode: 'light',
        textSize: 120,
      }),
    });
    expect(root.getAttribute('data-layout')).toBe('current');
    expect(root.getAttribute('data-theme-id')).toBe('micro-c64');
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.hasAttribute('data-text-size')).toBe(false);
  });

  it('paints a mirror that holds v: 2 and ignores the old keys beside it', () => {
    boot({
      'crsp.look': JSON.stringify({ v: 2, theme: 'nord', mode: 'dark' }),
      'crsp.theme-name': 'gruvbox',
    });
    expect(root.getAttribute('data-theme-id')).toBe('nord');
  });
});
