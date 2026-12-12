// Component 97: the Step board.
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveProvider } from './Live';
import { StepBoard } from './StepBoard';
import type { StepJob } from './StepBoard.model';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const jobs: StepJob[] = [
  {
    id: 'a',
    name: 'build',
    step: 'running',
    tone: 'info',
    update: 'compiling',
    tag: 'Run 4',
  },
  {
    id: 'b',
    name: 'test',
    step: 'queued',
    tone: 'warn',
    update: 'waiting for a machine',
    facts: [['Repository', 'app']],
  },
  { id: 'c', name: 'lint', step: 'finished', tone: 'ok', update: 'done in 12 s' },
];

describe('StepBoard', () => {
  it('draws six lanes in order and a thin line for a lane with nothing', () => {
    render(<StepBoard jobs={jobs} />);
    const heads = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    expect(heads).toEqual([
      'Queued 1',
      'Finding 0',
      'Room 0',
      'Starting 0',
      'Running 1',
      'Finished 1',
    ]);
    expect(screen.getAllByText('Nothing here')).toHaveLength(3);
  });
  it('opens the detail pane for a card and closes it again', async () => {
    const onSelect = vi.fn();
    render(
      <StepBoard
        jobs={jobs}
        onSelect={onSelect}
        action={(j) => <span>do {j.name}</span>}
      />,
    );
    const card = screen.getByRole('button', { name: /test/ });
    expect(card.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(card);
    expect(onSelect).toHaveBeenLastCalledWith('b');
    const pane = screen.getByRole('complementary', { name: 'test' });
    expect(within(pane).getByText('app')).toBeTruthy();
    expect(within(pane).getByText('do test')).toBeTruthy();
    await userEvent.click(within(pane).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('complementary')).toBeNull();
  });
  it('switches to table and tree and keeps the view when given a key', async () => {
    const { unmount } = render(<StepBoard jobs={jobs} storeKey="k" />);
    await userEvent.click(screen.getByRole('button', { name: 'Table' }));
    expect(screen.getByRole('table')).toBeTruthy();
    expect(window.localStorage.getItem('k')).toBe('table');
    unmount();
    render(<StepBoard jobs={jobs} storeKey="k" />);
    expect(screen.getByRole('table')).toBeTruthy();
  });
  it('marks a card that moved to another step', () => {
    const { rerender, container } = render(<StepBoard jobs={jobs} />);
    expect(container.querySelector('[data-moved]')).toBeNull();
    rerender(
      <StepBoard
        jobs={jobs.map((j) => (j.id === 'b' ? { ...j, step: 'finding' as const } : j))}
      />,
    );
    expect(container.querySelector('[data-moved="true"]')?.textContent).toContain('test');
  });
  it('cuts a crowded lane to a count', () => {
    const many = Array.from({ length: 6 }, (_, i): StepJob => ({
      id: `q${i}`,
      name: `q${i}`,
      step: 'queued',
      tone: 'warn',
      update: '',
    }));
    render(<StepBoard jobs={many} chipLimit={4} />);
    expect(screen.getByText('+2 more')).toBeTruthy();
  });
  it('shows the live mark inside a provider', () => {
    render(
      <LiveProvider defaultPaused held={3}>
        <StepBoard jobs={jobs} />
      </LiveProvider>,
    );
    expect(screen.getByRole('status').textContent).toContain('paused · 3 held');
  });
  it('hides the title and the switch when bare', () => {
    render(<StepBoard jobs={jobs} bare />);
    expect(screen.queryByRole('button', { name: 'Table' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Steps' })).toBeTruthy();
  });
});
