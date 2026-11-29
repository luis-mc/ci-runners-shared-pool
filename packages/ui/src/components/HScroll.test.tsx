// @vitest-environment jsdom
// Component 93: the horizontal scroller. jsdom has no layout, so scroll sizes and the track's box are stubbed.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HSCROLL_CELLS,
  HSCROLL_CELLS_MAX,
  HSCROLL_CELLS_MIN,
  HScroll,
  hscrollCells,
  hscrollText,
  hscrollThumb,
} from './HScroll';

afterEach(cleanup);

const lefts = new WeakMap<Element, number>();
let trackWidth = 240;
const saved = Object.getOwnPropertyDescriptors(Element.prototype);
function stub(width: number, view: number) {
  Object.defineProperty(Element.prototype, 'clientWidth', {
    configurable: true,
    get: () => view,
  });
  Object.defineProperty(Element.prototype, 'scrollWidth', {
    configurable: true,
    get: () => width,
  });
  Object.defineProperty(Element.prototype, 'scrollLeft', {
    configurable: true,
    get(this: Element) {
      return lefts.get(this) ?? 0;
    },
    set(this: Element, v: number) {
      lefts.set(this, v);
    },
  });
  Element.prototype.getBoundingClientRect = function (this: Element) {
    // the probe holds 10 characters of 10 px; the track is 240 px wide, so 24 cells fit
    const w = this.classList.contains('ds-hscroll__probe') ? 100 : trackWidth;
    return {
      left: 0,
      right: w,
      width: w,
      top: 0,
      bottom: 10,
      height: 10,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    };
  };
}
afterEach(() => {
  trackWidth = 240;
  for (const k of [
    'clientWidth',
    'scrollWidth',
    'scrollLeft',
    'getBoundingClientRect',
  ] as const) {
    const d = saved[k];
    if (d) Object.defineProperty(Element.prototype, k, d);
  }
});

const region = () => screen.getByRole('region', { name: 'Wide' });
const bar = () => screen.getByRole('scrollbar');
function mount(extra: Partial<Parameters<typeof HScroll>[0]> = {}) {
  stub(2400, 600);
  return render(
    <HScroll label="Wide" {...extra}>
      <div>content</div>
    </HScroll>,
  );
}

describe('thumb', () => {
  it('is as wide as the share you see and sits where scrollLeft is', () => {
    expect(hscrollThumb({ left: 0, width: 2400, view: 600 })).toEqual({
      size: 6,
      start: 0,
    });
    expect(hscrollThumb({ left: 1800, width: 2400, view: 600 })).toEqual({
      size: 6,
      start: 18,
    });
    expect(hscrollThumb({ left: 900, width: 2400, view: 600 })).toEqual({
      size: 6,
      start: 9,
    });
  });
  it('never shrinks under three cells and fills the track when nothing scrolls', () => {
    expect(hscrollThumb({ left: 0, width: 100000, view: 100 }).size).toBe(3);
    expect(hscrollThumb({ left: 0, width: 500, view: 500 })).toEqual({
      size: HSCROLL_CELLS,
      start: 0,
    });
  });
});

describe('bracket text', () => {
  it('draws dots, a bracketed window and dots, as long as the track', () => {
    expect(hscrollText({ left: 0, width: 2400, view: 600 })).toBe(
      '[====]' + '·'.repeat(18),
    );
    expect(hscrollText({ left: 900, width: 2400, view: 600 })).toBe(
      '·'.repeat(9) + '[====]' + '·'.repeat(9),
    );
    expect(Array.from(hscrollText({ left: 1800, width: 2400, view: 600 })).length).toBe(
      HSCROLL_CELLS,
    );
  });
  it('renders arrows around the track and the range after it', () => {
    mount({ rangeText: (s) => `columns 1–6 of ${s.width / 200}` });
    expect(screen.getByRole('button', { name: 'Scroll left' }).textContent).toBe('◂');
    expect(screen.getByRole('button', { name: 'Scroll right' }).textContent).toBe('▸');
    expect(bar().textContent).toBe('[====]' + '·'.repeat(18));
    expect(document.querySelector('.ds-hscroll__range')!.textContent).toBe(
      'columns 1–6 of 12',
    );
  });
  it('draws no bar when the content fits', () => {
    stub(500, 600);
    render(<HScroll label="Wide">x</HScroll>);
    expect(screen.queryByRole('scrollbar')).toBeNull();
  });
});

describe('aria', () => {
  it('is a scrollbar that controls the area and reports its place', () => {
    mount();
    expect(bar().getAttribute('aria-controls')).toBe(region().id);
    expect(bar().getAttribute('aria-orientation')).toBe('horizontal');
    expect(bar().getAttribute('aria-valuemin')).toBe('0');
    expect(bar().getAttribute('aria-valuemax')).toBe('1800');
    expect(bar().getAttribute('aria-valuenow')).toBe('0');
    region().scrollLeft = 450;
    fireEvent.scroll(region());
    expect(bar().getAttribute('aria-valuenow')).toBe('450');
  });
});

describe('keys', () => {
  it('Right, Left, PageDown, PageUp, End and Home move the area', () => {
    mount();
    fireEvent.keyDown(region(), { key: 'ArrowRight' });
    expect(region().scrollLeft).toBe(150);
    fireEvent.keyDown(region(), { key: 'ArrowLeft' });
    expect(region().scrollLeft).toBe(0);
    fireEvent.keyDown(region(), { key: 'PageDown' });
    expect(region().scrollLeft).toBe(450);
    fireEvent.keyDown(region(), { key: 'PageUp' });
    expect(region().scrollLeft).toBe(0);
    fireEvent.keyDown(region(), { key: 'End' });
    expect(region().scrollLeft).toBe(1800);
    fireEvent.keyDown(region(), { key: 'Home' });
    expect(region().scrollLeft).toBe(0);
  });
  it('the track takes the same keys', () => {
    mount();
    fireEvent.keyDown(bar(), { key: 'End' });
    expect(region().scrollLeft).toBe(1800);
    fireEvent.keyDown(bar(), { key: 'ArrowLeft' });
    expect(region().scrollLeft).toBe(1650);
  });
  it('calls onUserScroll for a key, an arrow, a wheel and a touch, not for code', () => {
    const user = vi.fn();
    mount({ onUserScroll: user });
    region().scrollLeft = 100;
    fireEvent.scroll(region());
    expect(user).not.toHaveBeenCalled();
    fireEvent.keyDown(region(), { key: 'ArrowRight' });
    fireEvent.click(screen.getByRole('button', { name: 'Scroll right' }));
    fireEvent.wheel(region());
    fireEvent.touchMove(region());
    expect(user).toHaveBeenCalledTimes(4);
  });
});

describe('arrows and track', () => {
  it('an arrow scrolls a quarter of the view, and is off at the end', () => {
    mount();
    expect(
      screen.getByRole('button', { name: 'Scroll left' }).hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Scroll right' }));
    expect(region().scrollLeft).toBe(150);
  });
  it('a press on the track moves the window there', () => {
    mount();
    fireEvent.pointerDown(bar(), { clientX: 200, pointerId: 1 });
    // 240 px for 24 cells: 20 cells in, thumb of 6 centred, then clamped to the last 18 cells of travel
    expect(region().scrollLeft).toBe(1800 * ((20 - 3) / 18));
  });
  it('dragging the thumb moves the window by the share of the track travelled', () => {
    mount();
    fireEvent.pointerDown(bar(), { clientX: 10, pointerId: 1 });
    fireEvent.pointerMove(bar(), { clientX: 100, pointerId: 1 });
    // 90 px = 9 cells of 18 cells of travel
    expect(region().scrollLeft).toBe(900);
    fireEvent.pointerUp(bar(), { pointerId: 1 });
    fireEvent.pointerMove(bar(), { clientX: 200, pointerId: 1 });
    expect(region().scrollLeft).toBe(900);
  });
});

describe('a track as wide as the block', () => {
  it('has as many cells as fit between the arrows', () => {
    expect(hscrollCells(240, 10)).toBe(24);
    expect(hscrollCells(1000, 10)).toBe(100);
    expect(hscrollCells(1000000, 10)).toBe(HSCROLL_CELLS_MAX);
    expect(hscrollCells(40, 10)).toBe(HSCROLL_CELLS_MIN);
    expect(hscrollCells(0, 10)).toBe(HSCROLL_CELLS);
    expect(hscrollCells(240, 0)).toBe(HSCROLL_CELLS);
  });
  it('draws the cells that fit: a wide block has a long track and the arrows stay at its ends', () => {
    trackWidth = 800;
    mount();
    expect(Array.from(bar().textContent ?? '').length).toBe(80);
    const parts = Array.from(document.querySelector('.ds-hscroll__bar')!.children);
    expect(parts[0]!.textContent).toBe('◂');
    expect(parts[1]).toBe(bar());
    expect(parts[2]!.textContent).toBe('▸');
  });
  it('keeps the probe out of the track and away from a screen reader', () => {
    mount();
    const probe = document.querySelector('.ds-hscroll__probe')!;
    expect(probe.getAttribute('aria-hidden')).toBe('true');
    expect(bar().contains(probe)).toBe(false);
  });
  it('a press on a wide track moves the window to the cell that was pressed', () => {
    trackWidth = 800;
    mount();
    fireEvent.pointerDown(bar(), { clientX: 790, pointerId: 1 });
    expect(region().scrollLeft).toBe(1800);
  });
});
