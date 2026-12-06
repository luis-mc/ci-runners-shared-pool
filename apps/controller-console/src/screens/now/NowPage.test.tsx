// Now page (LOOK164): idle, busy, failed in the last 15 minutes, finished list, machines fold.
import { ClockProvider } from '@crsp/ui';
import { createApiClient } from '@crsp/contract';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiProvider } from '../../api/api';
import { LiveProvider } from '../../live/LiveProvider';
import { job } from '../../testing/jobsData';
import { FakeEventSource, machine, overview, signedIn } from '../../testing/mock';
import { NowPage } from './NowPage';

afterEach(cleanup);

function show(o: ReturnType<typeof overview>, finished: ReturnType<typeof job>[] = []) {
  const api = signedIn()
    .on('GET', '/api/v1/overview', o)
    .on('GET', '/api/v1/jobs', { items: finished, total: finished.length, stale: {} });
  const client = createApiClient('http://controller.test', api.fetch as typeof fetch);
  return render(
    <MemoryRouter initialEntries={['/pool/now']}>
      <ApiProvider client={client}>
        <LiveProvider factory={(url) => new FakeEventSource(url)}>
          <ClockProvider tickMs={1000}>
            <NowPage />
          </ClockProvider>
        </LiveProvider>
      </ApiProvider>
    </MemoryRouter>,
  );
}

describe('Now page', () => {
  it('idle: one line, no tiles of zero, then the machines fold', async () => {
    show(
      overview({
        machines: [
          machine({ name: 'build-1', slots_used: 0 }),
          machine({ id: 'm2', name: 'mac-1', online: false }),
        ],
      }),
    );
    expect(
      await screen.findByText(
        /The pool is ready: 4 free slots on 1 machine \(mac-1 offline\)/,
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Running')).toBeNull();
    const pane = screen.getByRole('region', { name: 'Machines' });
    expect(pane.textContent).toContain('1 of 2 take jobs, mac-1 offline.');
    expect(within(pane).getByRole('link', { name: 'build-1' }).getAttribute('href')).toBe(
      '/pool/machines/m1',
    );
  });

  it('busy: three tiles and a run block with a step line and a queue line', async () => {
    const running = job({
      id: 1,
      state: 'running',
      result: undefined,
      run_title: 'Add dates (#4)',
      step_current: { number: 3, name: 'Build' },
      steps_total: 8,
      runner_name: 'r1',
    });
    const queued = job({
      id: 2,
      state: 'queued',
      result: undefined,
      job_name: 'e2e',
      queue_position: 1,
    });
    show(
      overview({
        running: [running],
        queued: [queued],
        queued_count: 1,
        machines: [machine({ slots_used: 1 })],
      }),
    );
    expect(await screen.findByText('Step 3 of 8: Build')).toBeTruthy();
    expect(
      screen.getByText(
        '1 job runs, 1 waits, in 1 run. None failed in the last 15 minutes.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Failed, last 15 min')).toBeTruthy();
    const pane = screen.getByRole('region', { name: 'Running and waiting' });
    expect(
      within(pane).getByRole('link', { name: 'Add dates (#4)' }).getAttribute('href'),
    ).toBe('/pool/now/runs/100');
    expect(within(pane).getByRole('link', { name: 'e2e' }).getAttribute('href')).toBe(
      '/pool/now/jobs/2',
    );
    expect(within(pane).getByText(/1st of 1 in line/)).toBeTruthy();
  });

  it('failed in the last 15 minutes: the tile names the job, the finished list shows the run', async () => {
    const failed = job({
      id: 9,
      result: 'failure',
      job_name: 'e2e',
      failed_step: { number: 5, name: 'Gating specs' },
      steps_total: 8,
      completed_at: new Date(Date.now() - 120000).toISOString(),
    });
    show(overview(), [failed]);
    expect(await screen.findByText('e2e in #100')).toBeTruthy();
    const pane = screen.getByRole('region', { name: 'Finished in the last 15 minutes' });
    expect(within(pane).getByText('Failed at step 5 of 8: Gating specs')).toBeTruthy();
    expect(screen.queryByText(/The pool is ready/)).toBeNull();
  });

  it('says so when the pool could not be read', async () => {
    const client = createApiClient('http://controller.test', () =>
      Promise.resolve(new Response('{}', { status: 500 })),
    );
    render(
      <MemoryRouter>
        <ApiProvider client={client}>
          <LiveProvider factory={(url) => new FakeEventSource(url)}>
            <NowPage />
          </LiveProvider>
        </ApiProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/Could not load the pool\./)).toBeTruthy();
  });
});
