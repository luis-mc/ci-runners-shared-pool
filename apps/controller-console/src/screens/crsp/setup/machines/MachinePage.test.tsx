// CRSP735, CRSP763: the ONE machine page of Setup (the prototype's tabs, the console's actions; settings in Settings).
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { machine, renderApp, signedIn } from '../../../../testing/mock';

afterEach(cleanup);

const base = (m = machine()) =>
  signedIn()
    .on('GET', '/api/v1/machines/:id', m)
    .on('GET', '/api/v1/machines', { items: [m] })
    .on('GET', '/api/v1/runners', { items: [] });

describe('Setup machine page', () => {
  it('is one page: no tabs, every pane in one go, the settings in the one Save bar (LOOK334)', async () => {
    renderApp(base(), '/pool/machines/m1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'build-1' }),
    ).toBeTruthy();
    // The only tabs left are the Setup sections, none of the machine's own.
    expect(screen.queryByRole('tablist', { name: 'build-1 sections' })).toBeNull();
    for (const t of ['Overview', 'Jobs', 'Settings', 'Health'])
      expect(screen.queryByRole('tab', { name: t })).toBeNull();
    // The budget and the backends sit on the same page, with the one Save bar.
    expect(await screen.findByRole('checkbox', { name: /docker/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Restart' })).toBeTruthy();
    expect(screen.queryByText('Slots in use')).toBeNull();
    expect(screen.queryByText('Runner limit')).toBeNull();
  });

  it('has Restart, locked with its reason while the machine is offline', async () => {
    renderApp(base(machine({ online: false })), '/pool/machines/m1');
    const b = await screen.findByRole<HTMLButtonElement>('button', { name: 'Restart' });
    expect(b.disabled).toBe(true);
    expect(screen.getAllByText('The machine is offline.').length).toBeGreaterThan(0);
  });

  it('asks in the row before it pauses and sends the drain on yes', async () => {
    const api = base().on('POST', '/api/v1/machines/:id/drain', {
      id: 'c1',
      machine_id: 'm1',
      kind: 'drain',
      state: 'waiting',
      started_at: 'x',
      waiting_for: [],
    });
    renderApp(api, '/pool/machines/m1');
    fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));
    expect(await screen.findByText('Pause build-1?')).toBeTruthy();
    expect(api.count('POST', '/api/v1/machines/m1/drain')).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(api.count('POST', '/api/v1/machines/m1/drain')).toBe(1));
  });
});
