// LOOK281 (D521): the board of Runs and Jobs.
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { StateBoard, type BoardColumnData } from './StateBoard';

afterEach(cleanup);

const columns: BoardColumnData[] = [
  { id: 'waiting', title: 'Waiting', count: 0, cards: [], emptyText: 'Nothing waits' },
  {
    id: 'running',
    title: 'Running',
    count: 7,
    cards: [
      {
        id: 'a',
        to: '/runs/9/jobs/a',
        title: 'build',
        status: 'running',
        word: 'Running',
        lines: ['3 min', 'slot 2'],
      },
    ],
    emptyText: 'None',
  },
  {
    id: 'done',
    title: 'Done',
    count: 1,
    cards: [
      {
        id: 'b',
        to: '/runs/9/jobs/b',
        title: 'lint',
        status: 'failed',
        word: 'Failed',
        lines: ['exit 1'],
      },
    ],
    emptyText: 'None',
  },
];

const show = () =>
  render(
    <MemoryRouter>
      <StateBoard label="Jobs by state" columns={columns} />
    </MemoryRouter>,
  );

describe('StateBoard', () => {
  it('draws one column per state with its count in the heading', () => {
    show();
    const group = screen.getByRole('group', { name: 'Jobs by state' });
    expect(within(group).getAllByRole('heading')).toHaveLength(3);
    const running = screen.getByRole('region', { name: 'Running' });
    expect(within(running).getByRole('heading').textContent).toContain('7');
  });
  it('shows the empty text of a column without cards', () => {
    show();
    const waiting = screen.getByRole('region', { name: 'Waiting' });
    expect(within(waiting).getByText('Nothing waits')).toBeTruthy();
    expect(within(waiting).queryByRole('list')).toBeNull();
  });
  it('makes each card a link with its state and up to its lines', () => {
    const { container } = show();
    const link = screen.getByRole('link', { name: /build/ });
    expect(link.getAttribute('href')).toBe('/runs/9/jobs/a');
    expect(screen.getByText('slot 2')).toBeTruthy();
    expect(
      container.querySelector('.ds-state-board__card[data-status="failed"]')?.textContent,
    ).toContain('exit 1');
  });
});
