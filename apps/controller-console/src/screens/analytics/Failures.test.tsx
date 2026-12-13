// Run failures (CRSP746): workflows ranked by the share of runs that failed, the flake rate per day. No filter row;
// the page follows `?days=`.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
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
    ).toBe('/runs/8141');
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

  it('has no range control of its own and follows ?days=', async () => {
    const api = jobsApi().on('GET', PATH, { ...answer, days: 30 });
    renderApp(api, '/analytics/failures?days=30');
    await screen.findByRole('region', { name: 'Flake rate' });
    expect(api.calls.find((c) => c.path === PATH)?.query.get('days')).toBe('30');
    expect(screen.queryByRole('combobox', { name: 'Range' })).toBeNull();
  });

  it('says how far the history reaches when it is shorter than the range', async () => {
    renderApp(
      jobsApi().on('GET', PATH, { ...answer, covered_days: 9 }),
      '/analytics/failures',
    );
    expect(await screen.findByText('History reaches back 9 of 14 days.')).toBeTruthy();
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
    expect(failedRunsLink(answer.items[0]!)).toBe(
      '/pool/history?show=jobs&q=octo%2Fapp&result=failed',
    );
  });

  const CAUSES = '/api/v1/analytics/failure-causes';
  const causeAnswer = (reruns: object, jobs = 4) => ({
    days: 14,
    total_failed: jobs,
    by_repository: [],
    generated_at: '2026-11-18T12:00:00Z',
    causes: [{ cause: 'flaky', jobs, share: 1, reruns }],
  });

  it('shows what happened when failed jobs were run again', async () => {
    renderApp(
      jobsApi()
        .on('GET', PATH, answer)
        .on(
          'GET',
          CAUSES,
          causeAnswer({
            failed_rerun: 3,
            rerun_passed: 2,
            last_result: 'passed',
            last_at: '2026-11-18T10:05:00Z',
          }),
        ),
      '/analytics/failures',
    );
    const pane = await screen.findByRole('region', { name: 'Passed on a re-run' });
    expect(
      within(pane).getByText('2 of 3 passed on a re-run, last passed 18 Nov, 10:05'),
    ).toBeTruthy();
    expect(within(pane).getByText('A flaky test')).toBeTruthy();
  });

  it('shows no re-run pane when no failed job was run again', async () => {
    renderApp(
      jobsApi()
        .on('GET', PATH, answer)
        .on('GET', CAUSES, causeAnswer({ failed_rerun: 0, rerun_passed: 0 })),
      '/analytics/failures',
    );
    await screen.findByRole('region', { name: 'Flake rate' });
    await waitFor(() =>
      expect(screen.queryByText(/\d+ of \d+ passed on a re-run/)).toBeNull(),
    );
    expect(screen.queryByRole('region', { name: 'Passed on a re-run' })).toBeNull();
  });

  it('leaves the last re-run out when the controller names none', async () => {
    renderApp(
      jobsApi()
        .on('GET', PATH, answer)
        .on('GET', CAUSES, causeAnswer({ failed_rerun: 2, rerun_passed: 0 })),
      '/analytics/failures',
    );
    expect(await screen.findByText('0 of 2 passed on a re-run')).toBeTruthy();
  });
});
