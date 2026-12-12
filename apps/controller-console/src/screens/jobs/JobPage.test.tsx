// The job page (port LOOK179, prototype `Job7Screen`): the result line, the failure first with a link to its error line,
// the seven reasons a job waits and their one next action, the job card, the log from GitHub (and "The log is ready when
// the job ends" while it runs, Q-X6), the size line of CPU and memory, and the one primary action per state.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../testing/mock';
import { jobDetail, jobsApi, runItem, type JobDetail } from '../../testing/jobsData';
import { lineKind, waitId, WAITS } from './jobWords';
import { waitAction } from './WhyItWaits';

afterEach(cleanup);

const STEPS = [
  { number: 1, name: 'Set up job', state: 'passed', lines: 1, seconds: 10 },
  { number: 2, name: 'Unit tests', state: 'failed', lines: 3, seconds: 64 },
];
const BY_STEP: Record<number, unknown[]> = {
  1: [{ n: 1, text: 'Current runner version', kind: 'plain' }],
  2: [
    { n: 1, text: 'RUN npm test', kind: 'command' },
    { n: 2, text: '2 tests failed', kind: 'plain' },
    { n: 3, text: 'Error: expected 3 got 4', kind: 'error' },
  ],
};
/** What the controller answers: the step list, and the lines of the step asked for (the failed one by default). */
const LOG = (c: { query: URLSearchParams }) => {
  const step = Number(c.query.get('step') ?? 2);
  return { available: true, step, steps: STEPS, lines: BY_STEP[step] ?? [] };
};

const failed = (over: Partial<JobDetail> = {}) =>
  jobDetail({
    result: 'failure',
    steps: [
      {
        number: 1,
        name: 'Set up job',
        state: 'done',
        result: 'success',
        run_seconds: 10,
      },
      {
        number: 2,
        name: 'Unit tests',
        state: 'done',
        result: 'failure',
        run_seconds: 64,
      },
    ],
    ...over,
  });

const open = (
  detail: JobDetail,
  log: unknown = LOG,
  path = '/jobs/12',
  run = runItem(),
) =>
  renderApp(
    jobsApi({ detail, run }).on('GET', '/api/v1/jobs/:jobId/log', log as never),
    path,
  );

describe('Job page', () => {
  it('names the job, says where it ran and shows the job card', async () => {
    open(jobDetail());
    expect(await screen.findByRole('heading', { level: 1, name: 'test' })).toBeTruthy();
    // CRSP738: the line under the title is made of links (repository, run, branch, commit), so it is matched on its text.
    // It names the repository by its short name and the run by its number and workflow. CRSP767: the run number comes
    // with the run (never the run id), so the line is awaited until the run has loaded.
    const lead = (re: RegExp) =>
      screen.findByText((_, el) => el?.tagName === 'P' && re.test(el.textContent ?? ''));
    expect(
      await lead(/^Job in app #100 ci\.yml · OPS34-jobs-section.*· commit a1b2c3d/),
    ).toBeTruthy();
    // CRSP738: the job card is the body of the folded More section (a <details>; the summary opens it).
    fireEvent.click(screen.getByText('More', { selector: 'summary' }));
    const card = screen.getByRole('region', { name: 'More' });
    expect(within(card).getByText('Runs on')).toBeTruthy();
    expect(within(card).getByText(/build-1/)).toBeTruthy();
    expect(within(card).getByText('Start to end')).toBeTruthy();
  });

  it('puts the failure first: the failed step, its first error line and a link to it', async () => {
    open(failed());
    // D368: the failure line of today's job page: "This job failed at step 2, Unit tests. Error: ...".
    expect(
      await screen.findByText(
        (_, el) =>
          el?.tagName === 'SPAN' &&
          /^This job failed at step 2, Unit tests\. Error: expected 3 got 4/.test(
            el.textContent ?? '',
          ),
      ),
    ).toBeTruthy();
    expect(await screen.findByText('Failed step')).toBeTruthy();
    expect(screen.getByText('2 of 2, Unit tests')).toBeTruthy();
    // The log line of the error is a link to its line in the log.
    expect(
      (await screen.findByRole('link', { name: 'Line 3' })).getAttribute('href'),
    ).toBe('#step:2:3');
  });

  it('draws the log of every step with its failed step open', async () => {
    open(failed());
    // LOOK349: the steps of the job are the "Steps" region of the job page (one timeline with the log under each row).
    expect(await screen.findByRole('region', { name: 'Steps' })).toBeTruthy();
    expect(await screen.findByText('2 tests failed')).toBeTruthy();
  });

  it('says the log is ready when the job ends while it runs (Q-X6)', async () => {
    // CRSP738: Cancel run shows while the RUN goes, so the run of this job is running too.
    open(
      jobDetail({ state: 'running', result: undefined }),
      {
        available: false,
        reason: 'running',
        steps: [],
        lines: [],
      },
      '/jobs/12',
      runItem({ state: 'running', result: undefined, completed_at: undefined }),
    );
    expect(await screen.findByText('The log is ready when the job ends.')).toBeTruthy();
    // CRSP738: the action bar of the CRSP pages says "Cancel run" and "Steps update as the runner reports them."
    expect(screen.getByRole('button', { name: 'Cancel run' })).toBeTruthy();
    expect(screen.getByText('Steps update as the runner reports them.')).toBeTruthy();
  });

  it('offers Re-run this job after the job ended and opens the dialog on this job', async () => {
    open(failed());
    fireEvent.click(await screen.findByRole('button', { name: 'Re-run this job' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('opens the job on GitHub', async () => {
    open(jobDetail());
    // CRSP738: the GitHub button of the CRSP pages is named "See it on GitHub".
    const a = await screen.findByRole('button', { name: 'See it on GitHub' });
    expect(a.getAttribute('href')).toBe(
      'https://github.com/octo/app/actions/runs/100/job/1',
    );
  });

  it('says why a waiting job waits and offers the one next action', async () => {
    open(
      jobDetail({
        state: 'queued',
        result: undefined,
        wait_reason: 'fork_approval',
        started_at: undefined,
        completed_at: undefined,
      }),
    );
    // CRSP738: why it waits and its one next action are in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    const why = await screen.findByRole('region', { name: 'Why it waits' });
    expect(within(why).getByText('Waits for approval')).toBeTruthy();
    expect(within(why).getByText('Approve on GitHub')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Approve on GitHub' })).toBeTruthy();
    // LOOK306: a job that has not run draws no "No log yet" box; the first row of its Steps says it waits.
    expect(screen.queryByText('No log yet: the job waits for a runner.')).toBeNull();
  });

  it('sends a job with no runner to the runners page, a blocked one to its blocking run, a drained one to its machine', () => {
    const go: string[] = [];
    const base = jobDetail({ state: 'queued', result: undefined });
    const press = (over: Partial<JobDetail>) =>
      waitAction(
        { ...base, ...over },
        undefined,
        () => undefined,
        (to) => go.push(to),
      ).press();
    press({ wait_reason: 'no_runner_with_labels' });
    press({
      wait_reason: 'concurrency',
      wait_detail: { concurrency_group: 'deploy', blocking_run_id: 8142 },
    });
    press({ wait_reason: 'machine_drained', machine_id: 'winbuild' });
    expect(go).toEqual([
      // CRSP738: Setup lives under /pool (serverLinks OLD_TO_NEW: /setup/... to /pool/...).
      '/pool/runners',
      '/runs/8142',
      '/pool/machines/winbuild',
    ]);
  });

  it('opens GitHub for an approval and says so', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const said: string[] = [];
    waitAction(
      jobDetail({ state: 'queued', result: undefined, wait_reason: 'fork_approval' }),
      'https://github.com/octo/app/actions/runs/100',
      (l) => said.push(l),
      () => undefined,
    ).press();
    expect(open).toHaveBeenCalledWith(
      'https://github.com/octo/app/actions/runs/100',
      '_blank',
      'noopener,noreferrer',
    );
    expect(said).toEqual([WAITS.fork_approval.done]);
    open.mockRestore();
  });

  it('says there is nothing to do for a busy pool, and the status line says it was seen', async () => {
    open(jobDetail({ state: 'queued', result: undefined, wait_reason: 'free_slot' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Wait for a slot' }));
    expect(screen.getByText(WAITS.busy.done)).toBeTruthy();
  });

  it('says a job that needs others is not queued yet and goes back to the run', async () => {
    open(
      jobDetail({
        state: 'queued',
        result: undefined,
        wait_reason: undefined,
        needs: ['build', 'lint'],
      }),
    );
    // CRSP738: the note is in the folded More section (the summary opens it).
    fireEvent.click(await screen.findByText('More', { selector: 'summary' }));
    expect(
      await screen.findByText('Not queued yet. It queues when build and lint finish.'),
    ).toBeTruthy();
    // D368: today's page links back to its run in the line under the title and in the crumb.
    expect(screen.getAllByRole('link', { name: '#100 ci.yml' }).length).toBeGreaterThan(
      0,
    );
  });

  it('shows what the job used, as a share of its size', async () => {
    renderApp(
      jobsApi({
        detail: jobDetail({ labels: ['self-hosted', 'crsp-large'] }),
        run: runItem(),
      })
        .on('GET', '/api/v1/jobs/:jobId/log', LOG)
        .on('GET', '/api/v1/jobs/:jobId/resources', {
          samples: [0, 1, 2].map((i) => ({
            at: new Date(Date.parse('2026-11-18T09:00:30Z') + i * 60_000).toISOString(),
            cpu_cores: 0.5,
            memory_bytes: 1_000_000_000,
            known: true,
          })),
          cpu_peak_cores: 0.5,
          memory_peak_bytes: 1_000_000_000,
        }),
      '/jobs/12',
    );
    // D368: today's page shows what the job used as a share of its size (crsp-large: 4 CPU, 8 GB), not a "Fits" sentence.
    expect(await screen.findByText('CPU on average')).toBeTruthy();
    expect((await screen.findAllByText('13%')).length).toBe(2);
  });
});

describe('Job words', () => {
  it('maps every wait reason to one of the seven the page explains', () => {
    expect(waitId('no_runner_with_labels')).toBe('no_runner');
    expect(waitId('machine_drained')).toBe('drained');
    expect(waitId('missing_layer')).toBe('layer');
    expect(waitId('load_over_budget')).toBe('busy');
    expect(Object.keys(WAITS)).toHaveLength(7);
  });

  it('reads progress and debug lines as noise and an error mark as error', () => {
    expect(lineKind('plain', '##[debug]x')).toBe('debug');
    expect(lineKind('plain', 'Receiving objects: 40%')).toBe('noise');
    expect(lineKind('error', 'boom')).toBe('error');
    expect(lineKind('warning', 'hmm')).toBe('warn');
  });
});
