// The console features of the job page (CRSP736): the failure first, the log from GitHub (and "The log is ready when the job
// ends" while it runs, Q-X6), the one primary action per state, and, in the folded More section, the seven reasons a job waits
// with their one next action, the job card and the size line of CPU and memory. The page's own layout (facts, Prev and Next
// job, timeline, one lazy log) is tested in `crsp/pool/job/JobPage.test.tsx`.
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../testing/mock';
import {
  jobDetail,
  jobsApi,
  runItem,
  type JobDetail,
  type RunItem,
} from '../../testing/jobsData';
import { betterSize, lineKind, SIZES, waitId, WAITS } from './jobWords';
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
  run: RunItem = runItem(),
  path = '/jobs/12',
) =>
  renderApp(
    jobsApi({ detail, run }).on('GET', '/api/v1/jobs/:jobId/log', log as never),
    path,
  );

/** The More section is folded: press it, then read the part inside. */
async function openMore() {
  const more = await screen.findByRole('region', { name: 'More' });
  fireEvent.click(within(more).getByText('More'));
  return more;
}

describe('Job page', () => {
  it('names the job, says where it ran and shows the job card', async () => {
    open(jobDetail());
    expect(await screen.findByRole('heading', { level: 1, name: 'test' })).toBeTruthy();
    expect(await screen.findByText(/Job in/)).toBeTruthy();
    const more = await openMore();
    expect(within(more).getByText('Runs on')).toBeTruthy();
    expect(within(more).getByText(/build-1/)).toBeTruthy();
    expect(within(more).getByText('Start to end')).toBeTruthy();
  });

  it('puts the failure first: the failed step and its first error line', async () => {
    open(failed());
    expect(await screen.findByText(/failed at step 2, Unit tests/)).toBeTruthy();
    expect(
      (await screen.findAllByText(/Error: expected 3 got 4/)).length,
    ).toBeGreaterThan(0);
  });

  it('draws the log of the failed step', async () => {
    open(failed());
    expect(await screen.findByText('2 tests failed')).toBeTruthy();
  });

  it('says the log is ready when the job ends while it runs (Q-X6)', async () => {
    open(
      jobDetail({ state: 'running', result: undefined }),
      { available: false, reason: 'running', steps: [], lines: [] },
      runItem({ state: 'running', result: undefined, completed_at: undefined }),
    );
    expect(await screen.findByText('The log is ready when the job ends.')).toBeTruthy();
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
    const a = await screen.findByRole('button', { name: /See it on GitHub/ });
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
    await openMore();
    const why = await screen.findByRole('region', { name: 'Why it waits' });
    expect(within(why).getByText('Waits for approval')).toBeTruthy();
    expect(within(why).getByText('Approve on GitHub')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Approve on GitHub' })).toBeTruthy();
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
    expect(go).toEqual(['/pool/runners', '/runs/8142', '/pool/machines/winbuild']);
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
    await openMore();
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
    await openMore();
    expect(
      await screen.findByText('Not queued yet. It queues when build and lint finish.'),
    ).toBeTruthy();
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

  it('says which size fits a job better, from its CPU and memory peaks', () => {
    const [small, medium, , xl] = SIZES;
    expect(betterSize(medium, 20, 30)?.to).toBe(small);
    expect(betterSize(medium, 95, 50)?.to.label).toBe('large');
    expect(betterSize(medium, 60, 60)).toBeUndefined();
    expect(betterSize(small, 10, 10)).toBeUndefined();
    expect(betterSize(xl, 99, 99)).toBeUndefined();
  });

  it('reads progress and debug lines as noise and an error mark as error', () => {
    expect(lineKind('plain', '##[debug]x')).toBe('debug');
    expect(lineKind('plain', 'Receiving objects: 40%')).toBe('noise');
    expect(lineKind('error', 'boom')).toBe('error');
    expect(lineKind('warning', 'hmm')).toBe('warn');
  });
});
