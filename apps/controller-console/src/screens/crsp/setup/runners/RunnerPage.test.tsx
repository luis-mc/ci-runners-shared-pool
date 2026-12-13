// CRSP735 WP-C2, LOOK335: the runner page is ONE page (no tabs): the head, Setup, Dependencies with the keep setting
// saved by the page's Save bar, the actions, and no live data (LOOK327, D599).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, runner, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const withRunner = (over = {}) =>
  signedIn()
    .on('GET', '/api/v1/runners/r1', runner(over))
    .on('GET', '/api/v1/jobs', { items: [], total: 0 });

describe('Runner page', () => {
  it('is one page: the head, Setup and Dependencies, no tabs, no Now pane and no last jobs', async () => {
    renderApp(withRunner(), '/pool/runners/r1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' }),
    ).toBeTruthy();
    const setup = await screen.findByRole('region', { name: /^Setup/ });
    expect(within(setup).getByText('Labels (runs-on)')).toBeTruthy();
    expect(within(setup).getByText('Backend')).toBeTruthy();
    expect(await screen.findByRole('region', { name: /^Dependencies/ })).toBeTruthy();
    for (const tab of ['Overview', 'Health', 'Events'])
      expect(screen.queryByRole('tab', { name: tab })).toBeNull();
    expect(screen.queryByRole('region', { name: /^Now/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /^Last 10 jobs/ })).toBeNull();
    expect(screen.queryByText('Current job')).toBeNull();
    expect(screen.queryByRole('table', { name: 'Checks for this runner' })).toBeNull();
  });

  it('keeps the setting as a draft: Save says nothing until it changed, then saves once', async () => {
    const api = withRunner({ keep_dependencies: true }).on(
      'PATCH',
      '/api/v1/runners/r1/settings',
      {},
    );
    renderApp(api, '/pool/runners/r1');
    const bar = await screen.findByRole('region', { name: 'Runner' });
    const save = within(bar).getByRole('button', { name: 'Save' });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(
      await screen.findByRole('checkbox', { name: /Keep downloaded dependencies/ }),
    );
    expect(api.calls.filter((c) => c.method === 'PATCH')).toHaveLength(0);
    expect(within(bar).getByText('Keep downloaded dependencies: No')).toBeTruthy();
    fireEvent.click(within(bar).getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(api.calls.filter((c) => c.method === 'PATCH').map((c) => c.body)).toEqual([
        { keep_dependencies: false },
      ]);
    });
  });

  it('has the actions in a section and Save as the one primary of the page', async () => {
    renderApp(withRunner(), '/pool/runners/r1');
    const actions = await screen.findByRole('region', { name: /^Runner actions/ });
    expect(within(actions).getByRole('button', { name: 'Pause' })).toBeTruthy();
    expect(within(actions).getByRole('button', { name: 'Drain' })).toBeTruthy();
    expect(within(actions).getByRole('button', { name: 'Remove' })).toBeTruthy();
    expect(within(actions).queryByRole('button', { name: 'Restart' })).toBeNull();
    const bar = await screen.findByRole('region', { name: 'Runner' });
    expect(within(bar).getAllByRole('button')).toHaveLength(1);
    cleanup();
    renderApp(withRunner({ state: 'paused' }), '/pool/runners/r1');
    expect(
      await within(
        await screen.findByRole('region', { name: /^Runner actions/ }),
      ).findByRole('button', { name: 'Resume' }),
    ).toBeTruthy();
  });

  it('asks once before Clear now and says what it removes', async () => {
    const api = withRunner({ dependency_cache_bytes: 2_000_000_000 }).on(
      'POST',
      '/api/v1/runners/r1/clear-cache',
      {},
    );
    renderApp(api, '/pool/runners/r1');
    expect(await screen.findByText('Dependency cache size')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Clear now' }));
    expect(await screen.findByText(/The next job downloads them again/)).toBeTruthy();
    expect(
      api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('clear-cache')),
    ).toHaveLength(0);
  });

  it('shows no cache size while it is not measured', async () => {
    renderApp(withRunner({ dependency_cache_bytes: undefined }), '/pool/runners/r1');
    await screen.findByRole('region', { name: /^Dependencies/ });
    expect(screen.queryByText('Dependency cache size')).toBeNull();
    expect(screen.queryByText('Not measured yet')).toBeNull();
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
    const actions = await screen.findByRole('region', { name: /^Runner actions/ });
    expect(within(actions).getByRole('button', { name: 'Remove' })).toBeTruthy();
  });
});
