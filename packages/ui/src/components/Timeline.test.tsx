// @vitest-environment jsdom
// LOOK58b: the slot timeline. jsdom has no layout, so scroll sizes are stubbed with Object.defineProperty.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  TIMELINE_FOLLOW_AT,
  TIMELINE_LABEL_PX,
  TIMELINE_PX_PER_MIN,
  TIMELINE_STATES,
  TIMELINE_STEP_PX,
  Timeline,
} from './Timeline';
import type { TimelineBarData, TimelineProps, TimelineState } from './Timeline.types';

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const MIN = 60_000;
const NOW = Date.UTC(2026, 10, 22, 12, 0, 0);
const FROM = NOW - 24 * 60 * MIN;
const TO = NOW + 6 * 60 * MIN;
const px = (ms: number, from = FROM) => ((ms - from) / MIN) * TIMELINE_PX_PER_MIN;
const CLIENT = 800;
const SCROLL_W = TIMELINE_LABEL_PX + px(TO);
const PIN = TIMELINE_LABEL_PX + px(NOW) - TIMELINE_FOLLOW_AT * CLIENT;

const rows = [
  { key: 'm1:1', label: 'slot 1', group: 'M1' },
  { key: 'm1:2', label: 'slot 2', group: 'M1' },
  { key: 'm2:1', label: 'slot 1', group: 'M2' },
];
const ALL = Object.keys(TIMELINE_STATES) as TimelineState[];
const bars: TimelineBarData[] = ALL.map((state, i) => ({
  id: `b${i}`,
  rowKey: rows[i % 3]!.key,
  state,
  label: `job ${state}`,
  startMs: NOW - (60 - i * 5) * MIN,
  endMs:
    state === 'running' || state === 'forecast' ? undefined : NOW - (50 - i * 5) * MIN,
  detail: `detail of ${state}`,
}));

function props(over: Partial<TimelineProps> = {}): TimelineProps {
  return {
    label: 'Jobs of the pool',
    rows,
    bars,
    nowMs: NOW,
    fromMs: FROM,
    toMs: TO,
    moreBefore: true,
    emptyText: 'No jobs yet',
    ...over,
  };
}

// jsdom has no layout: scroll sizes and scrollLeft live on the prototype, so they exist before the first effect.
const lefts = new WeakMap<Element, number>();
const saved = Object.getOwnPropertyDescriptors(Element.prototype);
function stubLayout() {
  Object.defineProperty(Element.prototype, 'clientWidth', {
    configurable: true,
    get: () => CLIENT,
  });
  Object.defineProperty(Element.prototype, 'scrollWidth', {
    configurable: true,
    get: () => SCROLL_W,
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
}
afterEach(() => {
  for (const k of ['clientWidth', 'scrollWidth', 'scrollLeft'] as const) {
    const d = saved[k];
    if (d) Object.defineProperty(Element.prototype, k, d);
  }
});
const region = () => screen.getByRole('region', { name: 'Jobs of the pool' });
function mount(over: Partial<TimelineProps> = {}) {
  stubLayout();
  return render(<Timeline {...props(over)} />);
}
function again(view: ReturnType<typeof render>, over: Partial<TimelineProps> = {}) {
  view.rerender(<Timeline {...props(over)} />);
}

describe('rendering', () => {
  it('draws a row per slot under its group and a bar per job in its row', () => {
    render(<Timeline {...props()} />);
    expect(screen.getAllByText('M1').length).toBe(1);
    expect(screen.getByText('M2')).toBeTruthy();
    const row = document.querySelector('[data-row="m1:1"]')!;
    expect(row.querySelectorAll('.ds-timeline__item').length).toBe(3);
    expect(document.querySelectorAll('.ds-timeline__row').length).toBe(3);
  });

  it('puts a bar by its start and end, and a running bar ends at now', () => {
    render(<Timeline {...props()} />);
    const done = document.querySelector<HTMLElement>(
      '[data-state="done"].ds-timeline__item',
    )!;
    expect(done.style.insetInlineStart).toBe(`${px(bars[7]!.startMs)}px`);
    expect(done.style.inlineSize).toBe(`${px(bars[7]!.endMs!) - px(bars[7]!.startMs)}px`);
    const run = document.querySelector<HTMLElement>(
      '[data-state="running"].ds-timeline__item',
    )!;
    expect(run.style.inlineSize).toBe(`${px(NOW) - px(bars[0]!.startMs)}px`);
  });

  it('LOOK65: a timer-ran-out bar of a running job ends at now; a reserved bar is a mark at its start', () => {
    const out: TimelineBarData = {
      id: 'late',
      rowKey: 'm1:1',
      state: 'timer_ran_out',
      label: 'job late',
      startMs: NOW - 40 * MIN,
      detail: 'ran out of time',
    };
    const held: TimelineBarData = {
      id: 'held',
      rowKey: 'm2:1',
      state: 'reserved',
      label: 'job held',
      startMs: NOW,
      detail: 'is reserved',
    };
    render(<Timeline {...props({ bars: [out, held] })} />);
    const late = document.querySelector<HTMLElement>(
      '[data-state="timer_ran_out"].ds-timeline__item',
    )!;
    expect(late.style.inlineSize).toBe(`${px(NOW) - px(out.startMs)}px`);
    const mark = document.querySelector<HTMLElement>(
      '[data-state="reserved"].ds-timeline__item',
    )!;
    expect(mark.style.insetInlineStart).toBe(`${px(NOW)}px`);
    expect(mark.textContent).toContain('reserved');
  });

  it('draws the light wait part and the forecast bracket', () => {
    const b: TimelineBarData = {
      id: 'f',
      rowKey: 'm1:1',
      state: 'forecast',
      label: 'next',
      startMs: NOW + 10 * MIN,
      endLoMs: NOW + 20 * MIN,
      endHiMs: NOW + 30 * MIN,
      waitFromMs: NOW - 5 * MIN,
      detail: 'starts about 12:10',
    };
    render(<Timeline {...props({ bars: [b] })} />);
    expect(document.querySelector('.ds-timeline__wait')).toBeTruthy();
    const br = document.querySelector<HTMLElement>('.ds-timeline__bracket')!;
    expect(br.style.inlineSize).toBe(`${10 * TIMELINE_PX_PER_MIN}px`);
  });

  it('places the now line at the scale and shows its time on the axis', () => {
    render(<Timeline {...props()} />);
    const line = document.querySelector<HTMLElement>('.ds-timeline__now')!;
    expect(line.style.insetInlineStart).toBe(`${px(NOW)}px`);
    expect(document.querySelector('.ds-timeline__now-label')!.textContent).toContain(
      'now',
    );
    expect(document.querySelectorAll('.ds-timeline__tick').length).toBeGreaterThan(24);
  });

  it('sets the content width from the range, 240 px an hour', () => {
    render(<Timeline {...props()} />);
    const canvas = document.querySelector<HTMLElement>('.ds-timeline__canvas')!;
    expect(canvas.style.getPropertyValue('--tl-width')).toBe(`${30 * 240}px`);
  });

  it('lists the nine states with a glyph and words in the legend', () => {
    render(<Timeline {...props()} />);
    expect(document.querySelectorAll('.ds-timeline__legend-item').length).toBe(9);
    for (const st of ALL) {
      const item = document.querySelector(`[data-legend="${st}"]`)!;
      expect(item.textContent).toContain(TIMELINE_STATES[st].glyph);
      expect(item.textContent).toContain(TIMELINE_STATES[st].word);
    }
    expect(new Set(ALL.map((s) => TIMELINE_STATES[s].glyph)).size).toBe(9);
  });

  it('gives every bar its state word and detail for a screen reader', () => {
    render(<Timeline {...props()} />);
    expect(
      screen.getAllByText(/waiting for room, detail of waiting_room/).length,
    ).toBeGreaterThan(0);
  });

  it('makes a bar with onOpen a real button', () => {
    const open = vi.fn();
    const withOpen = bars.map((b, i) => (i === 0 ? { ...b, onOpen: open } : b));
    render(<Timeline {...props({ bars: withOpen })} />);
    const btn = document.querySelector<HTMLButtonElement>('button.ds-timeline__item')!;
    expect(btn.hasAttribute('data-list-row')).toBe(true);
    fireEvent.click(btn);
    expect(open).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('button.ds-timeline__item').length).toBe(1);
  });

  it('folds a table with slot, job, state, start and end or forecast', () => {
    render(<Timeline {...props()} />);
    expect(screen.getByText('Show as table')).toBeTruthy();
    const heads = Array.from(
      document.querySelectorAll('.ds-viz-table th[scope="col"]'),
    ).map((h) => h.textContent);
    expect(heads).toEqual(['Slot', 'Job', 'State', 'Start', 'End or forecast']);
    expect(document.querySelectorAll('.ds-viz-table tbody tr').length).toBe(9);
  });

  it('says about when a forecast has a range', () => {
    const b: TimelineBarData = {
      id: 'f',
      rowKey: 'm1:1',
      state: 'forecast',
      label: 'next',
      startMs: NOW + 10 * MIN,
      endLoMs: NOW + 20 * MIN,
      endHiMs: NOW + 30 * MIN,
      detail: 'starts about 12:10',
    };
    render(<Timeline {...props({ bars: [b] })} />);
    expect(screen.getByText(/^about \d\d:\d\d to \d\d:\d\d$/)).toBeTruthy();
  });

  it('shortens the rows and hides the legend when compact', () => {
    render(<Timeline {...props({ compact: true })} />);
    expect(document.querySelector('.ds-timeline')!.getAttribute('data-compact')).toBe(
      'true',
    );
    expect(document.querySelector('.ds-timeline__legend')).toBeNull();
  });

  it('shows the empty text with no rows or no bars', () => {
    const v = render(<Timeline {...props({ rows: [] })} />);
    expect(screen.getByText('No jobs yet')).toBeTruthy();
    v.unmount();
    render(<Timeline {...props({ bars: [] })} />);
    expect(screen.getByText('No jobs yet')).toBeTruthy();
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('says it shows 24 hours when nothing older exists, and that it loads while loading', () => {
    const v = render(<Timeline {...props({ moreBefore: false })} />);
    expect(screen.getByText('Showing the last 24 hours')).toBeTruthy();
    v.unmount();
    render(<Timeline {...props({ loadingBefore: true })} />);
    expect(screen.getByText('Loading older jobs')).toBeTruthy();
    expect(screen.queryByText('Showing the last 24 hours')).toBeNull();
  });
});

describe('scroll box, follow and keys', () => {
  it('is a focusable region with a name and a key hint', () => {
    render(<Timeline {...props()} />);
    expect(region().getAttribute('tabindex')).toBe('0');
    const hint = document.getElementById(region().getAttribute('aria-describedby')!)!;
    expect(hint.textContent).toContain('Home');
  });

  it('pins now at 75 % of the viewport and keeps it there as now advances', () => {
    const v = mount();
    again(v);
    expect(region().scrollLeft).toBeCloseTo(PIN);
    again(v, { nowMs: NOW + 10 * MIN, toMs: TO + 10 * MIN });
    expect(region().scrollLeft).toBeCloseTo(PIN + 10 * TIMELINE_PX_PER_MIN);
    expect(screen.queryByText('Back to now')).toBeNull();
  });

  it('opens in Auto: the button is pressed and says so', () => {
    sessionStorage.clear();
    mount();
    const auto = screen.getByRole('button', { name: '● Auto' });
    expect(auto.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('Back to now')).toBeNull();
  });

  it('in Auto an update moves the view to the new now', () => {
    sessionStorage.clear();
    const v = mount();
    again(v);
    again(v, { nowMs: NOW + 30 * MIN, toMs: TO + 30 * MIN });
    expect(region().scrollLeft).toBeCloseTo(PIN + 30 * TIMELINE_PX_PER_MIN);
  });

  it('a wheel, touch, drag or key goes manual: the button says paused and an update leaves the view', () => {
    sessionStorage.clear();
    const v = mount();
    again(v);
    fireEvent.wheel(region());
    region().scrollLeft = 1000;
    fireEvent.scroll(region());
    const paused = screen.getByRole('button', { name: /^○ Auto — paused at \d\d:\d\d$/ });
    expect(paused.getAttribute('aria-pressed')).toBe('false');
    again(v, { nowMs: NOW + 10 * MIN, toMs: TO + 10 * MIN });
    expect(region().scrollLeft).toBe(1000);
  });

  it('a scroll with no person behind it keeps Auto', () => {
    sessionStorage.clear();
    const v = mount();
    again(v);
    region().scrollLeft = 1000;
    fireEvent.scroll(region());
    expect(screen.getByRole('button', { name: '● Auto' })).toBeTruthy();
  });

  it('pressing Auto follows now again', () => {
    sessionStorage.clear();
    const v = mount();
    again(v);
    fireEvent.touchMove(region());
    region().scrollLeft = 1000;
    fireEvent.scroll(region());
    fireEvent.click(screen.getByRole('button', { name: /paused/ }));
    expect(region().scrollLeft).toBeCloseTo(PIN);
    expect(screen.getByRole('button', { name: '● Auto' })).toBeTruthy();
  });

  it('keeps the choice per timeline in sessionStorage', () => {
    sessionStorage.clear();
    const v = mount();
    fireEvent.keyDown(region(), { key: 'ArrowLeft' });
    expect(sessionStorage.getItem('ds-timeline-auto:Jobs of the pool')).toBe('manual');
    v.unmount();
    mount();
    expect(screen.getByRole('button', { name: /paused/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /paused/ }));
    expect(sessionStorage.getItem('ds-timeline-auto:Jobs of the pool')).toBeNull();
  });

  it('Home follows now again and End goes to the end of the forecast', () => {
    sessionStorage.clear();
    const v = mount();
    again(v);
    fireEvent.keyDown(region(), { key: 'PageDown' });
    expect(screen.getByRole('button', { name: /paused/ })).toBeTruthy();
    fireEvent.keyDown(region(), { key: 'Home' });
    expect(region().scrollLeft).toBeCloseTo(PIN);
    expect(screen.getByRole('button', { name: '● Auto' })).toBeTruthy();
    fireEvent.keyDown(region(), { key: 'End' });
    expect(region().scrollLeft).toBe(SCROLL_W - CLIENT);
    expect(screen.getByRole('button', { name: /paused/ })).toBeTruthy();
  });

  it('shows the time range of the view and the length of the chart after the track', () => {
    sessionStorage.clear();
    mount();
    expect(document.querySelector('.ds-hscroll__range')!.textContent).toMatch(
      /^\d\d:\d\d–\d\d:\d\d of 30 h$/,
    );
  });

  it('scrolls one step on the arrow keys and never below zero', () => {
    sessionStorage.clear();
    const v = mount();
    again(v);
    region().scrollLeft = 1000;
    fireEvent.keyDown(region(), { key: 'ArrowRight' });
    expect(region().scrollLeft).toBe(1000 + TIMELINE_STEP_PX);
    fireEvent.keyDown(region(), { key: 'ArrowLeft' });
    fireEvent.keyDown(region(), { key: 'ArrowLeft' });
    expect(region().scrollLeft).toBe(1000 - TIMELINE_STEP_PX);
    region().scrollLeft = 100;
    fireEvent.keyDown(region(), { key: 'ArrowLeft' });
    expect(region().scrollLeft).toBe(0);
  });
});

describe('paging', () => {
  it('asks for older jobs once at the left edge, not while loading', () => {
    const load = vi.fn();
    const v = mount({ onLoadBefore: load });
    region().scrollLeft = 0;
    fireEvent.scroll(region());
    fireEvent.scroll(region());
    expect(load).toHaveBeenCalledTimes(1);
    again(v, { onLoadBefore: load, loadingBefore: true });
    fireEvent.scroll(region());
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('asks again after the load ended', () => {
    const load = vi.fn();
    const v = mount({ onLoadBefore: load });
    region().scrollLeft = 0;
    fireEvent.scroll(region());
    again(v, { onLoadBefore: load, loadingBefore: true });
    again(v, { onLoadBefore: load, loadingBefore: false });
    fireEvent.scroll(region());
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('does not ask away from the edge or with nothing older', () => {
    const load = vi.fn();
    sessionStorage.clear();
    const v = mount({ onLoadBefore: load });
    fireEvent.wheel(region());
    region().scrollLeft = 300;
    fireEvent.scroll(region());
    again(v, { onLoadBefore: load, moreBefore: false });
    region().scrollLeft = 0;
    fireEvent.scroll(region());
    expect(load).not.toHaveBeenCalled();
  });

  it('keeps the view anchored when older time is added on the left', () => {
    const v = mount();
    fireEvent.wheel(region());
    region().scrollLeft = 1000;
    fireEvent.scroll(region());
    const added = 6 * 60 * MIN;
    again(v, { fromMs: FROM - added });
    expect(region().scrollLeft).toBe(1000 + (added / MIN) * TIMELINE_PX_PER_MIN);
  });
});
