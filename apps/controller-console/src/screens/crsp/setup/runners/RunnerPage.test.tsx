// CRSP735 WP-C2: the runner page (head, Now, Last 10 jobs, Setup, Recommendations; the console's parts under More).
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, runner, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const withRunner = (over = {}) =>
  signedIn()
    .on('GET', '/api/v1/runners/r1', runner(over))
    .on('GET', '/api/v1/jobs', { items: [], total: 0 });

describe('Runner page', () => {
  it('shows the panes of the prototype and the console parts under More', async () => {
    renderApp(withRunner(), '/pool/runners/r1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' }),
    ).toBeTruthy();
    for (const name of ['Now', 'Last 10 jobs', 'Setup'])
      expect(
        await screen.findByRole('region', { name: new RegExp(`^${name}`) }),
      ).toBeTruthy();
    expect(screen.getByText('No job ran on this runner yet.')).toBeTruthy();
    const more = screen.getByRole('region', { name: 'More' });
    expect(more).toBeTruthy();
    // The setting row of a persistent runner is in Setup, not a second time under More.
    const setup = screen.getByRole('region', { name: /^Setup/ });
    expect(within(setup).getByText('Keep downloaded dependencies')).toBeTruthy();
    expect(within(more).queryByText('Keep downloaded dependencies')).toBeNull();
  });

  it('hides Recommendations when the controller has none, and shows the ones for this runner', async () => {
    renderApp(
      withRunner().on('GET', '/api/v1/insights/recommendations', {
        items: [],
        generated_at: '2026-12-07T10:00:00Z',
      }),
      '/pool/runners/r1',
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
      '/pool/runners/r1',
    );
    expect(await screen.findByText(/had no job for 6 days/)).toBeTruthy();
    expect(screen.queryByText('Another runner is idle.')).toBeNull();
  });

  it('has no dependency setting for an ephemeral runner', async () => {
    renderApp(withRunner({ kind: 'ephemeral', keeps_state: false }), '/pool/runners/r1');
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
