// Run elsewhere (owner decision D7): Queue and Running list only jobs crsp can run; a job another runner runs has
// its own filter naming the runner and labels. The API has no runner_origin filter, so the browser filters.
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp as baseRenderApp } from '../../testing/mock';
import { job, jobsApi } from '../../testing/jobsData';

// LOOK94: Terminal lists one row per job; this file tests the list of runs the other layouts keep.
const renderApp: typeof baseRenderApp = (api, path, opts = {}) =>
  baseRenderApp(api, path, { layout: 'neon', ...opts });

afterEach(cleanup);

const queued = [
  job({
    id: 1,
    run_id: 200,
    state: 'queued',
    job_name: 'mine',
    runner: undefined,
    queue_position: 1,
  }),
  job({
    id: 2,
    run_id: 201,
    state: 'queued',
    job_name: 'theirs',
    runner: undefined,
    queue_position: 2,
    runner_origin: 'other',
    runner_name: 'old-pool-3',
    runner_group: 'legacy',
    runner_labels: ['self-hosted', 'old'],
  }),
];

describe('Run elsewhere', () => {
  it('lists them in their own tab with runner, group and labels', async () => {
    renderApp(jobsApi({ jobs: queued }), '/analytics/elsewhere');
    await screen.findByText('theirs');
    expect(screen.queryByText('mine')).toBeNull();
    // LOOK65: a plain table, as the approved prototype shows it.
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Job',
      'Repository',
      'Runner',
      'Took',
      'Result',
    ]);
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(
      screen.getByText(/old-pool-3 \(group legacy; labels self-hosted, old\)/),
    ).toBeTruthy();
  });

  it('says so when nothing runs elsewhere', async () => {
    renderApp(jobsApi({ jobs: [] }), '/analytics/elsewhere');
    expect(await screen.findByText('No job runs on another runner.')).toBeTruthy();
  });
});
