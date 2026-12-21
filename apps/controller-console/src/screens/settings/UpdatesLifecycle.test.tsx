// Lifecycle UI: Settings > Updates with the shared parts, against the contract's /api/v1/update endpoints (mocked
// until the controller serves them).
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp, signedIn } from '../../testing/mock';

afterEach(cleanup);

const status = (extra: Record<string, unknown> = {}) => ({
  state: 'up_to_date',
  current: '1.4.0',
  available: null,
  required: false,
  policy: 'automatic_when_idle',
  window: null,
  next_check_at: null,
  installed_at: null,
  failures: null,
  waiting_for_jobs: false,
  notes: null,
  updated: null,
  ...extra,
});

const api = (s: Record<string, unknown> = status()) =>
  signedIn()
    .on('GET', '/api/v1/update/status', s)
    .on('GET', '/api/v1/update/history', () => [
      {
        at: '2026-11-21T10:00:00Z',
        actor: 'luis',
        action: 'install',
        version: '1.4.0',
        result: 'ok',
      },
    ])
    .on('GET', '/api/v1/update/fleet', () => [
      { machine_id: 'm2', name: 'build-2', version: '1.3.0', state: 'needs_you' },
    ])
    .on('POST', '/api/v1/update/policy', {})
    .on('POST', '/api/v1/update/check', {})
    .on('POST', '/api/v1/update/install', {})
    .on('POST', '/api/v1/remove', {});

describe('Settings > Updates (lifecycle)', () => {
  it('shows when the running version was installed (CRSP598)', async () => {
    renderApp(
      api(status({ installed_at: '2026-11-27T13:49:13.637Z' })),
      '/settings/updates',
    );
    const name = await screen.findByText('Installed');
    const row = name.parentElement as HTMLElement;
    expect(row.textContent).not.toMatch(/Not recorded/);
    expect(row.textContent).not.toMatch(/T\d\d:\d\d|Z$/);
    expect(row.textContent).toMatch(/2026/);
  });

  it('says Not recorded when no install time is known (CRSP598)', async () => {
    renderApp(api(status({ installed_at: null })), '/settings/updates');
    const name = await screen.findByText('Installed');
    expect((name.parentElement as HTMLElement).textContent).toMatch(/Not recorded/);
  });

  it('never says Up to date after a check that did not reach GitHub', async () => {
    renderApp(
      api(
        status({
          last_check: {
            at: '2026-12-21T13:54:52.629Z',
            by: 'updater',
            kind: 'automatic',
            result: 'failed',
          },
        }),
      ),
      '/settings/updates',
    );
    expect(await screen.findByText(/^Could not look for updates at /)).toBeTruthy();
    expect(
      screen.getByText(/GitHub did not answer\. Version 1\.4\.0 is installed/),
    ).toBeTruthy();
    expect(screen.queryByText(/is the newest/)).toBeNull();
    expect(screen.queryByText(/^Last checked /)).toBeNull();
  });

  it('shows the Updates card, the last check and the machines, no history table (CRSP368)', async () => {
    renderApp(
      api(
        status({
          last_check: { at: '2026-11-27T13:49:13.637Z', by: 'luis-mc', kind: 'manual' },
        }),
      ),
      '/settings/updates',
    );
    expect(await screen.findByRole('region', { name: 'Updates' })).toBeTruthy();
    expect(
      await screen.findByRole('radio', { name: /Whenever the pool is idle/ }),
    ).toBeTruthy();
    expect(screen.getByText('Up to date. Version 1.4.0 is the newest.')).toBeTruthy();
    const line = await screen.findByText(/^Last checked .*, by luis-mc \(manual\)\.$/);
    expect(line.textContent).not.toMatch(/T\d\d:\d\d|Z$/);
    expect(screen.queryByRole('table', { name: 'Update history' })).toBeNull();
    expect(
      screen.getByRole('link', { name: 'See all in the Audit log' }).getAttribute('href'),
    ).toBe('/settings/audit');
    expect(await screen.findByText('build-2')).toBeTruthy();
    expect(screen.getByText('Needs you')).toBeTruthy();
  });

  it('says the true stage of a running update, from and to, what it waits on, and cancels (CRSP409)', async () => {
    const a = api(
      status({
        state: 'waiting',
        current: '0.1.32',
        available: '0.1.34',
        waiting_for_jobs: true,
        progress: {
          stage: 'waiting_for_jobs',
          from: '0.1.32',
          to: '0.1.34',
          since: '2026-11-28T21:38:42Z',
          jobs: 0,
          no_answer_since: '2026-11-28T21:38:42Z',
          cancellable: true,
        },
      }),
    ).on('POST', '/api/v1/update/cancel', {});
    renderApp(a, '/settings/updates');
    expect(await screen.findByText('Waiting for jobs to end')).toBeTruthy();
    expect(screen.getByText('Updating 0.1.32 → 0.1.34')).toBeTruthy();
    const line = screen.getByText(
      /^Waiting for the machine to answer since .+\. crsp asks it again every 30 seconds\.$/,
    );
    expect(line.textContent).not.toMatch(/T\d\d:\d\d|Z\./);
    expect(screen.queryByText('Installing')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel the update' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/update/cancel')).toBe(1));
  });

  it('shows the download percent while it downloads (CRSP409)', async () => {
    renderApp(
      api(
        status({
          state: 'downloading',
          current: '0.1.32',
          available: '0.1.34',
          progress: {
            stage: 'downloading',
            from: '0.1.32',
            to: '0.1.34',
            since: '2026-11-28T21:38:42Z',
            percent: 55,
            jobs: 0,
            cancellable: true,
          },
        }),
      ),
      '/settings/updates',
    );
    expect((await screen.findAllByText('Downloading 55%')).length).toBeGreaterThan(0);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('55');
  });

  const spinOf = (name: string, unit: 'Hours' | 'Minutes') =>
    within(screen.getByRole('group', { name })).getByRole('spinbutton', { name: unit });
  const calls = (a: ReturnType<typeof api>) =>
    a.calls.filter((c) => c.path === '/api/v1/update/policy');

  it('shows From and Until only under the chosen Nights (LOOK143)', async () => {
    renderApp(api(), '/settings/updates');
    fireEvent.click(
      await screen.findByRole('radio', { name: /Only when I press Update/ }),
    );
    expect(screen.queryByRole('group', { name: 'From' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Until' })).toBeNull();
    fireEvent.click(
      screen.getByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }),
    );
    expect(spinOf('From', 'Hours').getAttribute('aria-valuenow')).toBe('2');
    expect(spinOf('Until', 'Hours').getAttribute('aria-valuenow')).toBe('5');
    fireEvent.click(screen.getByRole('radio', { name: /Whenever the pool is idle/ }));
    expect(screen.queryByRole('group', { name: 'From' })).toBeNull();
  });

  it('the Nights title and the Now/After panes follow the picked times (LOOK143)', async () => {
    renderApp(api(), '/settings/updates');
    fireEvent.click(
      await screen.findByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }),
    );
    fireEvent.keyDown(spinOf('From', 'Hours'), { key: 'ArrowUp' });
    fireEvent.keyDown(spinOf('Until', 'Hours'), { key: 'ArrowDown' });
    expect(
      screen.getByRole('radio', { name: /Between set hours, 03:00 to 04:00/ }),
    ).toBeTruthy();
  });

  it('Save sends the choice, or Nights with its from and until, and nothing before (LOOK143)', async () => {
    const a = api();
    renderApp(a, '/settings/updates');
    fireEvent.click(
      await screen.findByRole('radio', { name: /Only when I press Update/ }),
    );
    expect(calls(a)).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls(a)).toHaveLength(1));
    expect(calls(a)[0]?.body).toEqual({ choice: 'manual' });
    fireEvent.click(
      screen.getByRole('radio', { name: /Between set hours, 02:00 to 05:00/ }),
    );
    fireEvent.keyDown(spinOf('Until', 'Hours'), { key: 'ArrowUp' });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls(a)).toHaveLength(2));
    expect(calls(a)[1]?.body).toEqual({
      policy: 'automatic_when_idle',
      window: { start: '02:00', end: '06:00' },
    });
  });

  it('a stored window shows as Nights with its times and keeps its crossing of midnight (LOOK143)', async () => {
    const a = api(status({ window: { start: '22:00', end: '05:30' }, choice: 'night' }));
    renderApp(a, '/settings/updates');
    const nights = await screen.findByRole<HTMLInputElement>('radio', {
      name: /Between set hours, 22:00 to 05:30/,
    });
    expect(nights.checked).toBe(true);
    expect(spinOf('From', 'Hours').getAttribute('aria-valuenow')).toBe('22');
    expect(spinOf('Until', 'Minutes').getAttribute('aria-valuenow')).toBe('30');
  });

  it('Save is blocked while From equals Until (LOOK143)', async () => {
    const a = api(status({ window: { start: '02:00', end: '05:00' } }));
    renderApp(a, '/settings/updates');
    await screen.findByRole('radio', { name: /Between set hours, 02:00 to 05:00/ });
    for (let i = 0; i < 3; i += 1)
      fireEvent.keyDown(spinOf('From', 'Hours'), { key: 'ArrowUp' });
    expect(
      screen.getByRole('radio', { name: /Between set hours, 05:00 to 05:00/ }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(calls(a)).toHaveLength(0);
  });

  it('Check asks the controller to look', async () => {
    const a = api();
    renderApp(a, '/settings/updates');
    fireEvent.click(await screen.findByRole('button', { name: 'Look for updates' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/update/check')).toBe(1));
  });

  it('says the retry time after a failed test', async () => {
    renderApp(
      api(
        status({
          state: 'rolled_back',
          available: '1.5.0',
          failures: { version: '1.5.0', count: 1, retry_at: '2026-11-21T15:30:00Z' },
        }),
      ),
      '/settings/updates',
    );
    expect(
      await screen.findAllByText(
        /failed its test\. Version 1\.4\.0 is running again\. We try again at/,
      ),
    ).toBeTruthy();
  });

  it.each([
    [
      'busy',
      /Another update or restart is already running/,
      /Wait for it to end, or cancel it/,
    ],
    ['locked', /Another install holds the update lock/, /restart the service/],
    ['drain_refused', /would not stop taking jobs/, /Try again from the machine page/],
    ['no_update', /already the newest/, /Nothing was installed/],
    ['no_drain', /has not joined the pool/, /Nothing changed/],
  ])(
    'a refusal "%s" says the update did not start, never a failure (CRSP421)',
    async (refusal, a, b) => {
      renderApp(
        api(status({ state: 'refused', available: '1.5.0', refusal })),
        '/settings/updates',
      );
      // The banner and the card both say it.
      const lines = await screen.findAllByText(/^The update did not start\./);
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) {
        expect(line.textContent).toMatch(a);
        expect(line.textContent).toMatch(b);
      }
      expect(screen.getByText('Update did not start')).toBeTruthy();
      expect(
        screen.queryByText(/failed its test|Update failed|signature check/),
      ).toBeNull();
    },
  );

  it('a refusal that is a failed signature check keeps its words (CRSP421)', async () => {
    renderApp(
      api(status({ state: 'refused', available: '1.5.0', refusal: 'signature' })),
      '/settings/updates',
    );
    expect(
      (await screen.findAllByText(/did not pass its signature check/)).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Update failed')).toBeTruthy();
  });

  it('shows why it failed and the last lines of the log in the code box (CRSP418)', async () => {
    renderApp(
      api(
        status({
          state: 'rolled_back',
          available: '1.5.0',
          failures: { version: '1.5.0', count: 1, retry_at: '2026-11-21T15:30:00Z' },
          cause: 'The new version did not answer its self test.',
          log_lines: ['2026-11-21 service started', '2026-11-21 self test timed out'],
        }),
      ),
      '/settings/updates',
    );
    expect(await screen.findByText('Why it failed')).toBeTruthy();
    expect(
      screen.getByText('The new version did not answer its self test.'),
    ).toBeTruthy();
    expect(screen.getByText('Last lines of the log')).toBeTruthy();
    expect(document.querySelector('.ds-codeblock')?.textContent).toMatch(
      /service started\n?.*self test timed out/s,
    );
  });

  it('starts an update on another machine', async () => {
    const a = api(
      status({ state: 'available', available: '1.5.0', policy: 'ask_first' }),
    );
    renderApp(a, '/settings/updates');
    fireEvent.click(await screen.findByRole('button', { name: 'Update build-2' }));
    const remote = await screen.findByRole('region', { name: 'Update build-2' });
    fireEvent.click(within(remote).getByRole('button', { name: 'Update build-2' }));
    await waitFor(() => expect(a.count('POST', '/api/v1/update/install')).toBe(1));
    expect(
      a.calls.find(
        (c) =>
          c.path === '/api/v1/update/install' &&
          (c.body as { machine_id?: string }).machine_id,
      )?.body,
    ).toEqual({
      version: '1.5.0',
      machine_id: 'm2',
    });
  });

  it('Remove stays disabled until a data choice is made, then sends delete_data', async () => {
    const a = api();
    renderApp(a, '/settings/updates');
    fireEvent.click(await screen.findByRole('button', { name: 'Remove crsp' }));
    const dialog = await screen.findByRole('dialog', { name: 'Remove crsp' });
    const confirm = within(dialog).getByRole('button', { name: 'Remove crsp' });
    expect(confirm.hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialog).getByRole('radio', { name: /Keep my data/ }));
    expect(confirm.hasAttribute('disabled')).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => expect(a.count('POST', '/api/v1/remove')).toBe(1));
    expect(a.calls.find((c) => c.path === '/api/v1/remove')?.body).toEqual({
      delete_data: false,
    });
    expect(
      await screen.findByText(/Removing crsp\. This page stops working/),
    ).toBeTruthy();
  });
});

describe('the app-wide update banner', () => {
  it('offers the update under Ask first and starts it', async () => {
    const a = api(
      status({ state: 'available', available: '1.5.0', policy: 'ask_first' }),
    );
    renderApp(a, '/settings/updates');
    const banner = await waitFor(() => {
      const el = document.querySelector('[data-lifecycle="update-banner"]');
      if (!el) throw new Error('no banner');
      return el as HTMLElement;
    });
    expect(banner.dataset.state).toBe('ready');
    fireEvent.click(
      within(banner).getByRole('button', { name: 'Update to version 1.5.0' }),
    );
    await waitFor(() => expect(a.count('POST', '/api/v1/update/install')).toBe(1));
  });

  it('shows progress only in the Updates pane, and no update line in the header on other pages (CRSP364, CRSP767)', async () => {
    renderApp(
      api(status({ state: 'installing', available: '1.5.0', percent: 60 })),
      '/settings/updates',
    );
    const card = await screen.findByRole('region', { name: 'Updates' });
    await waitFor(() => expect(within(card).getByRole('progressbar')).toBeTruthy());
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
    expect(document.querySelector('[data-lifecycle="update-banner"]')).toBeNull();
    cleanup();
    renderApp(
      api(status({ state: 'installing', available: '1.5.0', percent: 60 })),
      '/settings/users',
    );
    // CRSP767: the header has no update line any more, only the version link to Updates (the prototype's header).
    await screen.findByRole('heading', { name: 'Users' });
    expect(screen.queryByText(/Updating to v1\.5\.0\./)).toBeNull();
    const header = document.querySelector('header.ds-header') as HTMLElement;
    expect(
      (await within(header).findByRole('link', { name: /^v\d/ })).getAttribute('href'),
    ).toBe('/settings/updates');
    expect(document.querySelector('[data-lifecycle="update-banner"]')).toBeNull();
    cleanup();
    renderApp(api(), '/settings/updates');
    await screen.findByRole('region', { name: 'Updates' });
    expect(document.querySelector('[data-lifecycle="update-banner"]')).toBeNull();
  });

  // CRSP235: the controller's own restart is reached from the console, not only from the tray.
  it('offers Restart the service, which opens its Review step', async () => {
    renderApp(api(), '/settings/updates');
    fireEvent.click(await screen.findByRole('button', { name: 'Restart the service' }));
    expect(
      await screen.findByRole('heading', { name: 'Restart the service' }),
    ).toBeTruthy();
  });
});

describe('Settings > Updates, release notes', () => {
  it('shows the note of the offered version, and nothing without one', async () => {
    window.localStorage.clear();
    renderApp(
      api(status({ state: 'available', available: '1.5.0', notes: 'Live progress.' })),
      '/settings/updates',
    );
    expect(await screen.findByText('What is new in version 1.5.0')).toBeTruthy();
    expect(screen.getByText('Live progress.')).toBeTruthy();
    cleanup();
    renderApp(
      api(status({ state: 'available', available: '1.5.0' })),
      '/settings/updates',
    );
    await screen.findByRole('region', { name: 'Updates' });
    expect(screen.queryByText(/What is new in version/)).toBeNull();
  });

  it('shows the note of the new version once after an update', async () => {
    window.localStorage.clear();
    const s = status({
      updated: { version: '1.4.0', notes: 'Runners have a filter bar.' },
    });
    renderApp(api(s), '/settings/updates');
    const note = await screen.findAllByText('Runners have a filter bar.');
    expect(note.length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: /^hide$/i })[0]!);
    cleanup();
    renderApp(api(s), '/settings/updates');
    await screen.findByRole('region', { name: 'Updates' });
    expect(screen.queryByText('Runners have a filter bar.')).toBeNull();
  });
});

// CRSP772 (D426): the page's one frame; the form's own panes sit on the page, not inside a Change it pane.
describe('Updates page frame', () => {
  it('has the Updates and Machines panes on the page and no pane inside a pane', async () => {
    renderApp(api(), '/settings/updates');
    await screen.findByRole('region', { name: 'Updates' });
    await screen.findByText('build-2');
    expect(screen.queryByRole('region', { name: 'Change it' })).toBeNull();
    expect(document.querySelector('.ds-pane .ds-pane')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  });
});
