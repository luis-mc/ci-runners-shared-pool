// @vitest-environment jsdom
// CRSP474: the `text` form of the slot timeline (component 77): one line of cells per slot, blocks or dots by the
// Graphs choice (`data-graphs=dotted` on the page root), with the words and the text table kept.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Timeline } from './Timeline';
import type { TimelineProps } from './Timeline.types';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-graphs');
});

const MIN = 60_000;
const NOW = Date.UTC(2026, 10, 22, 12, 0, 0);
const FROM = NOW - 60 * MIN;
const TO = NOW + 60 * MIN;
const rows = [
  { key: 'm1:1', label: 'slot 1', group: 'M1' },
  { key: 'm1:2', label: 'slot 2', group: 'M1' },
];
function props(over: Partial<TimelineProps> = {}): TimelineProps {
  return {
    label: 'Jobs of the pool',
    rows,
    bars: [
      {
        id: 'a',
        rowKey: 'm1:1',
        state: 'running',
        label: 'build',
        startMs: NOW - 30 * MIN,
        detail: 'running since 11:30',
      },
    ],
    nowMs: NOW,
    fromMs: FROM,
    toMs: TO,
    moreBefore: false,
    emptyText: 'No jobs yet',
    form: 'text',
    cells: 24,
    ...over,
  };
}
const line = (key: string) =>
  [...document.querySelectorAll(`[data-row="${key}"] .ds-timeline__cell`)].map(
    (c) => c.textContent,
  );

describe('Timeline text form', () => {
  it('draws one line of cells per slot: blocks by default, lit where the job is', () => {
    render(<Timeline {...props()} />);
    const cells = line('m1:1');
    expect(cells).toHaveLength(24);
    // 24 cells over two hours: 5 minutes each. The job covers 11:30 to now (12:00): cells 6 to 12.
    expect(cells.slice(0, 6).every((c) => c === '□')).toBe(true);
    expect(cells.slice(6, 13).every((c) => c === '■')).toBe(true);
    expect(cells.slice(13).every((c) => c === '□')).toBe(true);
    expect(line('m1:2').every((c) => c === '□')).toBe(true);
  });

  it('follows Graphs: dots when the page root says dotted, and changes when the choice changes', async () => {
    document.documentElement.setAttribute('data-graphs', 'dotted');
    render(<Timeline {...props()} />);
    expect(line('m1:1').filter((c) => c === '●')).toHaveLength(7);
    expect(line('m1:1').filter((c) => c === '○')).toHaveLength(17);
    expect(line('m1:1').some((c) => c === '■' || c === '□')).toBe(false);
    document.documentElement.removeAttribute('data-graphs');
    await waitFor(() => expect(line('m1:1')).toContain('■'));
    expect(line('m1:1').some((c) => c === '●')).toBe(false);
  });

  it('keeps the words: a name for each slot, the state in words, the legend and the text table', () => {
    render(<Timeline {...props()} />);
    expect(screen.getByText('M1 slot 1: build, running')).toBeTruthy();
    expect(screen.getByText('M1 slot 2: no jobs')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'States' })).toBeTruthy();
    expect(document.querySelector('table')).not.toBeNull();
    expect(
      document.querySelector('.ds-timeline__cell[data-state="running"]'),
    ).not.toBeNull();
    expect(document.querySelectorAll('[data-now]')).toHaveLength(2);
  });

  it('has no scroll box and no bars, and the chart form is unchanged without `form`', () => {
    const { container, rerender } = render(<Timeline {...props()} />);
    expect(container.querySelector('.ds-timeline__scroll')).toBeNull();
    expect(container.querySelector('.ds-timeline__item')).toBeNull();
    rerender(<Timeline {...props({ form: undefined })} />);
    expect(container.querySelector('.ds-timeline__item')).not.toBeNull();
    expect(container.querySelector('.ds-timeline__cell')).toBeNull();
  });

  it('keeps the cell count between 4 and 96', () => {
    const { rerender } = render(<Timeline {...props({ cells: 1 })} />);
    expect(line('m1:1')).toHaveLength(4);
    rerender(<Timeline {...props({ cells: 500 })} />);
    expect(line('m1:1')).toHaveLength(96);
  });
});
