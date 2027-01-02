// CRSP735 WP-C2, LOOK335, LOOK455, LOOK456 (D694, D816): the runner page is tabs, Issues last and no Activity: Overview (facts,
// actions, and the Setup facts once: CRSP935), Settings (Dependencies with the keep setting saved by the page's Save bar, persistent
// runners only), and no live data (LOOK327, D599).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, runner, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const withRunner = (over = {}) =>
  signedIn()
    .on('GET', '/api/v1/runners/r1', runner(over))
    .on('GET', '/api/v1/jobs', { items: [], total: 0 });

describe('Runner page', () => {
  it('has the tabs Overview, Settings and Issues last, every fact once on Overview and Dependencies on Settings, no Now pane and no last jobs', async () => {
    renderApp(withRunner(), '/pool/runners/r1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' }),
    ).toBeTruthy();
    const list = await screen.findByRole('tablist', { name: 'Runner sections' });
    expect(
      within(list)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Overview', 'Settings', 'Issues 0']);
    for (const tab of ['Activity', 'Health', 'Events'])
      expect(screen.queryByRole('tab', { name: tab })).toBeNull();
    // CRSP935: no About tab; the Setup facts are on Overview, and System and Runs as are not rows (the lead and the labels say them).
    expect(screen.queryByRole('tab', { name: 'About' })).toBeNull();
    const names = Array.from(document.querySelectorAll('dl.ds-fact-grid dt')).map(
      (d) => d.textContent,
    );
    expect(names).toEqual(
      expect.arrayContaining(['State', 'Labels (runs-on)', 'Backend']),
    );
    for (const gone of ['System', 'Runs as']) expect(names).not.toContain(gone);
    expect(new Set(names).size).toBe(names.length);
    expect(await screen.findByRole('region', { name: /^Runner actions/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(await screen.findByRole('region', { name: /^Dependencies/ })).toBeTruthy();
    // D818: Settings never fold.
    expect(document.querySelector('details')).toBeNull();
    expect(screen.queryByRole('region', { name: /^Now/ })).toBeNull();
    expect(screen.queryByRole('region', { name: /^Last 10 jobs/ })).toBeNull();
    expect(screen.queryByText('Current job')).toBeNull();
    expect(screen.queryByRole('table', { name: 'Checks for this runner' })).toBeNull();
  });

  // CRSP935: the address of the old About tab lands on the merged screen.
  it('opens the merged screen for ?tab=about', async () => {
    renderApp(withRunner(), '/pool/runners/r1?tab=about');
    expect(await screen.findByText('Labels (runs-on)')).toBeTruthy();
    expect(
      screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('region', { name: /^Runner actions/ })).toBeTruthy();
  });

  it('keeps the setting as a draft: Save says nothing until it changed, then saves once', async () => {
    const api = withRunner({ keep_dependencies: true }).on(
      'PATCH',
      '/api/v1/runners/r1/settings',
      {},
    );
    renderApp(api, '/pool/runners/r1?tab=settings');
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
    // Save is on Settings, the one primary of that tab; the Overview has none.
    expect(screen.queryByRole('region', { name: 'Runner' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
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
    renderApp(api, '/pool/runners/r1?tab=settings');
    expect(await screen.findByText('Dependency cache size')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: 'Clear now' }));
    expect(await screen.findByText(/The next job downloads them again/)).toBeTruthy();
    expect(
      api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('clear-cache')),
    ).toHaveLength(0);
  });

  it('shows no cache size while it is not measured', async () => {
    renderApp(
      withRunner({ dependency_cache_bytes: undefined }),
      '/pool/runners/r1?tab=settings',
    );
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
    // No controls on an ephemeral runner: no Settings tab (D816), and Issues stays last.
    const list = await screen.findByRole('tablist', { name: 'Runner sections' });
    expect(
      within(list)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Overview', 'Issues 0']);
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

// CRSP928 (D296): a Windows VM runner is a fresh virtual machine for every job.
describe('Runner page kind word', () => {
  it('reads Ephemeral VM on a Hyper-V runner and Ephemeral on a container runner', async () => {
    renderApp(
      withRunner({
        kind: 'ephemeral',
        backend: 'hyperv',
        isolation: 'vm',
        os: 'windows',
      }),
      '/pool/runners/r1',
    );
    expect(await screen.findByText('Ephemeral VM')).toBeTruthy();
    cleanup();
    renderApp(
      withRunner({ kind: 'ephemeral', backend: 'docker', isolation: 'container' }),
      '/pool/runners/r1',
    );
    await screen.findByRole('heading', { level: 1, name: 'crsp-linux-1' });
    expect(screen.queryByText('Ephemeral VM')).toBeNull();
    // CRSP935: a container runner has no Runs as row; its labels say ephemeral.
    expect(screen.queryByText('Runs as')).toBeNull();
  });
});
