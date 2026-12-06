// Run failures (LOOK183, Q-A12): workflows ranked by the share of runs that failed, the flake rate per day, one range.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp } from '../../testing/mock';
import { jobsApi } from '../../testing/jobsData';
import { failedRunsLink, rankFailures } from './Failures';

afterEach(cleanup);

const PATH = '/api/v1/insights/workflow-failures';
const answer = {
  days: 14,
  covered_days: 14,
  items: [
    { repository: 'octo/app', workflow: 'ci', runs: 40, failed: 4, flaky: 1 },
    {
      repository: 'octo/site',
      workflow: 'deploy',
      runs: 10,
      failed: 5,
      flaky: 2,
      latest_failed_run_id: 8141,
    },
    { repository: 'octo/lib', workflow: 'lint', runs: 20, failed: 0, flaky: 0 },
  ],
  flake_trend: [
    { day: '2026-11-17', value: 0.25 },
    { day: '2026-11-18', value: 0.5 },
  ],
};

describe('Run failures', () => {
  it('ranks the workflows by the share of runs that failed and says which fails most', async () => {
    renderApp(jobsApi().on('GET', PATH, answer), '/analytics/failures');
    const pane = await screen.findByRole('region', { name: 'Failure rate by workflow' });
    const rows = within(pane).getAllByRole('link');
    expect(rows[0]?.textContent).toContain('site · deploy');
    expect(rows[0]?.textContent).toContain('50% failed (5 of 10 runs, 2 flaky)');
    expect(rows).toHaveLength(2);
    expect(
      screen.getByText('site deploy fails most often: 50% of its runs.'),
    ).toBeTruthy();
    expect(
      screen
        .getByRole('button', { name: 'Open the latest failed run' })
        .getAttribute('href'),
    ).toBe('/pool/now/runs/8141');
  });

  it('says how many failures were flaky and draws the flake rate', async () => {
    renderApp(jobsApi().on('GET', PATH, answer), '/analytics/failures');
    await screen.findByRole('region', { name: 'Flake rate' });
    expect(
      screen.getByText(
        'A flaky failure passes on a re-run with no change. 3 of 9 failures were flaky.',
      ),
    ).toBeTruthy();
    expect(screen.getAllByText(/Show as table/i).length).toBeGreaterThan(0);
  });

  it('follows the shared range', async () => {
    const api = jobsApi().on('GET', PATH, answer);
    renderApp(api, '/analytics/failures');
    await screen.findByRole('region', { name: 'Flake rate' });
    expect(api.calls.find((c) => c.path === PATH)?.query.get('days')).toBe('14');
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Range for all of Analytics' })).getByRole(
        'button',
        { name: '30 days' },
      ),
    );
    await waitFor(() =>
      expect(
        api.calls
          .filter((c) => c.path === PATH)
          .at(-1)
          ?.query.get('days'),
      ).toBe('30'),
    );
  });

  it('says so when nothing failed', async () => {
    renderApp(
      jobsApi().on('GET', PATH, { days: 14, covered_days: 14, items: [] }),
      '/analytics/failures',
    );
    expect(await screen.findByText('No workflow failed in this range.')).toBeTruthy();
    expect(screen.getByText('No failures in this range.')).toBeTruthy();
  });

  it('says it could not load the failures', async () => {
    renderApp(
      jobsApi().on('GET', PATH, apiError(500, 'internal', 'busy')),
      '/analytics/failures',
    );
    expect(await screen.findByText(/Could not load the run failures/)).toBeTruthy();
  });

  it('links a bar to the failed runs of that repository in the range', () => {
    expect(rankFailures(answer.items).map((i) => i.workflow)).toEqual(['deploy', 'ci']);
    expect(failedRunsLink(answer.items[0]!, 7)).toBe(
      '/pool/jobs?repository=octo%2Fapp&state=failure&days=7',
    );
  });
});
