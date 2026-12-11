// @vitest-environment jsdom
// Component 95 (Theme swatch): a picture named by theme and side; its labels read on the theme's page colour.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_DATA, TERMINAL, TERMINAL_LIGHT, type Palette } from '../themeData';
import { ThemeSwatch } from './ThemeSwatch';

afterEach(cleanup);

function channel(hex: string, at: number): number {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}
function lum(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}
function ratio(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

describe('Theme swatch', () => {
  it('is one picture named by the theme and the side, with the side word under it', () => {
    render(<ThemeSwatch theme="nord" side="light" label="Light" />);
    const img = screen.getByRole('img', { name: 'Nord, Light' });
    expect(img.getAttribute('data-theme')).toBe('light');
    expect(img.getAttribute('data-theme-name')).toBe('nord');
    expect(img.querySelector('.ds-theme-swatch__label')?.textContent).toBe('Light');
    expect(img.querySelector('.ds-theme-swatch__text')?.textContent).toBe('Aa');
    expect(img.querySelectorAll('.ds-swatch')).toHaveLength(5);
  });

  it('scopes a Terminal palette by data-pal, none for green, and names it without "Terminal" (LOOK287)', () => {
    render(
      <>
        <ThemeSwatch theme="terminal-ice" side="dark" label="Dark" />
        <ThemeSwatch theme="terminal-green" side="dark" label="Dark" />
      </>,
    );
    expect(screen.getByRole('img', { name: 'Ice, Dark' }).getAttribute('data-pal')).toBe(
      'ice',
    );
    expect(
      screen.getByRole('img', { name: 'Green, Dark' }).hasAttribute('data-pal'),
    ).toBe(false);
  });

  it("is named in each Terminal palette's own token rule, dark and light, so it draws that palette's colours (LOOK287)", () => {
    const css = readFileSync(join(import.meta.dirname, '../tokens.css'), 'utf8');
    for (const pal of ['amber', 'ice', 'btop', 'dracula', 'mocha'])
      for (const side of ['dark', 'light']) {
        expect(css).toContain(
          `.ds-theme-swatch[data-theme-id='terminal-${pal}'][data-theme='${side}']`,
        );
        expect(css).toContain(
          `.ds-theme-swatch[data-theme-name='terminal'][data-pal='${pal}'][data-theme='${side}']`,
        );
      }
  });

  it('keeps its text (Aa and the side word) at 4.5:1 on the page colour in every theme and side', () => {
    const palettes: [string, Palette][] = [];
    for (const t of THEME_DATA) {
      palettes.push([`${t.id} dark`, t.dark], [`${t.id} light`, t.light]);
    }
    for (const [k, p] of Object.entries(TERMINAL))
      palettes.push([`terminal-${k} dark`, p]);
    for (const [k, p] of Object.entries(TERMINAL_LIGHT))
      palettes.push([`terminal-${k} light`, p]);
    expect(palettes.length).toBeGreaterThan(20);
    for (const [name, p] of palettes) {
      expect(ratio(p.text, p.page), name).toBeGreaterThanOrEqual(4.5);
    }
  });
});
