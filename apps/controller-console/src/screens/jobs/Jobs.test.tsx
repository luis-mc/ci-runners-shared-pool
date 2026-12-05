// CRSP521 (owner decision 2 Dec 2026): Pool > Jobs is one list of runs, one row each, with a Result filter, the jobs of
// a run in one line, and Details that opens the run's own page. No side card, no Jobs/Runs switch. Fed by the mocked
// Jobs API; no fake data reaches the console.
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { apiError, renderApp as baseRenderApp } from '../../testing/mock';
import { job, jobsApi, runItem, runSummary } from '../../testing/jobsData';

// LOOK94: Terminal lists one row per job; this file tests the list of runs the other layouts keep (Neon: no page of its own).
const renderApp: typeof baseRenderApp = (api, path, opts = {}) =>
  baseRenderApp(api, path, { layout: 'neon', ...opts });

afterEach(cleanup);

const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

const queued = (id: number, place: number, over: Parameters<typeof job>[0] = {}) =>
  job({
    id,
    run_id: 200,
    state: 'queued',
    result: undefined,
    job_name: `e2e-${id}`,
    queued_at: ago(125_000),
    created_at: ago(125_000),
    started_at: undefined,
    completed_at: undefined,
    run_seconds: undefined,
    runner: undefined,
    wait_reason: 'free_slot',
    wait_text: 'waits for a free slot on build-1',
    queue_position: place,
    queue_eta: { p50: 300, lo: 240, hi: 420 },
    ...over,
  });

describe('the list of runs', () => {
  it('has one title line that tells a run from a job, no Jobs/Runs switch and no side card', async () => {
    renderApp(jobsApi({ runs: [runSummary()] }), '/pool/jobs');
    await screen.findByRole('table', { name: 'All runs' });
    expect(
      screen.getByText(
        'A run is one workflow on a commit. A job is one piece of it that a runner takes.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Runs' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Why' })).toBeNull();
    expect(screen.queryByRole('region', { name: /details/i })).toBeNull();
  });

  it('shows a passed run: result, when it started, its jobs and its attempt', async () => {
    renderApp(jobsApi({ runs: [runSummary()] }), '/pool/jobs?state=success');
    const table = await screen.findByRole('table', { name: 'Passed runs' });
    expect(within(table).getByText('success')).toBeTruthy();
    expect(within(table).queryByText('8 min')).toBeNull(); // Took is on the Run page, not a column here (CRSP557)
    expect(within(table).getByText('3 jobs: 3 passed, attempt 1')).toBeTruthy();
    expect(within(table).getByText(/, push$/)).toBeTruthy(); // Trigger, in the branch cell
    expect(within(table).getByText(/^18 Nov \d\d:\d\d, \d+ d ago$/)).toBeTruthy(); // Started
    expect(within(table).getByRole('button', { name: /^Details: / })).toBeTruthy();
  });

  it('shows a failed run and a run with mixed job results, in the words of the app', async () => {
    renderApp(
      jobsApi({
        runs: [
          runSummary({
            id: 101,
            result: 'failure',
            jobs_total: 3,
            jobs_done: 3,
            jobs_passed: 1,
            jobs_failed: 1,
            jobs_skipped: 1,
          }),
          runSummary({ id: 102, result: 'cancelled', jobs_cancelled: 3, jobs_passed: 0 }),
        ],
      }),
      '/pool/jobs',
    );
    const table = await screen.findByRole('table', { name: 'All runs' });
    expect(within(table).getByText('failure')).toBeTruthy();
    expect(
      within(table).getByText('3 jobs: 1 passed, 1 failed, 1 skipped, attempt 1'),
    ).toBeTruthy();
    expect(within(table).getByText('cancelled')).toBeTruthy();
    expect(within(table).getByText('3 jobs: 3 cancelled, attempt 1')).toBeTruthy();
  });

  it('shows a run with two attempts as one row, "attempt 2"', async () => {
    renderApp(
      jobsApi({ runs: [runSummary({ id: 100, attempt: 2, attempts: [1, 2] })] }),
      '/pool/jobs',
    );
    const table = await screen.findByRole('table', { name: 'All runs' });
    expect(within(table).getAllByRole('row')).toHaveLength(2); // the head and one run
    expect(within(table).getByText(/, attempt 2$/)).toBeTruthy();
  });

  it('says "jobs not known" with the reason for a run whose jobs the controller never saw', async () => {
    renderApp(
      jobsApi({ runs: [runSummary({ jobs_total: 0, jobs_done: 0 })] }),
      '/pool/jobs',
    );
    const table = await screen.findByRole('table', { name: 'All runs' });
    expect(
      within(table).getByText('jobs not known: crsp did not see them, attempt 1'),
    ).toBeTruthy();
    expect(within(table).queryByText(/0 jobs/)).toBeNull();
    expect(within(table).queryByText('not yet')).toBeNull();
  });

  it('says when a finished run has no start time, never "not yet"', async () => {
    renderApp(
      jobsApi({
        runs: [
          runSummary({
            started_at: undefined,
            created_at: undefined,
            completed_at: undefined,
            total_seconds: undefined,
          }),
        ],
      }),
      '/pool/jobs',
    );
    const table = await screen.findByRole('table', { name: 'All runs' });
    expect(within(table).getAllByText(/^not known/).length).toBeGreaterThan(0);
    expect(within(table).queryByText('not yet')).toBeNull();
  });

  it('keeps waiting first, then running, then the latest finished', async () => {
    renderApp(
      jobsApi({
        jobs: [queued(1, 1)],
        runs: [
          runSummary({ id: 300, state: 'done' }),
          runSummary({
            id: 301,
            state: 'running',
            result: undefined,
            completed_at: undefined,
          }),
        ],
      }),
      '/pool/jobs',
    );
    const table = await screen.findByRole('table', { name: 'All runs' });
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(4));
    const links = within(table).getAllByRole('link');
    const ids = links.map((l) => l.getAttribute('href') ?? '');
    expect(ids[0]).toContain('/pool/runs/200');
    expect(ids[1]).toContain('/pool/runs/301');
    expect(ids[2]).toContain('/pool/runs/300');
  });
});

describe('the waiting runs', () => {
  it('shows one row for a run, since when it waits, and what it waits for on its own line', async () => {
    renderApp(jobsApi({ jobs: [queued(1, 1), queued(2, 2)] }), '/pool/jobs?state=queued');
    const table = await screen.findByRole('table', { name: 'Waiting runs' });
    expect(within(table).getAllByRole('row')).toHaveLength(2); // the head and one row for the run
    expect(
      within(table).getByText(
        /^since (Today|Yesterday|\d\d? \w{3}) \d\d:\d\d, 2 min ago$/,
      ),
    ).toBeTruthy();
    expect(within(table).queryByText('waiting for 2 min 5 s')).toBeNull(); // the time is on the Run page (CRSP557)
    expect(within(table).getByText('waits for a slot')).toBeTruthy();
  });

  it('says so when nothing waits', async () => {
    renderApp(jobsApi(), '/pool/jobs?state=queued');
    expect(
      await screen.findByText('Nothing is waiting. Every job has a slot.'),
    ).toBeTruthy();
  });

  it('says it could not load, with Try again', async () => {
    const api = jobsApi().on(
      'GET',
      '/api/v1/jobs',
      apiError(500, 'internal', 'The store is busy.'),
    );
    renderApp(api, '/pool/jobs?state=queued');
    expect(await screen.findByText(/Could not load the waiting runs/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
});

describe('the running runs', () => {
  it('shows a run in progress with how long it has run and how its jobs stand', async () => {
    renderApp(
      jobsApi({
        runs: [
          runSummary({
            id: 300,
            state: 'running',
            result: undefined,
            jobs_done: 2,
            jobs_passed: 2,
            jobs_total: 4,
            completed_at: undefined,
            total_seconds: undefined,
            created_at: ago(90_000),
            started_at: ago(80_000),
          }),
        ],
      }),
      '/pool/jobs?state=running',
    );
    const table = await screen.findByRole('table', { name: 'Running runs' });
    expect(within(table).getByText('running')).toBeTruthy();
    expect(
      within(table).getByText('4 jobs: 2 passed, 2 not finished, attempt 1'),
    ).toBeTruthy();
    expect(within(table).queryByText('1 min 30 s so far')).toBeNull(); // the time is on the Run page (CRSP557)
  });

  it('says so when no run is in progress', async () => {
    renderApp(jobsApi(), '/pool/jobs?state=running');
    expect(await screen.findByText('No run is in progress.')).toBeTruthy();
  });
});

describe('the Result filter', () => {
  it('offers All, Waiting, Running, Passed, Failed and Cancelled and asks for the result chosen', async () => {
    const api = jobsApi({
      runs: [
        runSummary({ id: 1, result: 'success' }),
        runSummary({ id: 2, result: 'failure', jobs_failed: 1 }),
      ],
    });
    renderApp(api, '/pool/jobs');
    await screen.findByRole('table', { name: 'All runs' });
    const group = screen.getByRole('group', { name: 'Result' });
    for (const w of ['All', 'Waiting', 'Running', 'Passed', 'Failed', 'Cancelled'])
      expect(within(group).getByRole('button', { name: w })).toBeTruthy();
    fireEvent.click(within(group).getByRole('button', { name: 'Failed' }));
    const table = await screen.findByRole('table', { name: 'Failed runs' });
    expect(within(table).getAllByRole('row')).toHaveLength(2);
    expect(
      api.calls.some(
        (c) => c.path === '/api/v1/runs' && c.query.get('result') === 'failure',
      ),
    ).toBe(true);
  });

  it('still takes the old address with state=done', async () => {
    renderApp(jobsApi({ runs: [runSummary()] }), '/pool/jobs?state=done');
    expect(await screen.findByRole('table', { name: 'Done runs' })).toBeTruthy();
  });
});

describe('finished runs', () => {
  const many = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      runSummary({ id: 1000 + i, completed_at: '2026-11-18T09:08:00Z' }),
    );

  it('asks for the list once, not on every render', async () => {
    const api = jobsApi({ runs: [runSummary()] });
    renderApp(api, '/pool/jobs?state=done');
    await screen.findByRole('table', { name: 'Done runs' });
    await act(async () => {});
    expect(api.count('GET', '/api/v1/runs')).toBe(1);
  });

  it('says how many it shows and what is kept', async () => {
    renderApp(jobsApi({ runs: [runSummary()] }), '/pool/jobs?state=done');
    await screen.findByRole('table', { name: 'Done runs' });
    expect(
      screen.getByText(/Showing 1 of 1 finished runs in the last 90 days/),
    ).toBeTruthy();
    expect(
      screen.getByText(/crsp keeps steps for 30 days, jobs for 90 days/),
    ).toBeTruthy();
  });

  it('shows 25 first and adds 25 a time, up to 100', async () => {
    renderApp(jobsApi({ runs: many(120) }), '/pool/jobs?state=done');
    await screen.findByText(/Showing 25 of 120 finished runs/);
    fireEvent.click(screen.getByRole('button', { name: 'Show 25 more' }));
    await screen.findByText(/Showing 50 of 120 finished runs/);
    for (let n = 75; n <= 100; n += 25) {
      fireEvent.click(screen.getByRole('button', { name: 'Show 25 more' }));
      await screen.findByText(new RegExp(`Showing ${n} of 120 finished runs`));
    }
    expect(screen.queryByRole('button', { name: 'Show 25 more' })).toBeNull();
    expect(screen.getByText(/A page holds at most 100/)).toBeTruthy();
  });

  it('asks for the range chosen, as a from date', async () => {
    const api = jobsApi({ runs: [runSummary()] });
    renderApp(api, '/pool/jobs?state=done');
    await screen.findByRole('table', { name: 'Done runs' });
    fireEvent.change(screen.getByLabelText('Range'), { target: { value: '7' } });
    await waitFor(() => {
      const last = api.calls.filter((c) => c.path === '/api/v1/runs').at(-1);
      const from = Date.parse(last?.query.get('from') ?? '');
      expect(Date.now() - from).toBeLessThan(7.1 * 86_400_000);
    });
  });

  it('filters by repository name from the address', async () => {
    const api = jobsApi({ runs: [runSummary()] });
    renderApp(api, '/pool/jobs?state=done&repository=octo%2Fapp');
    await screen.findByRole('table', { name: 'Done runs' });
    expect(
      screen.getByText('Showing only what belongs to repository octo/app.'),
    ).toBeTruthy();
    expect(
      api.calls.some(
        (c) => c.path === '/api/v1/runs' && c.query.get('repository_id') === '7',
      ),
    ).toBe(true);
  });

  it('says a repository that is not listed has no run', async () => {
    renderApp(jobsApi(), '/pool/jobs?state=done&repository=nobody%2Fnothing');
    expect(await screen.findByText(/is not on the list of repositories/)).toBeTruthy();
  });

  it('says so when there are no finished runs yet', async () => {
    renderApp(jobsApi(), '/pool/jobs?state=done');
    expect(await screen.findByText(/No finished runs yet/)).toBeTruthy();
  });

  it('exports the runs as a file made here', async () => {
    const api = jobsApi({ runs: [runSummary()] });
    renderApp(api, '/pool/jobs?state=done');
    await screen.findByRole('table', { name: 'Done runs' });
    URL.createObjectURL = () => 'blob:x';
    URL.revokeObjectURL = () => undefined;
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    await waitFor(() => expect(api.count('GET', '/api/v1/runs')).toBeGreaterThan(1));
  });
});

describe('Details', () => {
  it('goes to the run page, which lists the jobs, and its back link keeps the filters', async () => {
    renderApp(
      jobsApi({ runs: [runSummary()], run: runItem() }),
      '/pool/jobs?state=success&days=30',
    );
    const table = await screen.findByRole('table', { name: 'Passed runs' });
    fireEvent.click(within(table).getByRole('button', { name: /^Details: / }));
    expect(await screen.findByRole('region', { name: 'Job graph' })).toBeTruthy();
    const jobs = await screen.findByRole('table', { name: 'Jobs of run 100' });
    expect(within(jobs).getByText('Result')).toBeTruthy();
    expect(within(jobs).getByText('Runner and machine')).toBeTruthy();
    const back = screen.getAllByRole('link', { name: 'Jobs' })[0] as HTMLAnchorElement;
    expect(back.getAttribute('href')).toBe('/pool/jobs?state=success&days=30');
    fireEvent.click(back);
    expect(await screen.findByRole('table', { name: 'Passed runs' })).toBeTruthy();
  });
});
