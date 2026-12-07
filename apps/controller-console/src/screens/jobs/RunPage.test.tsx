// The console features of the run page (CRSP736): the CRSP run page keeps them in its folded More section, the same parts as
// before (what went wrong, why it waits, annotations, artifacts, attempts, the checks of the commit) and its Re-run dialog.
// The page's own layout (facts, timeline, Cancel run) is tested in `crsp/pool/run/RunPage.test.tsx`.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp } from '../../testing/mock';
import { job, jobsApi, runItem, type RunItem } from '../../testing/jobsData';

afterEach(cleanup);

const failedRun = (over: Partial<RunItem> = {}): RunItem =>
  runItem({
    title: 'Add import dates (#412)',
    actor: 'luis',
    result: 'failure',
    jobs: [
      job({
        id: 11,
        job_name: 'lint',
        node_id: 'lint',
        run_seconds: 50,
      }),
      job({
        id: 12,
        job_name: 'test',
        node_id: 'test',
        needs: ['lint'],
        result: 'failure',
        run_seconds: 72,
        steps_total: 7,
        failed_step: { number: 3, name: 'Unit tests', seconds: 72 },
      }),
      job({
        id: 13,
        job_name: 'build',
        node_id: 'build',
        needs: ['test'],
        result: 'skipped',
        run_seconds: undefined,
      }),
    ],
    edges: [
      ['lint', 'test'],
      ['test', 'build'],
    ],
    critical_path: [],
    ...over,
  });

const withLog = (run: RunItem) =>
  jobsApi({ run })
    .on('GET', '/api/v1/jobs/:jobId/log', () => ({
      available: true,
      step: 3,
      steps: [{ number: 3, name: 'Unit tests', state: 'failed' }],
      lines: [
        { n: 1, kind: 'command', text: 'pnpm test' },
        { n: 2, kind: 'plain', text: 'running 12 tests' },
        { n: 3, kind: 'error', text: 'Error: expected 3 to equal 4' },
      ],
    }))
    .on('GET', '/api/v1/runs/:runId/annotations', () => ({
      available: true,
      items: [
        {
          level: 'error',
          message: 'expected 3 to equal 4',
          path: 'src/sum.test.ts',
          start_line: 9,
          job_id: 12,
          job_name: 'test',
        },
        {
          level: 'warning',
          message: 'slow test',
          path: 'src/sum.test.ts',
          start_line: 2,
        },
      ],
    }))
    .on('GET', '/api/v1/runs/:runId/artifacts', () => ({
      available: true,
      items: [
        {
          id: '5',
          name: 'coverage',
          size_bytes: 2048,
          expired: false,
          expires_at: '2026-12-01T00:00:00Z',
          download_url: '/api/v1/runs/100/artifacts/5/download',
        },
      ],
    }));

/** The More section is folded: press it, then read the part inside. */
async function openMore() {
  const more = await screen.findByRole('region', { name: 'More' });
  fireEvent.click(within(more).getByText('More'));
  return more;
}

describe('Run page, More', () => {
  it('puts the failure first: the failed step, the error lines and the last lines of the step', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    expect(await screen.findByText(/failed at step 3, Unit tests/)).toBeTruthy();
    const more = await openMore();
    const pane = await within(more).findByRole('region', { name: 'What went wrong' });
    expect(
      within(pane).getAllByText('Error: expected 3 to equal 4').length,
    ).toBeGreaterThan(0);
    expect(within(pane).getByText('Last 3 lines of the step')).toBeTruthy();
  });

  it('says what the run waits for and why a job waits', async () => {
    const run = runItem({
      state: 'running',
      result: undefined,
      completed_at: undefined,
      jobs: [
        job({
          id: 21,
          job_name: 'deploy',
          node_id: 'deploy',
          state: 'queued',
          result: undefined,
          wait_reason: 'reviewer',
          wait_detail: { reviewers: ['ops'], environment: 'production' },
        }),
        job({
          id: 22,
          job_name: 'smoke',
          node_id: 'smoke',
          state: 'queued',
          result: undefined,
          needs: ['deploy'],
        }),
      ],
      edges: [['deploy', 'smoke']],
      critical_path: [],
    });
    renderApp(jobsApi({ run }), '/runs/100');
    await openMore();
    expect(
      await screen.findByText(
        '1 job waits, for 1 reason. Each job below says why and what to do.',
      ),
    ).toBeTruthy();
  });

  it('opens the Re-run dialog and asks GitHub for the failed jobs', async () => {
    const api = withLog(failedRun()).on('POST', '/api/v1/runs/:runId/rerun', () => ({
      accepted: true,
      attempt: 2,
    }));
    renderApp(api, '/runs/100');
    fireEvent.click(await screen.findByRole('button', { name: 'Re-run 1 failed job' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Re-run 1 failed job' }));
    await waitFor(() =>
      expect(api.calls.some((c) => c.path === '/api/v1/runs/100/rerun')).toBe(true),
    );
    expect(await screen.findByText(/Attempt 2 asked/)).toBeTruthy();
  });

  it('groups the annotations by file and lists the artifacts with a Download', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    await openMore();
    const ann = await screen.findByRole('region', { name: 'Annotations' });
    expect(
      await within(ann).findByText('1 error, 1 warning, 0 notices in 1 file'),
    ).toBeTruthy();
    expect(within(ann).getByText('src/sum.test.ts')).toBeTruthy();
    const art = await screen.findByRole('region', { name: 'Artifacts' });
    expect(await within(art).findByText('coverage (2.0 KB)')).toBeTruthy();
  });

  it('says annotations are not available when GitHub has not let crsp read them', async () => {
    const api = jobsApi({ run: runItem() }).on(
      'GET',
      '/api/v1/runs/:runId/annotations',
      () => ({ available: false, items: [], missing_permission: 'checks_read' }),
    );
    renderApp(api, '/runs/100');
    await openMore();
    expect(
      await screen.findByText(
        'Annotations are not available: GitHub has not let crsp read them.',
      ),
    ).toBeTruthy();
  });

  it('reads the attempt asked for, and links earlier attempts', async () => {
    const api = jobsApi({ run: runItem({ attempt: 2, attempts: [1, 2] }) });
    renderApp(api, '/runs/100?attempt=2');
    await openMore();
    const call = api.calls.find((c) => c.path === '/api/v1/runs/100');
    expect(call?.query.get('attempt')).toBe('2');
    const earlier = await screen.findByRole('link', { name: 'attempt 1' });
    expect(earlier.getAttribute('href')).toBe('/runs/100?attempt=1');
    expect(screen.getByRole('tab', { name: 'Attempt 2' })).toBeTruthy();
  });

  it('links to the checks of the commit', async () => {
    renderApp(jobsApi({ run: runItem() }), '/runs/100');
    await openMore();
    const link = await screen.findByRole('link', { name: 'all checks of a1b2c3d' });
    expect(link.getAttribute('href')).toBe(
      '/runs/checks/a1b2c3d4e5f6?repository=octo%2Fapp',
    );
  });

  it('says it could not load the run, with Try again', async () => {
    const api = jobsApi().on(
      'GET',
      '/api/v1/runs/:runId',
      apiError(404, 'not_found', 'No such run.'),
    );
    renderApp(api, '/runs/9');
    expect(await screen.findByText(/Could not load the run/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});
