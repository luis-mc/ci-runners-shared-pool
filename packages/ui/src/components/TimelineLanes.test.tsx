// @vitest-environment jsdom
// CRSP509: the `lanes` form of the slot timeline (component 77), the Mission Control prototype's "Jobs over time": a
// layout asks for it through `TimelineFormContext`; the whole window fits (no scroller), one block per machine with
// its own axis and now marker, thin slot lines, bars placed by share of the window, the legend and the table kept.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TimelineFormContext } from '../layouts/timelineForm';
import { Timeline } from './Timeline';
import type { TimelineProps } from './Timeline.types';

afterEach(cleanup);

const MIN = 60_000;
const FROM = Date.UTC(2026, 10, 29, 11, 32);
const NOW = FROM + 180 * MIN;
const TO = FROM + 360 * MIN;
function props(over: Partial<TimelineProps> = {}): TimelineProps {
  return {
    label: 'Jobs of the pool',
    rows: [
      { key: 'm1:1', label: 'slot 1', group: 'build-linux-01' },
      { key: 'm1:waiting', label: 'waiting', group: 'build-linux-01' },
      { key: 'm2:1', label: 'slot 1', group: 'mac-mini-01' },
    ],
    bars: [
      {
        id: 'a',
        rowKey: 'm1:1',
        state: 'done',
        label: 'build',
        startMs: FROM + 36 * MIN,
        endMs: FROM + 72 * MIN,
        detail: 'done',
      },
      {
        id: 'b',
        rowKey: 'm1:1',
        state: 'running',
        label: 'unit',
        startMs: NOW - 10 * MIN,
        detail: 'running',
        onOpen: vi.fn(),
      },
      {
        id: 'c',
        rowKey: 'm1:waiting',
        state: 'no_runner_fits',
        label: 'terraform plan',
        startMs: NOW,
        detail: 'no runner fits',
      },
    ],
    nowMs: NOW,
    fromMs: FROM,
    toMs: TO,
    moreBefore: false,
    emptyText: 'No jobs yet',
    ...over,
  };
}
const withLanes = (p: TimelineProps) => (
  <TimelineFormContext.Provider value="lanes">
    <Timeline {...p} />
  </TimelineFormContext.Provider>
);

describe('Timeline lanes form', () => {
  it('is drawn when the layout asks for it, and the scrolling chart otherwise', () => {
    const { container, rerender } = render(<Timeline {...props()} />);
    expect(container.querySelector('[data-form="lanes"]')).toBeNull();
    rerender(withLanes(props()));
    expect(container.querySelector('[data-form="lanes"]')).not.toBeNull();
    // the page's own form wins over the layout's
    rerender(
      <TimelineFormContext.Provider value="lanes">
        <Timeline {...props({ form: 'text' })} />
      </TimelineFormContext.Provider>,
    );
    expect(container.querySelector('[data-form="text"]')).not.toBeNull();
  });

  it('fits the whole window: no scroller, no Auto button, bars placed by share of the window', () => {
    const { container } = render(withLanes(props()));
    expect(container.querySelector('.ds-hscroll, .ds-timeline__scroll')).toBeNull();
    expect(screen.queryByRole('button', { name: /Auto/ })).toBeNull();
    const done = container.querySelector<HTMLElement>('[data-state="done"]')!;
    expect(done.style.getPropertyValue('--from')).toBe('10.00%');
    expect(done.style.getPropertyValue('--len')).toBe('10.00%');
    const lanes = container.querySelector<HTMLElement>(
      '.ds-timeline[data-form="lanes"]',
    )!;
    expect(lanes.style.getPropertyValue('--tl-now')).toBe('50.00%');
    // a one-minute-long job is never thinner than six minutes
    const fits = container.querySelector<HTMLElement>('[data-state="no_runner_fits"]')!;
    expect(fits.style.getPropertyValue('--len')).toBe('50.00%');
  });

  it('draws one block per machine with its axis, slot lines and the waiting line', () => {
    const { container } = render(withLanes(props()));
    const blocks = [...container.querySelectorAll('.ds-timeline__lanes')];
    expect(blocks.map((b) => b.querySelector('h3')?.textContent)).toEqual([
      'build-linux-01',
      'mac-mini-01',
    ]);
    expect(
      [...blocks[0]!.querySelectorAll('.ds-timeline__lane .ds-timeline__label')].map(
        (l) => l.textContent,
      ),
    ).toEqual(['slot 1', 'waiting']);
    expect(blocks[0]!.querySelector('.ds-timeline__now-label')?.textContent).toMatch(
      /^now /,
    );
    expect(
      container.querySelector('[data-row="m1:waiting"]')?.getAttribute('data-wait'),
    ).toBe('true');
  });

  it('keeps the legend, the words of each bar, open buttons and the table', () => {
    render(withLanes(props()));
    expect(screen.getByRole('list', { name: 'States' }).children).toHaveLength(9);
    expect(screen.getByRole('button', { name: /unit, running/ })).toBeTruthy();
    expect(screen.getByText('Show as table')).toBeTruthy();
  });
});
