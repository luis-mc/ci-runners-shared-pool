// CRSP458: the screens of a real pool agree. One count of "No runner fits" on every screen, routing labels merged
// without regard to case, and no sample data on Analytics > Suggestions when the controller has nothing to say.
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { overview, renderApp, signedIn } from '../../testing/mock';
import { job } from '../../testing/jobsData';
import { labelsInUse } from './poolPanes';
import { mergeLabels, noRunnerFitsCount, poolCounts } from './poolWords';
import { ANALYTICS_WORDS } from '../analytics/analyticsWords';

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

describe('No runner fits: one number', () => {
  it('counts the jobs no runner with their labels exists for, not the one on a machine that is not taking jobs', () => {
    expect(noRunnerFitsCount(queued)).toBe(2);
    expect(poolCounts({ running: [], queued, queued_count: 5 }).noRunner).toBe(2);
  });

  it('shows the number of jobs no runner fits on the queue analysis', async () => {
    const api = () =>
      signedIn().on('GET', '/api/v1/overview', overview({ queued, queued_count: 5 }));
    renderApp(api(), '/analytics/queue', { stream: false });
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
});

describe('Analytics > Suggestions on a real pool', () => {
  it('shows the empty state, and no sample names, when the controller has no findings', async () => {
    const api = signedIn()
      .on('GET', '/api/v1/insights/findings', { items: [] })
      .on('GET', '/api/v1/insights/summary', { open: 0, minutes_saved_week: 0 })
      .on('GET', '/api/v1/insights/digests', { items: [] });
    renderApp(api, '/analytics/suggestions');
    const region = await screen.findByRole('region', { name: 'Suggestions' });
    expect(await within(region).findByText(ANALYTICS_WORDS.noSuggestion)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/octo\/|linux-box/);
  });
});
