// CRSP529: the shared screens count the same pool the same way. The sample is the shape of the review prototype's
// demo pool (8 running, 1 starting, 11 waiting of which 5 have no runner with the labels and 1 waits on a drained
// machine, one machine Busy): the counts and words below are the prototype's (CRSP555, owner decision 02 Dec).
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { job } from '../../testing/jobsData';
import { machine, overview, renderApp, signedIn } from '../../testing/mock';
import { takingState } from '../machines/MachinePolicy';
import { poolCounts } from './poolWords';

afterEach(cleanup);

const running = Array.from({ length: 8 }, (_, i) =>
  job({ id: 100 + i, state: 'running', started_at: '2026-11-29T14:00:00Z' }),
);
const starting = [job({ id: 120, state: 'running', started_at: undefined })];
const waiting = [
  ...Array.from({ length: 5 }, (_, i) =>
    job({ id: 200 + i, state: 'queued', wait_reason: 'no_runner_with_labels' }),
  ),
  job({ id: 210, state: 'queued', wait_reason: 'machine_drained' }),
  ...Array.from({ length: 5 }, (_, i) =>
    job({ id: 220 + i, state: 'queued', wait_reason: 'free_slot' }),
  ),
].map((j, i) => ({ ...j, queue_position: i + 1 }));
const sample = () =>
  overview({ running: [...running, ...starting], queued: waiting, queued_count: 11 });

describe('pool counts with the prototype sample', () => {
  it('Running does not include a job that has not begun, Starting does', () => {
    const c = poolCounts(sample());
    expect(c.running).toBe(8);
    expect(c.starting).toBe(1);
  });

  it('Queued counts every waiting job, reserved ones too', () => {
    expect(poolCounts(sample()).queued).toBe(11);
  });

  it('No runner fits counts the jobs with no runner carrying the labels: 5, the job on a drained machine is not in it', () => {
    expect(poolCounts(sample()).noRunner).toBe(5);
  });

  it('Now and the queue analysis show the same 11 waiting jobs and 5 that no runner fits', async () => {
    const api = () => signedIn().on('GET', '/api/v1/overview', sample());
    renderApp(api(), '/analytics/queue', { stream: false });
    expect(await screen.findByRole('button', { name: 'No runner fits 5' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^All 11$/ })).toBeTruthy();
  });
});

describe('machine state words (UX-58, machines R5.62)', () => {
  it('a machine that runs jobs says Taking jobs, never Busy (LOOK327)', () => {
    const m = machine({ slots_used: 4, taking: { taking_jobs: true } });
    expect(takingState(m).word).toBe('Taking jobs');
  });

  it('a machine that takes jobs and runs none is Taking jobs', () => {
    const m = machine({ slots_used: 0, taking: { taking_jobs: true } });
    expect(takingState(m).word).toBe('Taking jobs');
  });

  it('a machine that stopped new jobs is Paused, an offline one Offline', () => {
    expect(
      takingState(
        machine({ slots_used: 0, taking: { taking_jobs: false, reason: 'stopped' } }),
      ).word,
    ).toBe('Paused');
    expect(
      takingState(machine({ taking: { taking_jobs: false, reason: 'offline' } })).word,
    ).toBe('Offline');
  });

  it('a load over the budget says Taking jobs too in Setup (LOOK339, D579)', () => {
    const m = machine({ slots_used: 4, taking: { taking_jobs: false, reason: 'busy' } });
    expect(takingState(m).word).toBe('Taking jobs');
  });
});
