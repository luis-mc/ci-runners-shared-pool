// LOOK95: the Gate Board Pool body: counters, the switch between the board and the map, and the console's own tab.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import type { OverviewScreenData } from '../../registry';
import { GatesPool } from './GatesPool';

afterEach(cleanup);

const overview: OverviewScreenData = {
  machines: [],
  running: [],
  queued: [],
  queuedCount: 0,
  asOf: 0,
  view: {
    counts: { running: 2, starting: 1, queued: 3, noRunner: 0 },
    board: {
      lanes: [{ name: 'octo/app', chips: [], finished: 1 }],
      running: 0,
      waiting: 0,
      finished: 1,
    },
    machineCards: [],
  },
};

const draw = (tab: 'overview' | 'jobs') =>
  render(
    <MemoryRouter>
      <GatesPool
        title="Pool"
        lead="lead"
        data={{ tab, overview }}
        slots={{
          tabs: <p>tabs</p>,
          tiles: <p>console tiles</p>,
          outlet: <p>open tab</p>,
        }}
      >
        <p>console page</p>
      </GatesPool>
    </MemoryRouter>,
  );

describe('GatesPool', () => {
  it('draws the counters, the tabs, the board and the open tab on the Overview tab', () => {
    draw('overview');
    expect(screen.getByRole('region', { name: 'The pool' })).toBeTruthy();
    expect(screen.getByText('tabs')).toBeTruthy();
    expect(screen.getByText('Where the jobs are', { selector: 'h2' })).toBeTruthy();
    expect(screen.getByText('open tab')).toBeTruthy();
  });
  it('has the switch between the board and the map', () => {
    draw('overview');
    const map = screen.getByRole('button', { name: 'The pool as a map' });
    fireEvent.click(map);
    expect(map.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByText('Where the jobs are', { selector: 'h2' })).toBeNull();
  });
  it('draws only the open tab on the other tabs', () => {
    draw('jobs');
    expect(screen.queryByRole('button', { name: 'The pool as a map' })).toBeNull();
    expect(screen.getByText('open tab')).toBeTruthy();
  });
});
