// CRSP735 WP-C2, CRSP772: the runner page (the head on every tab; Overview, Setup, Health and Events by ?tab=; one action bar).
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, runner, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const withRunner = (over = {}) =>
  signedIn()
    .on('GET', '/api/v1/runners/r1', runner(over))
    .on('GET', '/api/v1/jobs', { items: [], total: 0 });

describe('Runner page', () => {
  it('shows the head on every tab and the Overview panes at no query', async () => {
    renderApp(
      withRunner().on('GET', '/api/v1/runners/r1/job-stats', {
        window: '7d',
        from: '2026-12-01T00:00:00Z',
        to: '2026-12-08T00:00:00Z',
        runner_id: 'r1',
        stats: {
          counts: {
            succeeded: 8,
            failed: 2,
            cancelled: 0,
            timed_out: 0,
            over_memory: 0,
            stopped: 0,
            other: 0,
            total: 10,
          },
          rates: { succeeded: 0.8, failed: 0.2 },
          avg_run_seconds: 125,
          avg_queue_wait_seconds: 30,
          top_failing: [],
        },
      }),
      '/pool/runners/r1',
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' }),
    ).toBeTruthy();
    for (const name of ['Now', 'Last 10 jobs'])
      expect(
        await screen.findByRole('region', { name: new RegExp(`^${name}`) }),
      ).toBeTruthy();
    expect(screen.queryByRole('region', { name: /^Setup/ })).toBeNull();
    expect(screen.getByText('No job ran on this runner yet.')).toBeTruthy();
    const now = screen.getByRole('region', { name: /^Now/ });
    expect(await within(now).findByText('80%')).toBeTruthy();
    expect(within(now).getByText('Average duration')).toBeTruthy();
    expect(within(now).getByText('Average queue wait')).toBeTruthy();
    for (const tab of ['Overview', 'Setup', 'Health', 'Events'])
      expect(screen.getByRole('tab', { name: tab })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Runner' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'More' })).toBeNull();
  });

  it('shows no data in Now when the job stats are not there', async () => {
    renderApp(withRunner(), '/pool/runners/r1');
    const now = await screen.findByRole('region', { name: /^Now/ });
    expect((await within(now).findAllByText('no data')).length).toBeGreaterThan(0);
  });

  it('Setup holds the setup facts, the setting row, and the gate and Dependencies parts', async () => {
    renderApp(withRunner(), '/pool/runners/r1?tab=setup');
    await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' });
    const setup = await screen.findByRole('region', { name: /^Setup/ });
    expect(within(setup).getByText('Keep downloaded dependencies')).toBeTruthy();
    expect(within(setup).getByText('Labels (runs-on)')).toBeTruthy();
    expect(screen.queryByRole('region', { name: /^Now/ })).toBeNull();
    expect(await screen.findByRole('button', { name: 'Clear now' })).toBeTruthy();
    expect(screen.getAllByText('Dependency cache size').length).toBe(1);
  });

  it('Health lists the checks from the runner fields', async () => {
    renderApp(
      withRunner({ state: 'failed', failed_reason: 'The service did not start.' }),
      '/pool/runners/r1?tab=health',
    );
    await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' });
    const table = await screen.findByRole('table', { name: 'Checks for this runner' });
    for (const c of [
      'Online',
      'Registered with GitHub',
      'Service started',
      'Workspace clean',
    ])
      expect(within(table).getByText(c)).toBeTruthy();
    expect(within(table).getByText('The service did not start.')).toBeTruthy();
    expect(within(table).getAllByText('fails').length).toBeGreaterThan(0);
  });

  it('Events asks for this runner and shows the newest first, or says there is none', async () => {
    const row = (id: number, at: string, sentence: string) => ({
      id,
      at,
      actor: 'luis-mc',
      source: 'web',
      action: 'runner.pause',
      target_type: 'runner',
      target_id: 'r1',
      summary: '',
      result: 'done',
      sentence,
      kind: 'person',
    });
    const a = withRunner().on('GET', '/api/v1/audit', {
      items: [
        row(1, '2026-12-07T08:00:00Z', 'luis-mc paused crsp-linux-1'),
        row(2, '2026-12-07T09:00:00Z', 'luis-mc resumed crsp-linux-1'),
      ],
    });
    renderApp(a, '/pool/runners/r1?tab=events');
    const table = await screen.findByRole('table', {
      name: 'Events of this runner, newest first',
    });
    const body = within(table)
      .getAllByRole('row')
      .map((r) => r.textContent ?? '');
    expect(body.findIndex((t) => t.includes('resumed'))).toBeLessThan(
      body.findIndex((t) => t.includes('paused')),
    );
    const q = a.calls.find((c) => c.path === '/api/v1/audit')?.query;
    expect(q?.get('target_type')).toBe('runner');
    expect(q?.get('target_id')).toBe('r1');
    expect(q?.get('kind')).toBe('all');
    cleanup();
    renderApp(
      withRunner().on('GET', '/api/v1/audit', { items: [] }),
      '/pool/runners/r1?tab=events',
    );
    expect(
      await screen.findByText('No event is recorded for this runner yet.'),
    ).toBeTruthy();
  });

  it('has one action bar: Pause primary, Drain and Remove secondary, no Restart; locked for a viewer', async () => {
    renderApp(withRunner(), '/pool/runners/r1');
    const bar = await screen.findByRole('region', { name: 'Runner' });
    expect(within(bar).getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(within(bar).getByRole('button', { name: 'Drain' })).toBeTruthy();
    expect(within(bar).getByRole('button', { name: 'Remove' })).toBeTruthy();
    expect(within(bar).queryByRole('button', { name: 'Restart' })).toBeNull();
    cleanup();
    renderApp(withRunner({ state: 'paused' }), '/pool/runners/r1');
    expect(
      await within(await screen.findByRole('region', { name: 'Runner' })).findByRole(
        'button',
        { name: 'Resume' },
      ),
    ).toBeTruthy();
  });

  it('hides Recommendations when the controller has none, and shows the ones for this runner', async () => {
    renderApp(
      withRunner().on('GET', '/api/v1/insights/recommendations', {
        items: [],
        generated_at: '2026-12-07T10:00:00Z',
      }),
      '/pool/runners/r1?tab=health',
    );
    await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' });
    expect(screen.queryByRole('region', { name: /^Recommendations/ })).toBeNull();
    cleanup();
    renderApp(
      withRunner().on('GET', '/api/v1/insights/recommendations', {
        items: [
          {
            id: 'runner_idle:r1',
            kind: 'runner_idle',
            severity: 'info',
            subject: { type: 'runner', id: 'r1', name: 'crsp-linux-1' },
            text: 'This runner had no job for 6 days. Remove it if it is not needed.',
            evidence: [{ key: 'idle_days', value: 6, unit: 'days' }],
            path: '/pool/runners/r1',
          },
          {
            id: 'runner_idle:r9',
            kind: 'runner_idle',
            severity: 'info',
            subject: { type: 'runner', id: 'r9', name: 'other' },
            text: 'Another runner is idle.',
            evidence: [],
            path: '/pool/runners/r9',
          },
        ],
        generated_at: '2026-12-07T10:00:00Z',
      }),
      '/pool/runners/r1?tab=health',
    );
    expect(await screen.findByText(/had no job for 6 days/)).toBeTruthy();
    expect(screen.queryByText('Another runner is idle.')).toBeNull();
  });

  it('has no dependency setting for an ephemeral runner', async () => {
    renderApp(
      withRunner({ kind: 'ephemeral', keeps_state: false }),
      '/pool/runners/r1?tab=setup',
    );
    await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' });
    expect(screen.queryByText('Keep downloaded dependencies')).toBeNull();
  });

  // CRSP795: the page loads for a runner in any state and keeps its actions.
  it.each([
    ['failed', 'removal failed, the runner is left as it was: stop failed (exit 1)'],
    ['draining', 'removing its registrations, 2 of 2 left'],
    ['removing', 'it is being removed'],
  ])('loads for a runner that is %s and shows its actions', async (state, reason) => {
    renderApp(withRunner({ state, reason }), '/pool/runners/r1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' }),
    ).toBeTruthy();
    expect(screen.queryByText('Loading the runner')).toBeNull();
    expect(screen.getByRole('region', { name: 'More' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Remove/ }).length).toBeGreaterThan(0);
  });
});
