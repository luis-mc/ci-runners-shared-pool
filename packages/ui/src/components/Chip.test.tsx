// LOOK226 (D373): the one compact chip (`Chip`), its row (`ChipRow`) and the line count that decides when a row scrolls.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Chip, ChipRow, chipLines } from './Controls';

const css = readFileSync(join(import.meta.dirname, '..', 'components.css'), 'utf8');
const block = (sel: string) =>
  new RegExp(`(?:^|\\n)${sel.replace(/[.[\]'()*]/g, '\\$&')}\\s*\\{([^}]*)\\}`).exec(
    css,
  )?.[1] ?? '';

afterEach(cleanup);

describe('Chip (LOOK226)', () => {
  it('is a toggle button: pressed, words, count and muted meta', () => {
    const press = vi.fn();
    render(
      <Chip pressed count={6} meta="1/3 · 52 s" onPress={press}>
        Every run
      </Chip>,
    );
    const b = screen.getByRole('button', { name: /Every run/ });
    expect(b.getAttribute('aria-pressed')).toBe('true');
    expect(b.querySelector('.ds-chip__count')?.textContent).toBe('6');
    expect(b.querySelector('.ds-chip__meta')?.textContent).toBe('1/3 · 52 s');
    fireEvent.click(b);
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('a clipped chip keeps its whole text as name and tooltip', () => {
    const whole = 'RELEASE-42: Navy theme, public site, agent config, plugin update';
    render(
      <Chip pressed={false} clip name={whole} tip={whole} onPress={() => {}}>
        {whole}
      </Chip>,
    );
    const b = screen.getByRole('button', { name: whole });
    expect(b.getAttribute('title')).toBe(whole);
    expect(b.hasAttribute('data-clip')).toBe(true);
    expect(block('.ds-chip[data-clip] .ds-chip__text')).toMatch(
      /max-inline-size:\s*28ch/,
    );
    expect(block('.ds-chip[data-clip] .ds-chip__text')).toMatch(
      /text-overflow:\s*ellipsis/,
    );
  });

  it('a chip that only acts has no pressed state and a muted ×', () => {
    render(
      <Chip removes name="Remove Repository: api" onPress={() => {}}>
        Repository: api
      </Chip>,
    );
    const b = screen.getByRole('button', { name: 'Remove Repository: api' });
    expect(b.hasAttribute('aria-pressed')).toBe(false);
    expect(b.querySelector('.ds-chip__x')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('is compact with a 44 px hit area, and on is an outline with accent words, never a fill', () => {
    const chip = block('.ds-chip');
    expect(chip).toMatch(
      /min-block-size:\s*calc\(var\(--ds-space-5\) \+ var\(--ds-space-1\)\)/,
    );
    expect(chip).toMatch(/padding-inline:\s*var\(--ds-space-2\)/);
    expect(chip).toMatch(/white-space:\s*nowrap/);
    expect(block('.ds-chip::after')).toMatch(/--ds-target-min/);
    const on = block(".ds-chip[aria-pressed='true']");
    // D397: the words are the primary a little toward the text ink (4.5:1 on the tint), never a new hue.
    expect(on).toMatch(
      /(^|[^-])color:\s*color-mix\(\s*in srgb,\s*var\(--ds-color-primary\) var\(--ds-chip-on-ink-mix\),\s*var\(--ds-color-text\)\s*\)/m,
    );
    expect(on).toMatch(/border-color:\s*var\(--ds-color-primary\)/);
    expect(on).toMatch(/font-weight:\s*var\(--ds-weight-bold\)/);
    expect(on).not.toMatch(/background:\s*var\(--ds-color-primary\)/);
  });
});

describe('ChipRow (LOOK226)', () => {
  it('is one named group with its lead word, chips in order', () => {
    render(
      <ChipRow label="Runs on the timeline" lead="Show" scroll>
        <Chip pressed onPress={() => {}}>
          Every run
        </Chip>
        <Chip pressed={false} onPress={() => {}}>
          RELEASE-42
        </Chip>
      </ChipRow>,
    );
    const g = screen.getByRole('group', { name: 'Runs on the timeline' });
    expect(g.textContent?.startsWith('Show')).toBe(true);
    expect(Array.from(g.querySelectorAll('.ds-chip')).map((c) => c.textContent)).toEqual([
      'Every run',
      'RELEASE-42',
    ]);
  });

  it('counts the lines a wrapping row takes', () => {
    expect(chipLines([], 300, 4)).toBe(0);
    expect(chipLines([100, 100], 204, 4)).toBe(1);
    expect(chipLines([100, 100, 100], 204, 4)).toBe(2);
    expect(chipLines([100, 100, 100, 100, 100], 204, 4)).toBe(3);
    expect(chipLines([500], 204, 4)).toBe(1);
  });
});
