// LOOK178 (prototype runs7 `Run7Screen`): the run page. Header and result line, the failure first with its log,
// the jobs (graph and list, problems first), annotations, artifacts, Re-run and Stop, and the folded extras (Q-R6).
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

describe('Run page', () => {
  it('shows the title, the lead, the result line and the crumb; one h1', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    // CRSP738: the title of the CRSP run page is "title · workflow #number · repository".
    expect(await screen.findByText(/Add import dates \(#412\) · ci\.yml/)).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    // CRSP738: the lead is made of links (repository, branch, commit, author), so it is matched on its text.
    expect(
      screen.getByText(
        (_, el) =>
          el?.tagName === 'P' &&
          /^Run of app .*OPS34-jobs-section.* · commit a1b2c3d.* · by luis/.test(
            el.textContent ?? '',
          ),
      ),
    ).toBeTruthy();
    expect(screen.getByText(/1 failed, 1 passed, 1 skipped/)).toBeTruthy();
    // CRSP738: the crumb of the CRSP pages is Pool, Runs, then the run.
    const crumbs = screen.getByRole('navigation', { name: 'You are here' });
    expect(within(crumbs).getByRole('link', { name: 'Runs' })).toBeTruthy();
    expect(await within(crumbs).findByText(/#100 Add import dates/)).toBeTruthy();
    // D368: today's page keeps the event and the starter in its Run facts.
    expect(screen.getByText('push, by luis')).toBeTruthy();
  });

  it('puts the failure first: the failed step, the error lines and a link to the log at the error', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    // CRSP738: the failure line of the CRSP run page reads "test failed at step 3, Unit tests." and then the error line.
    expect(
      await screen.findByText(
        (_, el) =>
          el?.tagName === 'SPAN' &&
          /^test failed at step 3, Unit tests\./.test(el.textContent ?? ''),
      ),
    ).toBeTruthy();
    // CRSP738: What went wrong is in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    // D368: today's page has no "Open the log at the error" link; the failed job opens on its own page.
    const link = screen.getByRole('link', { name: 'Open job page →' });
    expect(link.getAttribute('href')).toBe('/jobs/12');
    const pane = await screen.findByRole('region', { name: 'What went wrong' });
    expect(
      within(pane).getAllByText('Error: expected 3 to equal 4').length,
    ).toBeGreaterThan(0);
    expect(within(pane).getByText('Last 3 lines of the step')).toBeTruthy();
  });

  it('lists the failed job first, with its sentence, and folds the other jobs', async () => {
    renderApp(withLog(failedRun()), '/runs/100');
    // D368: today's page draws the jobs as lines of the "Timeline" region, in the order of the run, each a link to its page.
    const jobs = await screen.findByRole('region', { name: 'Timeline' });
    const lines = within(jobs)
      .getAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]);
    expect(lines).toEqual([
      ['✓lint 50 s', '/jobs/11'],
      ['✕test 1 min 12 s', '/jobs/12'],
      ['○build skipped', '/jobs/13'],
    ]);
    expect(screen.getByText('1 failed, 1 passed, 1 skipped')).toBeTruthy();
  });

  it('says why a job waits and what the run waits for', async () => {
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
    // CRSP738: the banner is in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    expect(
      await screen.findByText(
        '1 job waits, for 1 reason. Each job below says why and what to do.',
      ),
    ).toBeTruthy();
    // D368: today's page says what each job waits for on its timeline line, and the count in the Run facts.
    expect(screen.getByText(/1 waiting, 1 not queued yet/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /deploy waits/ }).getAttribute('href')).toBe(
      '/jobs/21',
    );
    expect(
      screen.getByRole('link', { name: /smoke not queued yet/ }).getAttribute('href'),
    ).toBe('/jobs/22');
  });

  it('offers Stop while the run goes and Re-run when it ended', async () => {
    const live = runItem({
      state: 'running',
      result: undefined,
      completed_at: undefined,
    });
    const { unmount } = renderApp(jobsApi({ run: live }), '/runs/100');
    // CRSP738: the stop button of the CRSP pages is named "Cancel run".
    expect(await screen.findByRole('button', { name: 'Cancel run' })).toBeTruthy();
    expect(screen.getByText('The run is still going.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Re-run/ })).toBeNull();
    unmount();
    cleanup();
    renderApp(withLog(failedRun()), '/runs/100');
    expect(
      await screen.findByRole('button', { name: 'Re-run 1 failed job' }),
    ).toBeTruthy();
    // CRSP738: the status line of the action bar names the failed job; the GitHub button is "See it on GitHub".
    expect(screen.getByText('test failed.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'See it on GitHub' })).toBeTruthy();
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
    // CRSP738: annotations and artifacts are in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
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
    // CRSP738: annotations are in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    expect(
      await screen.findByText(
        'Annotations are not available: GitHub has not let crsp read them.',
      ),
    ).toBeTruthy();
  });

  it('keeps attempts, the timeline and the forecast in one folded pane, and links earlier attempts', async () => {
    const api = jobsApi({ run: runItem({ attempt: 2, attempts: [1, 2] }) });
    renderApp(api, '/runs/100?attempt=2');
    // CRSP738: the jobs of the run are the "Timeline" region; the earlier attempts are in the folded More section.
    await screen.findByRole('region', { name: 'Timeline' });
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    const call = api.calls.find((c) => c.path === '/api/v1/runs/100');
    expect(call?.query.get('attempt')).toBe('2');
    const earlier = screen.getByRole('link', { name: 'attempt 1' });
    expect(earlier.getAttribute('href')).toBe('/runs/100?attempt=1');
    expect(screen.getByText(/Earlier attempts:/)).toBeTruthy();
  });

  it('links to the checks of the commit', async () => {
    renderApp(jobsApi({ run: runItem() }), '/runs/100');
    // CRSP738: the folded section is "More" now (a <details>; the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    const link = screen.getByRole('link', { name: 'all checks of a1b2c3d' });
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

  it('says a run with no jobs has none', async () => {
    renderApp(
      jobsApi({ run: runItem({ jobs: [], edges: [], critical_path: [] }) }),
      '/runs/100',
    );
    // D368: today's page draws no Timeline for a run without jobs.
    expect(await screen.findByText('Every job passed.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Timeline' })).toBeNull();
  });

  it('has no Mission Control board: every layout shows the same page body', async () => {
    renderApp(jobsApi({ run: runItem() }), '/runs/100', { layout: 'neon' });
    // CRSP738: the jobs of the run are the "Timeline" region now.
    expect(await screen.findByRole('region', { name: 'Timeline' })).toBeTruthy();
    expect(screen.queryByText('Where the jobs are')).toBeNull();
  });
});
