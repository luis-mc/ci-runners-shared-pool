// Component 103: one glyph per slot, hidden from a reader; the words say it.
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SlotRow, slotStates } from './SlotRow';

afterEach(cleanup);

describe('slotStates', () => {
  it('puts busy first, free next, not ready last', () => {
    expect(slotStates(2, 5, 1)).toEqual(['busy', 'busy', 'free', 'free', 'not-ready']);
  });
  it('never draws more slots than the total or a negative count', () => {
    expect(slotStates(9, 3)).toEqual(['busy', 'busy', 'busy']);
    expect(slotStates(-1, 2, 5)).toEqual(['not-ready', 'not-ready']);
    expect(slotStates(1, 0)).toEqual([]);
  });
  it('lets a not-ready slot take the place of a busy one', () => {
    expect(slotStates(4, 4, 1)).toEqual(['busy', 'busy', 'busy', 'not-ready']);
  });
});

describe('SlotRow', () => {
  it('draws 2 of 4 as ■■□□ with the words', () => {
    const { container } = render(<SlotRow used={2} total={4} />);
    const glyphs = container.querySelector('.ds-slotrow__glyphs');
    expect(glyphs?.getAttribute('aria-hidden')).toBe('true');
    expect(glyphs?.textContent).toBe('■■□□');
    expect(container.textContent).toContain('2 of 4 busy');
    expect(container.textContent).not.toContain('not ready');
  });

  it('adds the not-ready count to the words', () => {
    const { container } = render(<SlotRow used={1} total={4} notReady={2} />);
    expect(container.querySelector('.ds-slotrow__glyphs')?.textContent).toBe('■□▨▨');
    expect(container.textContent).toContain('1 of 4 busy, 2 not ready');
  });

  it('marks each slot for a layout to draw as a bulb or a hole', () => {
    const { container } = render(<SlotRow used={1} total={2} />);
    expect(
      Array.from(container.querySelectorAll('[data-slot]')).map((e) =>
        e.getAttribute('data-slot'),
      ),
    ).toEqual(['busy', 'free']);
  });
});
