// CRSP458: the screens of a real pool agree. One count of "No runner fits" on every screen, routing labels merged
// without regard to case, and no sample data on Analytics > Suggestions when the controller has nothing to say.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { overview, renderApp, signedIn } from '../../testing/mock';
import { job } from '../../testing/jobsData';
import { labelsInUse } from '../overview/OverviewPanes';
import { labelRows } from './PoolOverview';
import { mergeLabels, noRunnerFitsCount, poolCounts } from './poolWords';

afterEach(cleanup);

const queued = [
  job({
    id: 1,
    state: 'queued',
    wait_reason: 'no_runner_with_labels',
    queue_position: 1,
  }),
  job({
    id: 2,
    state: 'queued',
    wait_reason: 'no_runner_with_labels',
    queue_position: 2,
  }),
  job({ id: 3, state: 'queued', wait_reason: 'machine_drained', queue_position: 3 }),
  job({ id: 4, state: 'queued', wait_reason: 'free_slot', queue_position: 4 }),
  job({
    id: 5,
    state: 'queued',
    wait_reason: 'repository_parallel_limit',
    queue_position: 5,
  }),
];

// The live sentence beside the tiles carries the same four counts as the tiles.
const noRunnerShown = (): string =>
  /(\d+) with no runner that fits/.exec(document.body.textContent ?? '')?.[1] ?? 'none';

describe('No runner fits: one number', () => {
  it('counts the jobs no runner with their labels exists for, not the one on a machine that is not taking jobs', () => {
    expect(noRunnerFitsCount(queued)).toBe(2);
    expect(poolCounts({ running: [], queued, queued_count: 5 }).noRunner).toBe(2);
  });

  it('shows the same number on Overview, Pool > Overview and Queue Analysis', async () => {
    const api = () =>
      signedIn().on('GET', '/api/v1/overview', overview({ queued, queued_count: 5 }));
    renderApp(api(), '/', { stream: false });
    await screen.findByRole('region', { name: 'Next to start' });
    expect(noRunnerShown()).toBe('2');
    cleanup();
    renderApp(api(), '/pool', { stream: false });
    await screen.findByRole('region', { name: 'Queue plan' });
    expect(noRunnerShown()).toBe('2');
    cleanup();
    renderApp(api(), '/pool/queue', { stream: false });
    const filter = await screen.findByRole('button', { name: 'No runner fits 2' });
    expect(filter).toBeTruthy();
  });
});

describe('Routing labels ignore case', () => {
  it('lists "linux" and "Linux" once, with the spelling seen first', () => {
    expect(mergeLabels(['Linux', 'x64', 'linux', 'X64'])).toEqual(['Linux', 'x64']);
    expect(
      labelsInUse([{ labels: ['linux'] }, { labels: ['Linux', 'self-hosted'] }]),
    ).toEqual(['linux', 'self-hosted']);
  });

  it('matches the runner that carries the label in another case', () => {
    const rows = labelRows(
      [
        job({ job_name: 'a', labels: ['linux'] }),
        job({ job_name: 'b', labels: ['Linux'] }),
      ],
      [{ name: 'r1', labels: ['LINUX'] } as never],
    );
    expect(rows).toEqual([{ label: 'linux', jobs: ['a', 'b'], runners: ['r1'] }]);
  });
});

describe('Analytics > Suggestions on a real pool', () => {
  it('shows the empty state, and no sample names, when the controller has no findings', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/insights/findings', { items: [] })
      .on('GET', '/api/v1/insights/summary', { open: 0, minutes_saved_week: 0 })
      .on('GET', '/api/v1/insights/digests', { items: [] });
    renderApp(api, '/analytics');
    const region = await screen.findByRole('region', { name: 'Suggestions, best first' });
    expect(
      within(region).getByText('Nothing to do. crsp found no waste in the last 7 days.'),
    ).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/octo\/|linux-box/);
  });
});
