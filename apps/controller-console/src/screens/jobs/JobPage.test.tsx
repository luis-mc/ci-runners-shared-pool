// The job page is the job panel of the run page (`/runs/<run>/jobs/<job>`, LOOK349, LOOK350). Its own screen tests live in
// `crsp/pool/run/RunPage.test.tsx`; this file keeps the words of a job (the seven reasons a job waits and their one next
// action, the log lines) and the three things the page does that the old Job page did: Re-run, See it on GitHub, the log.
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
  path = '/runs/100/jobs/12',
  run = runItem(),
) =>
  renderApp(
    jobsApi({ detail, run }).on('GET', '/api/v1/jobs/:jobId/log', log as never),
    path,
  );

describe('Job on the run page', () => {
  it('offers Re-run once the job ended and opens the dialog', async () => {
    open(failed());
    fireEvent.click(await screen.findByRole('button', { name: /^Re-run/ }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('opens the run on GitHub', async () => {
    open(jobDetail());
    const a = await screen.findByRole('button', { name: 'See it on GitHub' });
    expect(a.getAttribute('href')).toMatch(
      /^https:\/\/github\.com\/octo\/app\/actions\/runs\/\d+/,
    );
  });

  it('shows the Steps of the job and the lines of its failed step', async () => {
    open(failed());
    expect(await screen.findByRole('tab', { name: 'Steps' })).toBeTruthy();
    expect(await screen.findByText('2 tests failed')).toBeTruthy();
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
