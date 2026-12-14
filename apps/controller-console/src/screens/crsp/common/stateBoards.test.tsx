// LOOK281/LOOK316 (D521, D553): the Runs and Jobs boards: Waiting / Running / Done columns of cards; a stuck job keeps its
// mark on its card; a column draws at most 12 cards and says how many there are.
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { JobsBoard } from './stateBoards';

afterEach(cleanup);

describe('Boards (LOOK281)', () => {
  it('draws the three columns, each empty one with its empty word', () => {
    render(
      <MemoryRouter>
        <JobsBoard waiting={[]} running={[]} done={[]} doneTotal={0} />
      </MemoryRouter>,
    );
    const board = screen.getByRole('group', { name: 'Jobs by state' });
    for (const name of ['Waiting', 'Running', 'Done'])
      expect(within(board).getByRole('region', { name })).toBeTruthy();
    expect(within(board).getAllByText('Nothing here.')).toHaveLength(3);
  });
});
