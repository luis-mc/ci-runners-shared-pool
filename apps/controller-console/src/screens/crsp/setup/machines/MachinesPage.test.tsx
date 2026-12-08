// CRSP735: the Setup machines list (prototype look) with the console's bulk actions kept (CRSP712).
// CRSP738: a Table with rowOpen rows is a treegrid (CRSP737, aria-expanded on its rows), so the list is found by that role.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn, viewer } from '../../../../testing/mock';
import { headName } from '../../../../testing/table';

afterEach(cleanup);

const change = {
  id: 'c1',
  machine_id: 'm1',
  kind: 'drain' as const,
  state: 'waiting' as const,
  started_at: 'x',
  waiting_for: [],
};
const list = (
  items = [machine(), machine({ id: 'm2', name: 'build-2', state: 'drained' })],
) =>
  signedIn()
    .on('GET', '/api/v1/machines', { items })
    .on('GET', '/api/v1/runners', { items: [] })
    .on('POST', '/api/v1/machines/:id/drain', change)
    .on('POST', '/api/v1/machines/:id/resume', machine())
    .on('DELETE', '/api/v1/machines/:id', { ...change, kind: 'remove' as const });

describe('Setup machines list', () => {
  it('draws one table with the load bars and the stat tiles', async () => {
    renderApp(
      list([
        machine({ worst_disk_used_pct: 55 }),
        machine({ id: 'm2', name: 'win-1', os: 'windows', online: false }),
      ]),
      '/pool/machines',
    );
    const table = await screen.findByRole('treegrid', {
      name: 'Every machine of the pool, problems first',
    });
    const heads = within(table)
      .getAllByRole('columnheader')
      .map((h) => headName(h));
    for (const h of ['Status', 'Machine', 'Slots busy', 'CPU', 'Memory', 'Disk used'])
      expect(heads).toContain(h);
    expect(within(table).getByRole('meter', { name: 'CPU of build-1' })).toBeTruthy();
    expect(
      within(table).getByRole('meter', { name: 'Disk used on build-1' }),
    ).toBeTruthy();
    // An offline machine has no load: "no data", never a bar.
    expect(within(table).queryByRole('meter', { name: 'CPU of win-1' })).toBeNull();
    expect(within(table).getByText('Offline')).toBeTruthy();
    expect(screen.getByText('Machines online')).toBeTruthy();
    expect(
      within(table).getByRole('link', { name: 'build-1' }).getAttribute('href'),
    ).toBe('/pool/machines/m1');
  });

  it('searches and filters, and says how many are hidden', async () => {
    renderApp(list(), '/pool/machines');
    await screen.findByRole('treegrid', { name: /Every machine/ });
    fireEvent.change(screen.getByRole('textbox', { name: 'Search machines' }), {
      target: { value: 'zzz' },
    });
    expect(await screen.findByText(/2 machines are hidden by the search/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search and filter' }));
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Search machines' }).value,
    ).toBe('');
  });

  it('has the one primary Add a machine, disabled with its reason for a viewer', async () => {
    renderApp(
      list().on('GET', '/api/v1/me', {
        user: viewer,
        csrf: 'tok',
        github_signin: { state: 'active', expires_at: '2026-12-17T18:30:00Z' },
      }),
      '/pool/machines',
    );
    await screen.findByRole('treegrid', { name: /Every machine/ });
    const bar = screen.getByRole('region', { name: 'Actions' });
    const add = within(bar).getByRole<HTMLButtonElement>('button', {
      name: 'Add a machine',
    });
    expect(add.disabled).toBe(true);
    expect(
      [...document.querySelectorAll('[data-kind="primary"]')].map((b) => b.textContent),
    ).toEqual(['Add a machine']);
  });

  it('shows Pause, Resume and Remove disabled until rows are ticked, and pauses the ticked machine', async () => {
    const api = list();
    renderApp(api, '/pool/machines');
    await screen.findByRole('treegrid', { name: /Every machine/ });
    const bar = screen.getByRole('region', { name: 'Actions' });
    expect(
      within(bar).getByRole<HTMLButtonElement>('button', { name: 'Pause' }).disabled,
    ).toBe(true);
    expect(within(screen.getByRole('treegrid')).getByText('Paused')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select build-1' }));
    fireEvent.click(within(bar).getByRole('button', { name: 'Pause 1 machine' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/machines/m1/drain')).toBe(1));
  });

  it('never pauses or removes the controller machine', async () => {
    renderApp(
      list([machine({ id: 'm3', name: 'the-pc', is_controller: true })]),
      '/pool/machines',
    );
    await screen.findByRole('treegrid', { name: /Every machine/ });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select the-pc' }));
    expect(screen.getByText(/the-pc is the controller machine/)).toBeTruthy();
    const bar = screen.getByRole('region', { name: 'Actions' });
    expect(
      within(bar).getByRole<HTMLButtonElement>('button', { name: 'Remove' }).disabled,
    ).toBe(true);
  });

  it('says what to do when there is no machine', async () => {
    renderApp(list([]), '/pool/machines');
    expect(await screen.findByText(/No machines yet/)).toBeTruthy();
  });
});
